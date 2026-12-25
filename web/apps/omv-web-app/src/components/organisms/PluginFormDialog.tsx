// SPDX-License-Identifier: GPL-3.0-or-later
// A plugin table's form dialog (OMV's formDialog; plugin contracts, section 3): the plugin's fields
// as settings rows with the label column, opened with the row it was pressed on as `_selected`. The
// dialog is never the whole screen; a long one scrolls inside, its title and buttons in place. Its
// button sends what OMV's dialog sends (dialogModel.ts). A call that removes or may erase something
// asks first, in the same confirmation as every other plugin action (UI-8); a failure shows the
// backend's message in the dialog, which stays open with what was typed (UI-9). On success the page
// reads its data again. A secret typed here lives only while the dialog is open (UI-6).
//
// The draft is in the form layer (docs/design/forms.md), checked by the plugin index's own field rules
// (formModel's problemsOf); the secret fields stay outside it (useSecretValues).
import type {
  PluginIndexAction,
  PluginIndexDialog,
  PluginIndexField,
} from "@atrium-ui/react-api-omv/generated";
import { isRpcError } from "@atrium-ui/react-api-omv/transport";
import {
  Button,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  InlineAlert,
  ServerMessage,
  useToast,
} from "@atrium-ui/react-ui-components";
import { useId, useRef, useState, type FormEvent, type RefObject } from "react";
import { useTranslation } from "react-i18next";
import { useAtriumForm } from "../../forms/useAtriumForm.ts";
import { usePluginActions } from "../../hooks/usePluginActions.ts";
import { useProblemWords } from "../../hooks/usePluginProblemWords.ts";
import { confirmationOf } from "../../plugins/confirmModel.ts";
import { dialogParams, dialogScope } from "../../plugins/dialogModel.ts";
import {
  afterEdit,
  fieldGroups,
  fieldState,
  initialValues,
  problemsOf,
  secretFields,
  switchesHolding,
  switchNames,
  type FieldProblem,
  type FormValues,
} from "../../plugins/formModel.ts";
import { keyed } from "../../plugins/keyed.ts";
import type { PluginPlace } from "../../plugins/pluginIndex.ts";
import type { Row } from "../../plugins/tableModel.ts";
import { textOf } from "../../plugins/template.ts";
import {
  secretEdits,
  useSecretValues,
  withoutSecrets,
} from "../../plugins/useSecretValues.ts";
import { PluginField } from "../molecules/PluginField.tsx";
import { SETTING_FORM } from "../molecules/ServiceSettingRow.tsx";
import {
  PluginConfirmDialog,
  type PendingConfirm,
} from "./PluginConfirmDialog.tsx";

/** The first control that takes a value: focus starts there, not on a value the plugin only shows. */
const FIRST_EDITABLE = [
  'input:not([readonly]):not([disabled]):not([type="hidden"])',
  "textarea:not([readonly]):not([disabled])",
  '[role="combobox"]:not([data-disabled])',
  '[role="switch"]:not([data-disabled])',
].join(",");

/** The dialog to show: its action, and the row it was opened on (null above the rows). */
export interface OpenDialog {
  action: PluginIndexAction;
  dialog: PluginIndexDialog;
  row: Row | null;
  /** The row's name, for the confirmation; "" above the rows. */
  rowName: string;
}

export function PluginFormDialog({
  place,
  open,
  onClose,
}: {
  place: PluginPlace;
  open: OpenDialog | null;
  onClose: () => void;
}) {
  const [running, setRunning] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  return (
    <Dialog
      open={open !== null}
      onOpenChange={(next) => {
        if (!next && !running) {
          onClose();
        }
      }}
      disablePointerDismissal
    >
      {open === null ? null : (
        <DialogContent
          className="w-[min(36rem,calc(100vw-2rem))]"
          helpStartShown={open.row === null}
          initialFocus={() =>
            formRef.current?.querySelector<HTMLElement>(FIRST_EDITABLE) ?? true
          }
        >
          <DialogForm
            formRef={formRef}
            place={place}
            open={open}
            onClose={onClose}
            running={running}
            setRunning={setRunning}
          />
        </DialogContent>
      )}
    </Dialog>
  );
}

