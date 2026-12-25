// SPDX-License-Identifier: GPL-3.0-or-later
// The form layer (D7 as amended 2026-12-25, docs/design/forms.md): a page's draft held by TanStack
// Form, with the page's model deciding what changed and the contract's request schema, through the
// page's own rule functions, deciding what may be saved. Thin on purpose: the save itself stays the
// page's save flow (useServiceSaveFlow and its bar), and the look stays the components'.
//
// At rest the form shows what the server holds now (its default values, read afresh on each render),
// so a new read shows through. Once the reader edits, the form keeps their draft until it is saved or
// discarded; with `restWhenClean`, an edit that leaves no change lets the draft go, and the form
// follows the server again. Nothing about the draft is written anywhere (UI-13), and a secret field
// never enters it: useSecretField holds one apart (UI-6).
import { useForm, useStore } from "@tanstack/react-form";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { ServiceSaveProblem } from "../hooks/useServiceSaveFlow.ts";

/** A message (or a problem code) per field of the draft; a field with none is fine. */
export type FieldProblems<TDraft, TProblem = string> = Partial<
  Record<keyof TDraft & string, TProblem>
>;

export interface AtriumFormOptions<TDraft extends object, TProblem> {
  /** The draft at rest: the model's toDraft of what the server holds, or an empty set of changes. */
  defaultValues: TDraft;
  /** The model's comparison: whether this draft holds a change. Without one, any edit is a change. */
  isDirty?: (draft: TDraft) => boolean;
  /** An edit that leaves no change lets the draft go, so the form follows the server again. */
  restWhenClean?: boolean;
  /**
   * The checks on a draft, field by field: the page's rule functions for their words, and the
   * contract's request schema (contractRefuses) for anything they do not cover. Pure.
   */
  validate?: (draft: TDraft) => FieldProblems<TDraft, TProblem>;
  /** Told when the form starts or stops holding a change (a parent's reads on focus wait for it). */
  onDirtyChange?: (dirty: boolean) => void;
}

const NO_PROBLEMS = {};
const anyEdit = () => true;

/** Drops the fields with no problem, for TanStack Form's error map. */
function present<TProblem>(
  problems: Partial<Record<string, TProblem>>,
): Record<string, TProblem> | undefined {
  const out: Record<string, TProblem> = {};
  for (const [field, problem] of Object.entries(problems)) {
    if (problem !== undefined) {
      out[field] = problem;
    }
  }
  return Object.keys(out).length === 0 ? undefined : out;
}

/** The TanStack form under the layer, built the one way the layer builds it. */
function useDraftForm<TDraft extends object>(
  defaultValues: TDraft,
  check: (draft: TDraft) => Record<string, unknown> | undefined,
) {
  const validator = ({ value }: { value: TDraft }) => {
    const fields = check(value);
    return fields === undefined ? undefined : { fields };
  };
  return useForm({
    defaultValues,
    validators: { onChange: validator, onSubmit: validator },
  });
}

export type DraftFormApi<TDraft extends object> = ReturnType<
  typeof useDraftForm<TDraft>
>;

export interface AtriumForm<TDraft extends object, TProblem = string> {
  /** The TanStack form, for what the layer does not cover (a `form.Field`). */
  api: DraftFormApi<TDraft>;
  /** The values the page shows: the draft, or at rest what the server holds now. */
  values: TDraft;
  /** The draft holds a change (the leave question, the save bar, a parent's reads on focus). */
  dirty: boolean;
  /** The checks on the values shown, every render. */
  problems: FieldProblems<TDraft, TProblem>;
  /** No field has a problem. */
  valid: boolean;
  /** Changes some fields of the draft. */
  edit: (patch: Partial<TDraft>) => void;
  /** Replaces the draft, or derives the next one from it (a set of changes edited as a whole). */
  set: (next: TDraft | ((draft: TDraft) => TDraft)) => void;
  /** The reader left a field: its problem shows from now on. */
  blur: (field: keyof TDraft & string) => void;
  /**
   * Whether problems show: for `field`, once it was left or a save was tried; without one, once any
   * field was left or a save was tried (a page that shows all its problems together).
   */
  checked: (field?: keyof TDraft & string) => boolean;
  /**
   * The problems as the save bar lists them, each linked to its field, in the order the checks gave
   * them. A field without an id in `fieldIds` is listed without a link.
   */
  saveProblems: (
    fieldIds: Partial<Record<keyof TDraft & string, string>>,
  ) => ServiceSaveProblem[];
  /** A save was tried since the form was last at rest (for a field kept outside the draft). */
  tried: boolean;
  /** A save was pressed: every problem shows. The page's save flow then runs as before. */
  attempt: () => void;
  /** Back to rest: no draft, no field left, no save tried (Discard, a save that ended). */
  discard: () => void;
}

