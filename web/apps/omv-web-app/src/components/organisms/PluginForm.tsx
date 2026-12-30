// SPDX-License-Identifier: GPL-3.0-or-later
// A plugin's form page (plugin contracts, section 3), on the app's settings pattern: settings rows
// with the label column, grouped under the plugin's own dividers, and the one save bar that counts
// and names the changes. A settings or edit page reads what is stored first; an add page starts from
// the plugin's own values. The save sends every field, as OMV's own form does, and leaves the
// change pending (the banner follows centrally); a failure shows the backend's message only (UI-9).
// A secret field opens empty and is never kept: left empty, the save sends the stored value read
// just before it (UI-6). Leaving with changes asks first. From 1280px a form of more than one
// section lays its sections out in two columns, each section whole.
//
// The draft is in the form layer (docs/design/forms.md), checked by the plugin index's own field rules
// (formModel's problemsOf; a plugin's calls have no contract schema here). The secret fields stay
// outside it (useSecretValues), cleared on Discard and once a save has sent them.
//
// A button to the service's own web page (UI-3, owner 2026-12-31) is a link that opens in a new tab,
// marked as one. Its address is built in code from this page's host and the stored port
// (servicePageAddress), so it opens what is saved and running, never a value still being edited.
import type {
  PluginIndexButton,
  PluginIndexField,
  PluginIndexFormConfig,
  PluginIndexLink,
} from "@atrium-ui/react-api-omv/generated";
import {
  readStoredSecrets,
  usePluginRead,
  usePluginWrite,
} from "@atrium-ui/react-api-omv/plugins";
import {
  Button,
  HelpGroup,
  InlineAlert,
  Skeleton,
  useHelp,
  useToast,
} from "@atrium-ui/react-ui-components";
import { ExternalLink as ExternalMark } from "lucide-react";
import { useEffect, useEffectEvent, useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { useAtriumForm } from "../../forms/useAtriumForm.ts";
import { usePluginActions } from "../../hooks/usePluginActions.ts";
import { useProblemWords } from "../../hooks/usePluginProblemWords.ts";
import {
  useServiceSaveFlow,
  type ServiceSaveProblem,
} from "../../hooks/useServiceSaveFlow.ts";
import { confirmationOf } from "../../plugins/confirmModel.ts";
import { holds } from "../../plugins/constraint.ts";
import {
  afterEdit,
  changedFields,
  fieldGroups,
  fieldState,
  initialValues,
  problemsOf,
  requestOf,
  secretFields,
  switchesHolding,
  switchNames,
  valueFields,
  type FieldProblem,
  type FormValues,
} from "../../plugins/formModel.ts";
import { keyed } from "../../plugins/keyed.ts";
import type { PluginPlace } from "../../plugins/pluginIndex.ts";
import { servicePageAddress } from "../../plugins/servicePage.ts";
import { paramsOf, textOf } from "../../plugins/template.ts";
import {
  secretEdits,
  useSecretValues,
  withoutSecrets,
} from "../../plugins/useSecretValues.ts";
import { isObject } from "../../plugins/values.ts";
import { LeaveGuard } from "../molecules/LeaveGuard.tsx";
import { PluginField } from "../molecules/PluginField.tsx";
import { ReadFailed } from "../molecules/ReadFailed.tsx";
import { SETTING_FORM } from "../molecules/ServiceSettingRow.tsx";
import {
  PluginConfirmDialog,
  type PendingConfirm,
} from "./PluginConfirmDialog.tsx";
import { ServiceSaveBar } from "./ServiceSaveBar.tsx";

export function PluginForm({
  place,
  config,
}: {
  place: PluginPlace;
  config: PluginIndexFormConfig;
}) {
  const { t } = useTranslation();
  const [dirty, setDirty] = useState(false);
  const loads = config.editing === true && config.get !== undefined;
  const secrets = secretFields(config.fields);
  const read = usePluginRead(
    place.plugin.id,
    loads ? config.get?.call : undefined,
    paramsOf(config.get?.params, place.scope),
    { secrets, focus: !dirty },
  );
  if (loads && read.data === undefined) {
    if (read.isError) {
      return (
        <ReadFailed
          error={read.error}
          onRetry={() => void read.refetch()}
          retrying={read.isFetching}
        >
          {t("pluginPages.loadFailed")}
        </ReadFailed>
      );
    }
    return (
      <div aria-busy="true" className={`${SETTING_FORM} gap-5`}>
        <p role="status" className="sr-only">
          {t("pluginPages.loading")}
        </p>
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            aria-hidden="true"
            className="flex items-center justify-between gap-4"
          >
            <Skeleton className="w-40" />
            <Skeleton shape="block" className="h-9 w-56" />
          </div>
        ))}
      </div>
    );
  }
  const loaded =
    loads && isObject(read.data) ? (read.data as FormValues) : undefined;
  return (
    <FormBody
      key={JSON.stringify(loaded ?? null)}
      place={place}
      config={config}
      loaded={loaded}
      onDirtyChange={setDirty}
    />
  );
}

