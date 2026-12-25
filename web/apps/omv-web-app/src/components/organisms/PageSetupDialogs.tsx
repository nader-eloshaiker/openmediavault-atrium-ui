// SPDX-License-Identifier: GPL-3.0-or-later
// The two dialogs of a plugin's Page setup (plugin contracts, section 8.1): one change's confirmation,
// and one page's place and words. Each Save sends the page setup in effect with this one change, at
// once; the tool checks it and answers the new setup or its reasons in words, and the dialog stays
// open with what was entered when it refuses. A change that makes a confirmation ask less asks first,
// in place, so the edit is kept when the reader goes back.
//
// Each dialog's edit is in the form layer (docs/design/forms.md), checked by pageSetupModel's length
// limits and shown at once, as before, and then by the contract's schema for
// AtriumUi.setPageSetupCorrections, which refuses what the service would not take ("The NAS does
// not accept this value."); the plugin pages tool checks the corrections on the NAS again.
import type {
  PageSetup,
  PageSetupCall,
  PageSetupKind,
  PageSetupPage,
  PageSetupSaveResult,
  PageSetupSource,
} from "@atrium-ui/react-api-omv/generated";
import {
  Button,
  CheckboxField,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Disclosure,
  DisclosurePanel,
  DisclosureTrigger,
  Field,
  FieldControl,
  FieldError,
  FieldLabel,
  InlineAlert,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  selectWidthFor,
  TextareaField,
  type FieldWidth,
} from "@atrium-ui/react-ui-components";
import { useId, useState, type FormEvent, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useAtriumForm } from "../../forms/useAtriumForm.ts";
import {
  callEditOf,
  callTitle,
  contractRefusesCorrections,
  defaultLostOf,
  doingOf,
  KINDS,
  LIMITS,
  lowers,
  pageEditOf,
  pageKind,
  tooLong,
  withCall,
  withPage,
  type CallEdit,
  type PageEdit,
} from "../../plugins/pageSetupModel.ts";
import { WriteFailed } from "../molecules/WriteFailed.tsx";

type Save = (doc: PageSetup["pageSetup"]) => Promise<PageSetupSaveResult>;

/** A value's source, in words. */
export function SourceLine({ source }: { source: PageSetupSource }) {
  const { t } = useTranslation();
  return (
    <span
      data-source={source}
      className={
        source === "correction"
          ? "text-sm font-medium text-foreground"
          : "text-sm text-muted-foreground"
      }
    >
      {t(`pageSetup.source.${source}`)}
    </span>
  );
}

/** The refusal of the tool, in its words, one reason a line. */
export function Refused({
  title,
  reasons,
}: {
  title: string;
  reasons: readonly string[];
}) {
  return (
    <InlineAlert tone="critical" title={title}>
      <ul className="m-0 flex list-disc flex-col gap-1 ps-5">
        {reasons.map((r) => (
          <li key={r}>
            <bdi dir="auto">{r}</bdi>
          </li>
        ))}
      </ul>
    </InlineAlert>
  );
}

/** The sentence that says what asking less changes. */
export function LowerSentence({
  row,
  to,
  pageName,
}: {
  row: PageSetupCall;
  to: PageSetupKind;
  pageName: string;
}) {
  const { t } = useTranslation();
  const doing = doingOf(row.key, pageName);
  return (
    <>
      {row.kind === "data" && to !== "none"
        ? t("pageSetup.lower.typed", { doing })
        : t("pageSetup.lower.first", { doing })}
    </>
  );
}

type Step = "edit" | "lower";

function useSaveState() {
  const [running, setRunning] = useState(false);
  const [refused, setRefused] = useState<string[]>([]);
  const [failure, setFailure] = useState<{ error: unknown } | null>(null);
  const send = async (
    save: () => Promise<PageSetupSaveResult>,
    done: () => void,
  ) => {
    setRunning(true);
    setRefused([]);
    setFailure(null);
    try {
      const result = await save();
      if (result.saved) {
        done();
      } else {
        setRefused(result.refused);
      }
    } catch (error) {
      setFailure({ error });
    } finally {
      setRunning(false);
    }
  };
  return { running, refused, failure, send };
}