function DialogForm({
  formRef,
  place,
  open,
  onClose,
  running,
  setRunning,
}: {
  formRef: RefObject<HTMLFormElement | null>;
  place: PluginPlace;
  open: OpenDialog;
  onClose: () => void;
  running: boolean;
  setRunning: (running: boolean) => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const wordsOf = useProblemWords();
  const actions = usePluginActions(place);
  const formId = useId();
  const { dialog, row } = open;
  const fields = dialog.fields as readonly PluginIndexField[];
  const [scope] = useState(() => dialogScope(place.scope, row));
  const [initial] = useState<FormValues>(() =>
    initialValues(fields, undefined, scope),
  );
  const secrets = secretFields(fields);
  // The secret fields, apart from the draft (UI-6).
  const typedSecrets = useSecretValues();
  /** The whole values: the draft, with the secrets as typed (or as they started). */
  const joined = (draft: FormValues): FormValues => ({
    ...initial,
    ...draft,
    ...typedSecrets.values,
  });
  const form = useAtriumForm<FormValues, FieldProblem>({
    defaultValues: withoutSecrets(initial, secrets),
    validate: (draft) => Object.fromEntries(problemsOf(fields, joined(draft))),
  });
  const values = joined(form.values);
  const edit = (name: string, value: unknown) => {
    const next = afterEdit(fields, values, name, value);
    for (const [secret, typed] of secretEdits(values, next, secrets)) {
      typedSecrets.set(secret, typed);
    }
    form.set(withoutSecrets(next, secrets));
  };
  const [failure, setFailure] = useState<unknown>(null);
  const [confirm, setConfirm] = useState<{
    pending: PendingConfirm;
    params: Record<string, unknown> | undefined;
  } | null>(null);

  const full = { ...scope, ...values };
  const switches = switchNames(fields);
  const holding = switchesHolding(fields, values, switches);
  const problems = form.problems;
  const run = dialog.submit.execute;
  const title = textOf(dialog.title, scope);
  const subtitle = textOf(dialog.subtitle, scope);
  const submitLabel =
    textOf(dialog.submit.label, full) || t("pluginPages.dialog.save");
  const progress =
    run.type === "link" ? "" : textOf(run.request.progressMessage, full);
  const idOf = (name: string) => `${formId}-${name}`;

  const go = async (params: Record<string, unknown> | undefined) => {
    setRunning(true);
    setFailure(null);
    try {
      await actions.run(run, full, params);
      if (run.type === "request") {
        toast.show({
          title:
            textOf(run.request.successNotification, full) ||
            t("pluginPages.done"),
        });
      }
      setConfirm(null);
      onClose();
    } catch (error: unknown) {
      setFailure(error);
    } finally {
      setRunning(false);
    }
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (running) {
      return;
    }
    form.attempt();
    const first = Object.keys(problems).find(
      (name) => problems[name] !== undefined,
    );
    if (first !== undefined) {
      document.getElementById(idOf(first))?.focus();
      return;
    }
    if (run.type === "link") {
      actions.follow(run.to, full);
      onClose();
      return;
    }
    const params = dialogParams(dialog, values, scope);
    const confirmation = confirmationOf(
      place.plugin.calls[run.request.call],
      open.action.confirm,
      row === null ? null : scope,
      open.rowName,
      place.pluginName,
      run.request,
    );
    if (confirmation.kind === "none") {
      void go(params);
      return;
    }
    setFailure(null);
    setConfirm({
      params,
      pending: {
        confirmation,
        action: submitLabel,
        deleting: false,
        onRow: row !== null,
        pageName: place.pageName,
        pluginName: place.pluginName,
      },
    });
  };

  const groups = fieldGroups(fields, values);

  return (
    <>
      <form
        ref={formRef}
        noValidate
        onSubmit={submit}
        aria-label={title}
        className="flex flex-col gap-5"
      >
        <DialogHeader>
          <DialogTitle className="[overflow-wrap:anywhere]">
            <bdi dir="auto">{title}</bdi>
          </DialogTitle>
          {subtitle === "" ? null : (
            <DialogDescription>{subtitle}</DialogDescription>
          )}
        </DialogHeader>
        {keyed(groups, (group) => group.title).map(({ item: group, key }) => (
          <section
            key={key}
            aria-label={group.title || undefined}
            className="flex flex-col gap-3"
          >
            {group.title === "" ? null : (
              <h3 className="text-base font-medium text-foreground">
                <bdi dir="auto">{group.title}</bdi>
              </h3>
            )}
            <div className={`${SETTING_FORM} *:last:pb-0`}>
              {keyed(
                group.fields,
                (field) =>
                  field.name ??
                  `note:${textOf(field.text ?? field.label, full)}`,
              ).map(({ item: field, key }) => {
                if (field.type === "hint" || field.type === "paragraph") {
                  const text = textOf(field.text ?? field.label, full);
                  return text === "" ? null : (
                    <p
                      key={key}
                      className="max-w-prose border-t border-border py-3.5 text-muted-foreground first:border-t-0 first:pt-0"
                    >
                      {text}
                    </p>
                  );
                }
                if (field.name === undefined) {
                  return null;
                }
                const state = fieldState(field, values, switches);
                if (state.hidden) {
                  return null;
                }
                const name = field.name;
                const problem = problems[name];
                // A switch only switches: it says once why what it holds is disabled.
                const reason = holding.has(name)
                  ? t(
                      holding.get(name) === true
                        ? "settings.dependentsOn"
                        : "settings.dependentsOff",
                      {
                        name: textOf(field.label, full),
                      },
                    )
                  : undefined;
                return (
                  <PluginField
                    // A secret's input starts empty again once it is cleared.
                    key={
                      secrets.includes(name)
                        ? `${key}:${String(typedSecrets.key)}`
                        : key
                    }
                    id={idOf(name)}
                    plugin={place.plugin.id}
                    field={field as PluginIndexField & { name: string }}
                    value={values[name]}
                    values={full}
                    onChange={(value) => {
                      setFailure(null);
                      edit(name, value);
                    }}
                    error={
                      form.tried && problem !== undefined
                        ? wordsOf(field, problem, full)
                        : undefined
                    }
                    disabled={state.disabled}
                    reason={reason}
                    busy={running}
                    editing={false}
                  />
                );
              })}
            </div>
          </section>
        ))}
        {failure !== null && confirm === null ? (
          <InlineAlert tone="critical" title={t("pluginPages.confirm.failed")}>
            {isRpcError(failure) ? (
              <ServerMessage label={t("app.serverMessage")}>
                {failure.message}
              </ServerMessage>
            ) : null}
          </InlineAlert>
        ) : null}
        <p role="status" className="sr-only">
          {running ? progress || submitLabel : ""}
        </p>
        <DialogFooter>
          <DialogClose
            disabled={running}
            render={<Button variant="neutral" focusableWhenDisabled />}
          >
            {textOf(dialog.cancelLabel, full) ||
              t("pluginPages.confirm.cancel")}
          </DialogClose>
          <Button type="submit" loading={running && confirm === null}>
            {running && confirm === null && progress !== ""
              ? progress
              : submitLabel}
          </Button>
        </DialogFooter>
      </form>
      <PluginConfirmDialog
        pending={confirm?.pending ?? null}
        running={running}
        error={confirm === null ? null : failure}
        onClose={() => {
          // A refusal stays in words in the dialog, with what was typed, for the next try.
          setConfirm(null);
        }}
        onConfirm={() => {
          if (confirm !== null) {
            void go(confirm.params);
          }
        }}
      />
    </>
  );
}