export function useAtriumForm<TDraft extends object, TProblem = string>(
  options: AtriumFormOptions<TDraft, TProblem>,
): AtriumForm<TDraft, TProblem> {
  const { defaultValues, isDirty = anyEdit, onDirtyChange } = options;
  const validate = options.validate;
  const check = (draft: TDraft) =>
    validate === undefined ? undefined : present(validate(draft));
  const api = useDraftForm(defaultValues, check);

  const touched = useStore(api.store, (s) => s.isTouched);
  const raw = useStore(api.store, (s) => s.values);
  const anyBlurred = useStore(api.store, (s) => s.isBlurred);
  const attempts = useStore(api.store, (s) => s.submissionAttempts);
  const blurred = useStore(api.store, (s) => s.fieldMeta);

  // Untouched, the form shows the defaults of this render: TanStack Form takes them over itself
  // (FormApi.update) once the render is committed, so there is never a frame of an older read.
  const values = touched ? raw : defaultValues;
  const dirty = touched && isDirty(values);
  const problems: FieldProblems<TDraft, TProblem> =
    validate === undefined ? NO_PROBLEMS : validate(values);

  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);

  // The actions read the form as it is when they run (an edit after a write that took time), and stay
  // the same functions from render to render, so an effect may depend on them.
  const latestRef = useRef(options);
  latestRef.current = options;
  const [actions] = useState(() => {
    const set = (next: TDraft | ((draft: TDraft) => TDraft)) => {
      const { isDirty: holds = anyEdit, restWhenClean: rests = false } =
        latestRef.current;
      const touchedNow = api.state.isTouched;
      // Untouched, TanStack Form keeps its values on the latest defaults (FormApi.update after each
      // render), so they are what the page shows; touched, they are the draft.
      const now = api.state.values;
      const after = typeof next === "function" ? next(now) : next;
      if (rests && !holds(after)) {
        api.reset();
        return;
      }
      const keys = new Set([...Object.keys(now), ...Object.keys(after)]) as Set<
        keyof TDraft & string
      >;
      let wrote = false;
      for (const key of keys) {
        if (!touchedNow || !Object.is(now[key], after[key])) {
          // One validation for the whole edit, below.
          api.setFieldValue(key, after[key] as never, { dontValidate: true });
          wrote = true;
        }
      }
      if (wrote) {
        void api.validate("change");
      }
    };
    return {
      set,
      edit: (patch: Partial<TDraft>) =>
        set((draft) => ({ ...draft, ...patch })),
      blur: (field: keyof TDraft & string) => {
        api.setFieldMeta(field, (meta) => ({ ...meta, isBlurred: true }));
      },
      attempt: () => {
        // A press of Save counts as TanStack Form's submission attempt; the page's own save flow
        // runs the writes, at once and in the order it always had (no wait for an asynchronous
        // submit).
        api.baseStore.setState((s) => ({
          ...s,
          submissionAttempts: s.submissionAttempts + 1,
        }));
      },
      discard: () => api.reset(),
    };
  });

  return {
    api,
    values,
    dirty,
    problems,
    valid: Object.values(problems).every((problem) => problem === undefined),
    ...actions,
    tried: attempts > 0,
    saveProblems: (fieldIds) =>
      Object.entries(problems).flatMap(([field, problem]) =>
        problem === undefined
          ? []
          : [
              {
                id: field,
                // A problem the page shows is its words (a string or a node of them).
                message: problem as ReactNode,
                fieldId: fieldIds[field as keyof TDraft & string],
              },
            ],
      ),
    checked: (field) =>
      attempts > 0 ||
      (field === undefined
        ? anyBlurred
        : (blurred as Record<string, { isBlurred?: boolean } | undefined>)[
            field
          ]?.isBlurred === true),
  };
}