function SaveProblems({
  refused,
  failure,
}: {
  refused: readonly string[];
  failure: { error: unknown } | null;
}) {
  const { t } = useTranslation();
  return (
    <>
      {refused.length === 0 ? null : (
        <Refused title={t("pageSetup.save.refused")} reasons={refused} />
      )}
      {failure === null ? null : (
        <WriteFailed title={t("pageSetup.save.failed")} error={failure.error} />
      )}
    </>
  );
}

/** One change's confirmation: its kind, what is lost, what is typed, and whether it only reads. */
export function PageSetupCallDialog({
  view,
  row,
  pageNames,
  onClose,
  onSave,
  onSaved,
}: {
  view: PageSetup;
  /** The call, or null while the dialog is closed. */
  row: PageSetupCall | null;
  /** The titles of the plugin's pages, by slug. */
  pageNames: ReadonlyMap<string, string>;
  onClose: () => void;
  onSave: Save;
  onSaved: () => void;
}) {
  const [running, setRunning] = useState(false);
  return (
    <Dialog
      open={row !== null}
      onOpenChange={(next) => {
        if (!next && !running) {
          onClose();
        }
      }}
    >
      {row === null ? null : (
        <DialogContent className="w-[min(38rem,calc(100vw-2rem))]">
          <CallForm
            key={row.key}
            view={view}
            row={row}
            pageNames={pageNames}
            onRunning={setRunning}
            onClose={onClose}
            onSave={onSave}
            onSaved={onSaved}
          />
        </DialogContent>
      )}
    </Dialog>
  );
}

const pagesOf = (
  slugs: readonly string[],
  names: ReadonlyMap<string, string>,
): string[] => [...new Set(slugs.map((s) => names.get(s) ?? s))];