function FormBody({
  place,
  config,
  loaded,
  onDirtyChange,
}: {
  place: PluginPlace;
  config: PluginIndexFormConfig;
  loaded: FormValues | undefined;
  onDirtyChange: (dirty: boolean) => void;
}) {
  const { t, i18n } = useTranslation();
  const help = useHelp();
  const wordsOf = useProblemWords();
  const toast = useToast();
  const formId = useId();
  const write = usePluginWrite();
  const actions = usePluginActions(place);
  const save = useServiceSaveFlow();
  const { plugin } = place;
  const fields = config.fields;
  const creating = config.editing !== true;
  const secrets = secretFields(fields);
  const [initial, setInitial] = useState(() =>
    initialValues(fields, loaded, place.scope),
  );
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
  // A switch only switches: what it would hide stays in view, disabled, and it says why once.
  const switches = switchNames(fields);
  const holding = switchesHolding(fields, values, switches);
  // Where the page goes once saved or cancelled: set first, followed once the question before
  // leaving is off (LeaveGuard), as a scheduled task's page does.
  const [leaving, setLeaving] = useState<PluginIndexLink | null>(null);
  // Followed once, when the page starts leaving: the link reads the latest scope, but a new
  // scope alone never follows it again.
  const follow = useEffectEvent((to: PluginIndexLink) => {
    actions.follow(to, scope);
  });
  useEffect(() => {
    if (leaving !== null) {
      follow(leaving);
    }
  }, [leaving]);
  const [confirm, setConfirm] = useState<{
    pending: PendingConfirm;
    button: PluginIndexButton;
  } | null>(null);
  const [buttonError, setButtonError] = useState<unknown>(null);
  const [buttonRunning, setButtonRunning] = useState(false);

  const scope = { ...place.scope, ...values };
  const changed = changedFields(fields, initial, values);
  const count = creating ? Math.max(changed.length, 1) : changed.length;
  const problems = form.problems;
  const idOf = (name: string) => `${formId}-${name}`;
  const byName = new Map(valueFields(fields).map((f) => [f.name, f]));

  const problemWords = (field: PluginIndexField, problem: FieldProblem) =>
    wordsOf(field, problem, scope);

  // The parent learns of the change in the event, never while a state updater runs.
  const edit = (name: string, value: unknown) => {
    save.reset();
    const next = afterEdit(fields, values, name, value);
    for (const [secret, typed] of secretEdits(values, next, secrets)) {
      typedSecrets.set(secret, typed);
    }
    form.set(withoutSecrets(next, secrets));
    onDirtyChange(changedFields(fields, initial, next).length > 0);
  };

  const submit = config.buttons?.find((b) => b.kind === "submit");
  const cancel = config.buttons?.find((b) => b.kind === "cancel");
  // A button that links to one of the interface's own pages stands only when the route tree knows
  // that page (UI-3); otherwise it is dropped, never followed.
  const extraButtons = (config.buttons ?? []).filter(
    (b) =>
      b.kind === "button" &&
      b.execute !== undefined &&
      (b.execute.type !== "link" || actions.stands(b.execute.to)),
  );
  const cancelTarget =
    cancel?.execute?.type === "link"
      ? actions.target(cancel.execute.to, scope)
      : null;

  const onSave = () => {
    form.attempt();
    const post = config.post;
    if (post === undefined) {
      return;
    }
    const list: ServiceSaveProblem[] = Object.entries(problems).flatMap(
      ([name, problem]) => {
        if (problem === undefined) {
          return [];
        }
        const field = byName.get(name);
        return [
          {
            id: name,
            message:
              field === undefined
                ? name
                : `${textOf(field.label, scope) || name}: ${problemWords(field, problem)}`,
            fieldId: idOf(name),
          },
        ];
      },
    );
    void save.save({
      problems: list,
      steps: [
        {
          id: "save",
          label: t("pluginPages.form.saveStep", { page: place.pageName }),
        },
      ],
      write: async () => {
        // A secret left empty keeps what is stored: read just now, sent once, never kept.
        const keep = secrets.filter(
          (name) => values[name] === "" || values[name] === undefined,
        );
        const stored =
          !creating && keep.length > 0 && config.get !== undefined
            ? await readStoredSecrets(
                plugin.id,
                config.get.call,
                paramsOf(config.get.params, place.scope),
                keep,
              )
            : undefined;
        await write.mutateAsync({
          plugin: plugin.id,
          call: post.call,
          params: requestOf(fields, values, stored, post.params, scope),
        });
      },
      onSaved: () => {
        // The typed secrets were sent: they leave the page (UI-6).
        typedSecrets.clear();
        onDirtyChange(false);
        toast.show({
          title: textOf(config.notice, scope) || t("pluginPages.form.saved"),
        });
        if (submit?.execute?.type === "link") {
          setLeaving(submit.execute.to);
        } else {
          // What was sent is now what is stored; a typed secret leaves the form (UI-6). The page
          // reads the plugin again and starts from that.
          const saved = {
            ...values,
            ...Object.fromEntries(secrets.map((name) => [name, ""])),
          };
          setInitial(saved);
          form.discard();
        }
      },
    });
  };

  const press = (button: PluginIndexButton) => {
    const execute = button.execute;
    if (execute === undefined) {
      return;
    }
    if (execute.type === "link") {
      actions.follow(execute.to, scope);
      return;
    }
    if (execute.type === "servicePage") {
      return;
    }
    const confirmation = confirmationOf(
      plugin.calls[execute.request.call],
      button.confirm,
      null,
      "",
      place.pluginName,
      execute.request,
    );
    const label = textOf(button.label, scope);
    if (confirmation.kind === "none") {
      setButtonError(null);
      void actions.run(execute, scope).catch((error: unknown) => {
        setButtonError(error);
      });
      return;
    }
    setButtonError(null);
    setConfirm({
      pending: {
        confirmation,
        action: label,
        deleting: false,
        onRow: false,
        pageName: place.pageName,
        pluginName: place.pluginName,
      },
      button,
    });
  };

  const list = new Intl.ListFormat(i18n.language, {
    style: "long",
    type: "conjunction",
  }).format(
    changed.map((name) => {
      const field = byName.get(name);
      return field === undefined ? name : textOf(field.label, scope) || name;
    }),
  );
  const words =
    changed.length === 0
      ? creating
        ? t("pluginPages.form.added")
        : ""
      : t("pluginPages.form.changed", {
          fields: `${list.charAt(0).toUpperCase()}${list.slice(1)}`,
        });
  const busy = save.running;
  const groups = fieldGroups(fields, values);
  // A form of more than one section stands in two columns on a wide screen, each section whole, so
  // a long form does not leave half the page empty. Below 1280px it is one column, as before. Where
  // the help margin stands beside it, the margin takes that width instead, so the form keeps one
  // column.
  const twoColumns =
    groups.length > 1 && !(help?.home === "margin" && help.hasNotes);

  return (
    <div className="flex flex-col gap-section">
      <form
        noValidate
        aria-label={t("pluginPages.form.label", { page: place.pageName })}
        className={`flex flex-col gap-section ${twoColumns ? "max-w-4xl xl:max-w-none" : "max-w-4xl"}`}
        onSubmit={(event) => {
          event.preventDefault();
          onSave();
        }}
      >
        <LeaveGuard when={changed.length > 0 && leaving === null} />
        {keyed(config.hints ?? [], (hint) => textOf(hint.text, scope)).map(
          ({ item: hint, key }) => (
            <InlineAlert
              key={key}
              tone={
                hint.type === "error" || hint.type === "warning"
                  ? "critical"
                  : "neutral"
              }
              icon={
                hint.type === "warning" || hint.type === "error"
                  ? "warning"
                  : "info"
              }
              className="max-w-3xl"
            >
              {textOf(hint.text, scope)}
            </InlineAlert>
          ),
        )}
        <div
          className={
            twoColumns
              ? "flex flex-col gap-section xl:block xl:columns-2 xl:gap-x-12"
              : "flex flex-col gap-section"
          }
        >
          {keyed(groups, (group) => group.title).map(({ item: group, key }) => (
            <section
              key={key}
              aria-label={group.title || undefined}
              className={
                twoColumns
                  ? "flex break-inside-avoid flex-col gap-group xl:mb-section xl:last:mb-0"
                  : "flex flex-col gap-group"
              }
            >
              {group.title === "" ? null : (
                <h2 className="text-section text-foreground">
                  <bdi dir="auto">{group.title}</bdi>
                </h2>
              )}
              <HelpGroup name={group.title === "" ? null : group.title}>
                <div className={SETTING_FORM}>
                  {keyed(
                    group.fields,
                    (field) =>
                      field.name ??
                      `note:${textOf(field.text ?? field.label, scope)}`,
                  ).map(({ item: field, key }) => {
                    if (field.type === "hint" || field.type === "paragraph") {
                      const text = textOf(field.text ?? field.label, scope);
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
                    const problem = problems[field.name];
                    const reason = holding.has(field.name)
                      ? t(
                          holding.get(field.name) === true
                            ? "settings.dependentsOn"
                            : "settings.dependentsOff",
                          {
                            name: textOf(field.label, values),
                          },
                        )
                      : undefined;
                    return (
                      <PluginField
                        // A secret's input starts empty again once it is cleared.
                        key={
                          secrets.includes(field.name)
                            ? `${key}:${String(typedSecrets.key)}`
                            : key
                        }
                        id={idOf(field.name)}
                        plugin={plugin.id}
                        field={field as PluginIndexField & { name: string }}
                        value={values[field.name]}
                        values={values}
                        onChange={(value) => edit(field.name as string, value)}
                        error={
                          form.tried && problem !== undefined
                            ? problemWords(field, problem)
                            : undefined
                        }
                        disabled={state.disabled}
                        reason={reason}
                        busy={busy}
                        editing={!creating}
                      />
                    );
                  })}
                </div>
              </HelpGroup>
            </section>
          ))}
        </div>
        {config.post === undefined ? null : (
          <ServiceSaveBar
            count={count}
            words={words}
            flow={save.flow}
            saveLabel={creating ? t("pluginPages.form.add") : undefined}
            onSave={onSave}
            onCancel={
              creating
                ? () => {
                    if (
                      cancel?.execute?.type === "link" &&
                      cancelTarget !== null
                    ) {
                      setLeaving(cancel.execute.to);
                    } else {
                      window.history.back();
                    }
                  }
                : undefined
            }
            onDiscard={() => {
              save.reset();
              form.discard();
              typedSecrets.clear();
              onDirtyChange(false);
            }}
          />
        )}
      </form>
      {extraButtons.length === 0 ? null : (
        <div className="flex flex-wrap items-center gap-2">
          {keyed(extraButtons, (button) => textOf(button.label, scope)).map(
            ({ item: button, key }) =>
              button.execute?.type === "servicePage" ? (
                <ServicePageButton
                  key={key}
                  label={textOf(button.label, scope)}
                  address={
                    button.disabled === true ||
                    (button.enabled !== undefined &&
                      !holds(button.enabled, initial))
                      ? null
                      : servicePageAddress(
                          button.execute,
                          initial,
                          window.location.hostname,
                        )
                  }
                  busy={busy}
                />
              ) : (
                <Button
                  key={key}
                  variant="neutral"
                  disabled={
                    busy ||
                    button.disabled === true ||
                    (button.enabled !== undefined &&
                      !holds(button.enabled, values))
                  }
                  onClick={() => press(button)}
                >
                  {textOf(button.label, scope)}
                </Button>
              ),
          )}
        </div>
      )}
      {buttonError !== null && confirm === null ? (
        <ReadFailed error={buttonError} onRetry={() => setButtonError(null)}>
          {t("pluginPages.confirm.failed")}
        </ReadFailed>
      ) : null}
      <PluginConfirmDialog
        pending={confirm?.pending ?? null}
        running={buttonRunning}
        error={confirm === null ? null : buttonError}
        onClose={() => {
          setConfirm(null);
          setButtonError(null);
        }}
        onConfirm={() => {
          const execute = confirm?.button.execute;
          if (execute === undefined || execute.type === "servicePage") {
            return;
          }
          setButtonRunning(true);
          actions
            .run(execute, scope)
            .then(() => setConfirm(null))
            .catch((error: unknown) => setButtonError(error))
            .finally(() => setButtonRunning(false));
        }}
      />
    </div>
  );
}

/**
 * The button to the service's own web page: a link in a new tab, marked as one for the eye and for
 * assistive technology. Without an address (the service is off as saved, or its port is not a port)
 * it is a disabled button.
 */
function ServicePageButton({
  label,
  address,
  busy,
}: {
  label: string;
  address: string | null;
  busy: boolean;
}) {
  const { t } = useTranslation();
  const content = (
    <>
      {label}
      <ExternalMark aria-hidden="true" />
      <span className="sr-only">{t("app.newTab")}</span>
    </>
  );
  if (address === null || busy) {
    return (
      <Button variant="neutral" disabled>
        {content}
      </Button>
    );
  }
  return (
    <Button
      variant="neutral"
      render={<a href={address} target="_blank" rel="noopener noreferrer" />}
    >
      {content}
    </Button>
  );
}