function CallForm({
  view,
  row,
  pageNames,
  onRunning,
  onClose,
  onSave,
  onSaved,
}: {
  view: PageSetup;
  row: PageSetupCall;
  pageNames: ReadonlyMap<string, string>;
  onRunning: (running: boolean) => void;
  onClose: () => void;
  onSave: Save;
  onSaved: () => void;
}) {
  const { t } = useTranslation();
  const [start] = useState<CallEdit>(() => callEditOf(row));
  const form = useAtriumForm<CallEdit>({
    defaultValues: start,
    validate: (e) => ({
      lost:
        e.lost.trim().length > LIMITS.lost
          ? t("pageSetup.pageDialog.tooLong", { count: LIMITS.lost })
          : contractRefusesCorrections(
                withCall(view.pageSetup, row.key, e, view),
              )
            ? t("forms.refused")
            : undefined,
    }),
  });
  const edit = form.values;
  const setEdit = form.set;
  const [step, setStep] = useState<Step>("edit");
  const state = useSaveState();
  const kindId = useId();
  const typeId = useId();
  const pages = pagesOf(row.usedBy, pageNames);
  const pageName = pages[0] ?? view.plugin;
  const columnNames = new Map(
    view.pages.flatMap((p) => p.columns.map((c) => [c.prop, c.name] as const)),
  );
  const lostTooLong = form.problems.lost !== undefined;

  const send = () => {
    onRunning(true);
    void state
      .send(
        () => onSave(withCall(view.pageSetup, row.key, edit, view)),
        () => {
          onSaved();
          onClose();
        },
      )
      .finally(() => {
        onRunning(false);
        setStep("edit");
      });
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (lostTooLong) {
      return;
    }
    if (step === "edit" && lowers(row.kind, edit.kind)) {
      setStep("lower");
      return;
    }
    send();
  };

  if (step === "lower") {
    return (
      <form
        noValidate
        onSubmit={submit}
        className="flex flex-col gap-5"
        aria-label={t("pageSetup.lower.title")}
      >
        <DialogHeader>
          <DialogTitle>{t("pageSetup.lower.title")}</DialogTitle>
          <DialogDescription>
            <LowerSentence row={row} to={edit.kind} pageName={pageName} />
          </DialogDescription>
        </DialogHeader>
        <SaveProblems refused={state.refused} failure={state.failure} />
        <DialogFooter>
          <Button
            type="button"
            variant="neutral"
            disabled={state.running}
            onClick={() => setStep("edit")}
          >
            {t("pageSetup.lower.back")}
          </Button>
          <Button type="submit" loading={state.running}>
            {t("pageSetup.lower.confirm")}
          </Button>
        </DialogFooter>
      </form>
    );
  }

  const kinds = KINDS.map((k) => ({
    value: k,
    label: t(`pageSetup.kind.${k}`),
  }));
  const typeChoices = [
    { value: "", label: t("pageSetup.callDialog.typeName") },
    ...row.typeFields.map((f) => ({
      value: f,
      label: columnNames.get(f) ?? f,
    })),
  ];
  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-5">
      <DialogHeader>
        <DialogTitle>{callTitle(row.key)}</DialogTitle>
        <DialogDescription>
          <span className="font-mono text-sm">{row.key}</span>
          {pages.length === 0 ? null : (
            <>
              {" · "}
              {t("pageSetup.calls.on", { pages: pages.join(", ") })}
            </>
          )}
        </DialogDescription>
      </DialogHeader>

      <SaveProblems refused={state.refused} failure={state.failure} />

      <Field>
        <FieldLabel htmlFor={kindId}>
          {t("pageSetup.callDialog.kind")}
        </FieldLabel>
        <Select
          items={kinds}
          value={edit.kind}
          disabled={state.running}
          onValueChange={(next) => {
            if (typeof next === "string") {
              // The kind's own sentence follows the kind; words of the reader's own stay.
              setEdit((e) => {
                const kind = next as PageSetupKind;
                const own =
                  e.lost.trim() === "" ||
                  e.lost.trim() === defaultLostOf(view, e.kind);
                return {
                  ...e,
                  kind,
                  lost: own ? defaultLostOf(view, kind) : e.lost,
                };
              });
            }
          }}
        >
          <SelectTrigger
            id={kindId}
            aria-label={t("pageSetup.callDialog.kind")}
            width={selectWidthFor(kinds.map((k) => k.label))}
          />
          <SelectContent>
            {kinds.map((k) => (
              <SelectItem key={k.value} value={k.value} label={k.label}>
                {k.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="text-sm text-muted-foreground">
          {t(`pageSetup.kindHint.${edit.kind}`)}
        </p>
        <SourceLine
          source={edit.kind === row.kind ? row.from.kind : "correction"}
        />
      </Field>

      {row.reasons.length === 0 ? null : (
        <div className="flex flex-col gap-1">
          <span className="text-sm font-medium text-foreground">
            {t("pageSetup.callDialog.reasons")}
          </span>
          <ul className="m-0 flex list-disc flex-col gap-0.5 ps-5 text-sm text-muted-foreground">
            {row.reasons.map((r) => (
              <li key={r}>
                <bdi dir="auto">{r}</bdi>
              </li>
            ))}
          </ul>
        </div>
      )}

      {edit.kind === "none" ? (
        <CheckboxField
          label={t("pageSetup.callDialog.readonly")}
          hint={t("pageSetup.callDialog.readonlyHint")}
          checked={edit.readonly}
          disabled={state.running}
          onCheckedChange={(readonly) => setEdit((e) => ({ ...e, readonly }))}
        />
      ) : (
        <TextareaField
          label={t("pageSetup.callDialog.lost")}
          hintKind="rule"
          hint={t("pageSetup.callDialog.lostHint", {
            default: defaultLostOf(view, edit.kind),
          })}
          error={form.problems.lost}
          value={edit.lost}
          rows={2}
          maxRows={5}
          readOnly={state.running}
          onChange={(event) => {
            const lost = event.target.value;
            setEdit((e) => ({ ...e, lost }));
          }}
          className="w-full"
        />
      )}

      {edit.kind === "data" ? (
        <Field>
          <FieldLabel htmlFor={typeId}>
            {t("pageSetup.callDialog.typeField")}
          </FieldLabel>
          <Select
            items={typeChoices}
            value={edit.typeField ?? ""}
            disabled={state.running}
            onValueChange={(next) => {
              if (typeof next === "string") {
                setEdit((e) => ({
                  ...e,
                  typeField: next === "" ? null : next,
                }));
              }
            }}
          >
            <SelectTrigger
              id={typeId}
              aria-label={t("pageSetup.callDialog.typeField")}
              width={selectWidthFor(typeChoices.map((c) => c.label))}
            />
            <SelectContent>
              {typeChoices.map((c) => (
                <SelectItem key={c.value} value={c.value} label={c.label}>
                  <bdi dir="auto">{c.label}</bdi>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      ) : null}

      <DialogFooter>
        <Button
          type="button"
          variant="neutral"
          disabled={state.running}
          onClick={onClose}
        >
          {t("pageSetup.callDialog.cancel")}
        </Button>
        <Button type="submit" loading={state.running}>
          {t("pageSetup.callDialog.save")}
        </Button>
      </DialogFooter>
    </form>
  );
}

/** One page: whether it opens here, and its words. */
export function PageSetupPageDialog({
  view,
  row,
  onClose,
  onSave,
  onSaved,
}: {
  view: PageSetup;
  row: PageSetupPage | null;
  onClose: () => void;
  onSave: Save;
  onSaved: () => void;
}) {
  const [running, setRunning] = useState(false);
  return (
    <Dialog
      open={row !== null}
      onOpenChange={(next) => {
        if (!next && !running) {
          onClose();
        }
      }}
    >
      {row === null ? null : (
        <DialogContent className="w-[min(44rem,calc(100vw-2rem))]">
          <PageForm
            key={row.component}
            view={view}
            row={row}
            onRunning={setRunning}
            onClose={onClose}
            onSave={onSave}
            onSaved={onSaved}
          />
        </DialogContent>
      )}
    </Dialog>
  );
}

function PageForm({
  view,
  row,
  onRunning,
  onClose,
  onSave,
  onSaved,
}: {
  view: PageSetup;
  row: PageSetupPage;
  onRunning: (running: boolean) => void;
  onClose: () => void;
  onSave: Save;
  onSaved: () => void;
}) {
  const { t } = useTranslation();
  const [original] = useState<PageEdit>(() => pageEditOf(row));
  const form = useAtriumForm<PageEdit>({
    defaultValues: original,
    // pageSetupModel's limits, by the part of the edit they are in (a field's or a column's words
    // are inside `fields` and `columns`); each place shows its own words below.
    validate: (e) => {
      const over = tooLong(e, original);
      if (over.length > 0) {
        return Object.fromEntries(
          over.map((at) => [at.split(".")[0], at] as const),
        );
      }
      // The contract's layer, after the limits: what the service would refuse, in one place.
      return contractRefusesCorrections(
        withPage(view.pageSetup, row.component, e, original),
      )
        ? { opensHere: "contract" }
        : {};
    },
  });
  const edit = form.values;
  const setEdit = form.set;
  const state = useSaveState();
  const over = new Set(tooLong(edit, original));
  const tooLongWords = (at: string, limit: number) =>
    over.has(at)
      ? t("pageSetup.pageDialog.tooLong", { count: limit })
      : undefined;
  const hasWords = row.fields.length > 0 || row.columns.length > 0;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!form.valid) {
      return;
    }
    onRunning(true);
    void state
      .send(
        () => onSave(withPage(view.pageSetup, row.component, edit, original)),
        () => {
          onSaved();
          onClose();
        },
      )
      .finally(() => onRunning(false));
  };

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-5">
      <DialogHeader>
        <DialogTitle>
          <bdi dir="auto">{row.title}</bdi>
        </DialogTitle>
        <DialogDescription>
          {t(`pageSetup.pages.kind.${pageKind(row.kind)}`)}
          {" · "}
          <span className="font-mono text-sm">{row.slugs.join(", ")}</span>
        </DialogDescription>
      </DialogHeader>

      <SaveProblems refused={state.refused} failure={state.failure} />
      {form.problems.opensHere === "contract" ? (
        <Refused
          title={t("pageSetup.save.refused")}
          reasons={[t("forms.refused")]}
        />
      ) : null}

      <div className="flex flex-col gap-1">
        <CheckboxField
          label={t("pageSetup.pageDialog.opensHere")}
          hint={
            row.canOpen ? (
              t("pageSetup.pageDialog.opensHereHint")
            ) : (
              <>
                {t("pageSetup.pageDialog.cannotOpen")}{" "}
                <bdi dir="auto">{row.why.join(" ")}</bdi>
              </>
            )
          }
          checked={edit.opensHere}
          disabled={state.running || (!row.canOpen && !edit.opensHere)}
          onCheckedChange={(opensHere) => setEdit((e) => ({ ...e, opensHere }))}
        />
        <SourceLine
          source={
            edit.opensHere === row.opensHere ? row.from.opensHere : "correction"
          }
        />
      </div>

      <WordField
        label={t("pageSetup.pageDialog.title")}
        value={edit.title}
        source={row.from.title}
        changed={edit.title.trim() !== original.title.trim()}
        error={tooLongWords("title", LIMITS.title)}
        readOnly={state.running}
        width="wide"
        onChange={(title) => setEdit((e) => ({ ...e, title }))}
      />

      {row.kind === "table" ? (
        <WordField
          label={t("pageSetup.pageDialog.emptyText")}
          value={edit.emptyText}
          source={row.from.emptyText ?? "reading"}
          changed={edit.emptyText.trim() !== original.emptyText.trim()}
          error={tooLongWords("emptyText", LIMITS.emptyText)}
          readOnly={state.running}
          width="full"
          onChange={(emptyText) => setEdit((e) => ({ ...e, emptyText }))}
        />
      ) : null}

      {hasWords ? (
        <Disclosure defaultOpen={over.size > 0}>
          <DisclosureTrigger>
            {row.fields.length > 0
              ? t("pageSetup.pageDialog.fields")
              : t("pageSetup.pageDialog.columns")}
          </DisclosureTrigger>
          <DisclosurePanel>
            <div className="flex flex-col gap-group pt-3">
              <p className="text-sm text-muted-foreground">
                {t("pageSetup.pageDialog.wordsLead")}
              </p>
              {row.fields.map((f) => {
                const now = edit.fields[f.name] ?? { label: "", hint: "" };
                const was = original.fields[f.name] ?? { label: "", hint: "" };
                return (
                  <WordGroup key={f.name} name={f.name}>
                    <WordField
                      label={t("pageSetup.pageDialog.label")}
                      value={now.label}
                      source={f.from.label}
                      changed={now.label.trim() !== was.label.trim()}
                      error={tooLongWords(
                        `fields.${f.name}.label`,
                        LIMITS.label,
                      )}
                      readOnly={state.running}
                      width="full"
                      onChange={(label) =>
                        setEdit((e) => ({
                          ...e,
                          fields: { ...e.fields, [f.name]: { ...now, label } },
                        }))
                      }
                    />
                    <WordField
                      multiline
                      label={t("pageSetup.pageDialog.hint")}
                      value={now.hint}
                      source={f.from.hint}
                      changed={now.hint.trim() !== was.hint.trim()}
                      error={tooLongWords(`fields.${f.name}.hint`, LIMITS.hint)}
                      readOnly={state.running}
                      width="full"
                      onChange={(hint) =>
                        setEdit((e) => ({
                          ...e,
                          fields: { ...e.fields, [f.name]: { ...now, hint } },
                        }))
                      }
                    />
                  </WordGroup>
                );
              })}
              {row.columns.length === 0 ? null : (
                <WordGroup name={t("pageSetup.pageDialog.columns")} even>
                  {row.columns.map((c) => (
                    <WordField
                      key={c.prop}
                      label={c.prop}
                      mono
                      value={edit.columns[c.prop] ?? ""}
                      source={c.from.name}
                      changed={
                        (edit.columns[c.prop] ?? "").trim() !==
                        (original.columns[c.prop] ?? "").trim()
                      }
                      error={tooLongWords(`columns.${c.prop}`, LIMITS.label)}
                      readOnly={state.running}
                      width="full"
                      onChange={(name) =>
                        setEdit((e) => ({
                          ...e,
                          columns: { ...e.columns, [c.prop]: name },
                        }))
                      }
                    />
                  ))}
                </WordGroup>
              )}
            </div>
          </DisclosurePanel>
        </Disclosure>
      ) : null}

      <DialogFooter>
        <Button
          type="button"
          variant="neutral"
          disabled={state.running}
          onClick={onClose}
        >
          {t("pageSetup.pageDialog.cancel")}
        </Button>
        <Button type="submit" loading={state.running}>
          {t("pageSetup.pageDialog.save")}
        </Button>
      </DialogFooter>
    </form>
  );
}

/** A field's words under its name: its label and its hint side by side where they fit. */
function WordGroup({
  name,
  even = false,
  children,
}: {
  name: string;
  /** Columns of the same width (a table's column names), not a short label and a long hint. */
  even?: boolean;
  children: ReactNode;
}) {
  return (
    <fieldset className="m-0 flex min-w-0 flex-col gap-2 border-0 border-t border-border p-0 pt-3">
      <legend className="contents font-mono text-sm text-muted-foreground">
        {name}
      </legend>
      <div
        className={
          even
            ? "grid gap-x-5 gap-y-3 sm:grid-cols-2"
            : "grid gap-x-5 gap-y-3 sm:grid-cols-[minmax(0,13rem)_minmax(0,1fr)]"
        }
      >
        {children}
      </div>
    </fieldset>
  );
}

function WordField({
  label,
  value,
  source,
  changed,
  error,
  readOnly,
  width,
  mono = false,
  multiline = false,
  onChange,
}: {
  label: string;
  value: string;
  source: PageSetupSource;
  changed: boolean;
  error: string | undefined;
  readOnly: boolean;
  width: FieldWidth;
  mono?: boolean;
  /** Several lines: a hint. */
  multiline?: boolean;
  onChange: (value: string) => void;
}) {
  if (multiline) {
    return (
      <div className="flex min-w-0 flex-col gap-1">
        <TextareaField
          label={label}
          value={value}
          error={error}
          rows={2}
          maxRows={6}
          readOnly={readOnly}
          dir="auto"
          className="w-full"
          onChange={(event) => onChange(event.target.value)}
        />
        <SourceLine source={changed ? "correction" : source} />
      </div>
    );
  }
  return (
    <Field invalid={error === undefined ? undefined : true}>
      <FieldLabel className={mono ? "font-mono text-sm" : undefined}>
        {label}
      </FieldLabel>
      <FieldControl
        dir="auto"
        autoComplete="off"
        value={value}
        width={width}
        readOnly={readOnly}
        onValueChange={(next: string) => onChange(next)}
      />
      <SourceLine source={changed ? "correction" : source} />
      {error === undefined ? null : <FieldError>{error}</FieldError>}
    </Field>
  );
}
