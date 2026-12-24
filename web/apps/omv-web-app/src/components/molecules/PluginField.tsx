// SPDX-License-Identifier: GPL-3.0-or-later
// One field of a plugin's form (plugin contracts, section 3), as a settings row: its label in the
// first column, the control beside it, sized to what it holds, and the plugin's hint as the row's note
// (in the help margin, or under the label behind "Show help").
// A switch for a checkbox, a select for a list (written out, read from the plugin, or one of the
// interface's own lists through the contract's own call), a text, number, tag or secret field, a
// path with the interface's own folder list (folderBrowser), or a file's text in a tall code box
// across the whole row, its language named beside its label (codeEditor; never highlighted or run).
// A secret is masked and opens empty; it never takes a value from a reply (UI-6). The plugin's words
// are shown as text (UI-2). A switch that keeps other fields disabled while it is off (a modifier
// the classic form would hide them by) says why once, under itself (`reason`).
import type {
  PluginIndexField,
  PluginIndexPicker,
} from "@atrium-ui/react-api-omv/generated";
import { usePluginRead } from "@atrium-ui/react-api-omv/plugins";
import {
  cn,
  CodeField,
  Field,
  FieldControl,
  FieldError,
  FieldLabel,
  fieldWidthFor,
  SecretField,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  selectWidthFor,
  Skeleton,
  SuggestField,
  Switch,
  TextareaField,
  type FieldWidth,
} from "@atrium-ui/react-ui-components";
import { useTranslation } from "react-i18next";
import { useSshKeys } from "../../hooks/useJobsReads.ts";
import { useNetworkDevices } from "../../hooks/useNetworkReads.ts";
import { useSharedFoldersAll } from "../../hooks/useSharesReads.ts";
import {
  useAllAccounts,
  useAllGroups,
  useSslCertificates,
} from "../../hooks/useSystemReads.ts";
import {
  choicesOf,
  pickerChoices,
  type Choice,
  type ListPicker,
} from "../../plugins/choices.ts";
import { paramsOf, textOf, textOfValue } from "../../plugins/template.ts";
import { rowsOf } from "../../plugins/values.ts";
import { PluginFolderField } from "./PluginFolderField.tsx";
import { ServiceSettingRow } from "./ServiceSettingRow.tsx";

interface FieldProps {
  /** The control's id: the error summary's link moves here. */
  id: string;
  plugin: string;
  field: PluginIndexField & { name: string };
  value: unknown;
  values: Readonly<Record<string, unknown>>;
  onChange: (value: unknown) => void;
  /** The words for a refused value, shown once the reader tried to save or left the field. */
  error?: string;
  disabled: boolean;
  /** A switch: why the fields it holds are disabled ("Turn on … to change these."), while it is off. */
  reason?: string;
  busy: boolean;
  /** The field holds a stored secret: say that empty keeps it. */
  editing: boolean;
}

/** How wide a text field is, by what the plugin says it holds. */
function textWidth(field: PluginIndexField, value: unknown): FieldWidth {
  switch (field.validators?.patternType) {
    case "port":
    case "integer":
    case "numeric":
      return "number";
    case "time":
      return "code";
    case "ipv4":
    case "netmask":
      return "address";
    case "email":
    case "domainName":
    case "hostName":
    case "ipv6":
      return "wide";
    default:
      break;
  }
  const max = field.validators?.maxLength;
  const length = Math.max(textOfValue(value).length, 4);
  if (max !== undefined && max <= 40) {
    return fieldWidthFor(Math.max(Math.min(max, 24), length));
  }
  return fieldWidthFor(Math.max(length, 20));
}

export function PluginField(props: FieldProps) {
  const { field } = props;
  const label = textOf(field.label, props.values);
  const about = textOf(field.hint, props.values) || undefined;
  const id = props.id;
  const switchy = field.type === "checkbox";
  if (field.type === "codeEditor") {
    // A file's text takes the whole row, its label above it: a compose file needs the width.
    return (
      <div className="border-t border-border py-3.5 first:border-t-0 first:pt-0">
        <CodeEditor {...props} label={label} about={about} />
      </div>
    );
  }
  return (
    <ServiceSettingRow
      label={label}
      about={about}
      labelFor={switchy ? id : undefined}
      reason={props.reason}
    >
      <Control {...props} label={label} />
    </ServiceSettingRow>
  );
}

function CodeEditor({
  field,
  value,
  onChange,
  error,
  disabled,
  busy,
  id,
  label,
  about,
  values,
}: FieldProps & { label: string; about: string | undefined }) {
  const { t } = useTranslation();
  const language =
    field.language === undefined || field.language === "none"
      ? undefined
      : t(`pluginPages.form.language.${field.language}`);
  return (
    <CodeField
      id={id}
      label={label}
      language={language}
      hint={about}
      value={typeof value === "string" ? value : textOfValue(value)}
      onChange={(event) => onChange(event.target.value)}
      error={error}
      disabled={disabled}
      readOnly={busy || field.readonly === true}
      placeholder={textOf(field.placeholder, values) || undefined}
      dir="ltr"
    />
  );
}

function Control({
  plugin,
  field,
  value,
  values,
  onChange,
  error,
  disabled,
  busy,
  editing,
  id,
  label,
}: FieldProps & { label: string }) {
  const { t } = useTranslation();
  const placeholder = textOf(field.placeholder, values) || undefined;
  const readOnly = busy || field.readonly === true;
  const text = typeof value === "string" ? value : textOfValue(value);
  switch (field.type) {
    case "checkbox":
      return (
        <Switch
          id={id}
          checked={value === true}
          disabled={disabled}
          readOnly={readOnly}
          onCheckedChange={(on) => onChange(on)}
        />
      );
    case "select":
    case "sharedFolderSelect":
    case "sslCertSelect":
    case "sshCertSelect":
      return (
        <ChoiceField
          id={id}
          plugin={plugin}
          field={field}
          values={values}
          value={text}
          onChange={onChange}
          label={label}
          error={error}
          disabled={disabled}
          readOnly={readOnly}
        />
      );
    case "textarea":
      return (
        <TextareaField
          id={id}
          label={<span className="sr-only">{label}</span>}
          value={text}
          onChange={(event) => onChange(event.target.value)}
          error={error}
          disabled={disabled}
          readOnly={readOnly}
          placeholder={placeholder}
          mono
          rows={field.rows ?? 3}
          className="w-full"
        />
      );
    case "folderBrowser":
      return (
        <PluginFolderField
          id={id}
          field={field}
          label={label}
          value={text}
          values={values}
          onChange={onChange}
          error={error}
          disabled={disabled}
          readOnly={readOnly}
          placeholder={placeholder}
        />
      );
    case "passwordInput":
      return (
        <SecretField
          id={id}
          label={<span className="sr-only">{label}</span>}
          revealLabel={t("pluginPages.form.reveal")}
          hint={editing ? t("pluginPages.form.secretKeep") : undefined}
          hintKind="rule"
          onChange={(event) => onChange(event.target.value)}
          error={error}
          disabled={disabled}
          readOnly={readOnly}
          width="name"
        />
      );
    case "numberInput":
    case "slider":
    case "binaryUnitInput":
    case "textInput":
    case "tagInput": {
      const numeric = field.type === "numberInput" || field.type === "slider";
      const width: FieldWidth = numeric
        ? "number"
        : field.type === "tagInput"
          ? "wide"
          : field.type === "binaryUnitInput"
            ? "code"
            : textWidth(field, text);
      const unit =
        field.type === "binaryUnitInput" && field.defaultUnit !== undefined
          ? field.defaultUnit
          : null;
      const suggest =
        field.type === "textInput" &&
        field.suggestions === true &&
        field.readonly !== true &&
        (field.options?.call !== undefined ||
          field.options?.data !== undefined);
      if (suggest) {
        return (
          <Field invalid={error === undefined ? undefined : true}>
            <FieldLabel className="sr-only">{label}</FieldLabel>
            <SuggestedText
              id={id}
              plugin={plugin}
              field={field}
              values={values}
              value={text}
              onChange={onChange}
              disabled={disabled}
              readOnly={readOnly}
              placeholder={placeholder}
            />
            {error === undefined ? null : <FieldError>{error}</FieldError>}
          </Field>
        );
      }
      return (
        <Field invalid={error === undefined ? undefined : true}>
          <FieldLabel className="sr-only">{label}</FieldLabel>
          <span className="flex items-center gap-2">
            <FieldControl
              id={id}
              width={width}
              name={field.name}
              value={text}
              inputMode={numeric ? "numeric" : undefined}
              autoComplete="off"
              spellCheck={false}
              disabled={disabled}
              readOnly={readOnly}
              placeholder={placeholder}
              className={cn(
                numeric && "tabular-nums",
                // A value the plugin only shows: read as text on the label's line, not as a box
                // that looks as if it takes typing.
                field.readonly === true &&
                  "border-transparent bg-transparent px-0 hover:not-data-disabled:border-transparent",
              )}
              onChange={(event) => onChange(event.target.value)}
            />
            {unit === null ? null : (
              <span className="text-muted-foreground">{unit}</span>
            )}
          </span>
          {field.type === "tagInput" ? (
            <p className="text-sm text-muted-foreground">
              {t("pluginPages.form.tags")}
            </p>
          ) : null}
          {error === undefined ? null : <FieldError>{error}</FieldError>}
        </Field>
      );
    }
    default:
      return null;
  }
}

/**
 * A text field with suggestions (OMV's `suggestions`): the values the plugin lists, offered as the
 * reader types, in the interface's own list, while any other value may still be typed. A failed
 * read offers none. As wide as the longest of them.
 */
function SuggestedText({
  id,
  plugin,
  field,
  values,
  value,
  onChange,
  disabled,
  readOnly,
  placeholder,
}: {
  id: string;
  plugin: string;
  field: PluginIndexField & { name: string };
  values: Readonly<Record<string, unknown>>;
  value: string;
  onChange: (value: unknown) => void;
  disabled: boolean;
  readOnly: boolean;
  placeholder: string | undefined;
}) {
  const { t } = useTranslation();
  const call = field.options?.call;
  const read = usePluginRead(
    plugin,
    call,
    paramsOf(field.options?.params, values),
    { focus: false },
  );
  const items =
    call === undefined
      ? (field.options?.data as readonly unknown[] | undefined)
      : Array.isArray(read.data)
        ? (read.data as readonly unknown[])
        : rowsOf(read.data);
  const suggestions = choicesOf(items, field.valueField, field.textField).map(
    (choice) => choice.value,
  );
  return (
    <SuggestField
      id={id}
      name={field.name}
      value={value}
      onValueChange={onChange}
      suggestions={suggestions}
      width={selectWidthFor([value, placeholder ?? "", ...suggestions])}
      placeholder={placeholder}
      disabled={disabled}
      readOnly={readOnly}
      openLabel={t("pluginPages.form.suggestions")}
    />
  );
}

interface ChoiceProps {
  id: string;
  plugin: string;
  field: PluginIndexField & { name: string };
  values: Readonly<Record<string, unknown>>;
  value: string;
  onChange: (value: unknown) => void;
  label: string;
  error?: string;
  disabled: boolean;
  readOnly: boolean;
}

/** Where a select's choices come from. */
function ChoiceField(props: ChoiceProps) {
  const { field } = props;
  const named: PluginIndexPicker | undefined =
    field.picker ?? field.options?.picker;
  const picker: ListPicker | undefined =
    (named === "folder" ? undefined : named) ??
    (field.type === "sharedFolderSelect"
      ? "sharedFolder"
      : field.type === "sslCertSelect"
        ? "sslCertificate"
        : field.type === "sshCertSelect"
          ? "sshCertificate"
          : undefined);
  if (picker !== undefined) {
    return <PickerChoices {...props} picker={picker} />;
  }
  if (field.options?.call !== undefined) {
    return <CallChoices {...props} call={field.options.call} />;
  }
  return (
    <ChoiceSelect
      {...props}
      state={{
        kind: "ready",
        choices: choicesOf(
          field.options?.data as readonly unknown[] | undefined,
          field.valueField,
          field.textField,
        ),
      }}
    />
  );
}

type ChoiceState =
  | { kind: "loading" }
  | { kind: "failed" }
  | { kind: "ready"; choices: Choice[] };

const stateOf = (
  query: { data?: unknown; isError: boolean },
  choices: (reply: unknown) => Choice[],
): ChoiceState =>
  query.data !== undefined
    ? { kind: "ready", choices: choices(query.data) }
    : query.isError
      ? { kind: "failed" }
      : { kind: "loading" };

function CallChoices(props: ChoiceProps & { call: string }) {
  const { field } = props;
  const read = usePluginRead(
    props.plugin,
    props.call,
    paramsOf(field.options?.params, props.values),
    { focus: false },
  );
  return (
    <ChoiceSelect
      {...props}
      state={stateOf(read, (reply) =>
        choicesOf(rowsOf(reply), field.valueField, field.textField),
      )}
    />
  );
}

/** One of the interface's own lists, read through the contract's own call; the index's is never sent. */
function PickerChoices(props: ChoiceProps & { picker: ListPicker }) {
  switch (props.picker) {
    case "sharedFolder":
      return <SharedFolderChoices {...props} />;
    case "sslCertificate":
      return <SslChoices {...props} />;
    case "sshCertificate":
      return <SshChoices {...props} />;
    case "user":
      return <UserChoices {...props} />;
    case "networkInterface":
      return <InterfaceChoices {...props} />;
    case "group":
      return <GroupChoices {...props} />;
  }
}

function GroupChoices(props: ChoiceProps) {
  const read = useAllGroups();
  return (
    <ChoiceSelect
      {...props}
      state={stateOf(read, (r) => pickerChoices("group", r))}
    />
  );
}

function SharedFolderChoices(props: ChoiceProps) {
  const read = useSharedFoldersAll();
  return (
    <ChoiceSelect
      {...props}
      state={stateOf(read, (r) => pickerChoices("sharedFolder", r))}
    />
  );
}

function SslChoices(props: ChoiceProps) {
  const read = useSslCertificates();
  return (
    <ChoiceSelect
      {...props}
      state={stateOf(read, (r) => pickerChoices("sslCertificate", r))}
    />
  );
}

function SshChoices(props: ChoiceProps) {
  const read = useSshKeys();
  return (
    <ChoiceSelect
      {...props}
      state={stateOf(read, (r) => pickerChoices("sshCertificate", r))}
    />
  );
}

function UserChoices(props: ChoiceProps) {
  const read = useAllAccounts();
  return (
    <ChoiceSelect
      {...props}
      state={stateOf(read, (r) => pickerChoices("user", r))}
    />
  );
}

function InterfaceChoices(props: ChoiceProps) {
  const read = useNetworkDevices();
  return (
    <ChoiceSelect
      {...props}
      state={stateOf(read, (r) => pickerChoices("networkInterface", r))}
    />
  );
}

function ChoiceSelect({
  id,
  field,
  values,
  value,
  onChange,
  label,
  error,
  disabled,
  readOnly,
  state,
}: ChoiceProps & { state: ChoiceState }) {
  const { t } = useTranslation();
  if (state.kind === "loading") {
    return (
      <span className="flex items-center" aria-busy="true">
        <span className="sr-only" role="status">
          {t("pluginPages.form.loadingChoices")}
        </span>
        <Skeleton shape="block" className="h-control w-56" />
      </span>
    );
  }
  if (state.kind === "failed") {
    return (
      <p className="text-sm text-critical-label">
        {t("pluginPages.form.choicesFailed")}
      </p>
    );
  }
  const empty =
    field.hasEmptyOption === true
      ? [
          {
            value: "",
            label:
              textOf(field.emptyOptionText, values) ||
              t("pluginPages.form.none"),
          },
        ]
      : [];
  const choices = [...empty, ...state.choices];
  // A stored value the list does not hold any more is still shown as it is, so it is never
  // replaced without the reader seeing it.
  if (value !== "" && !choices.some((c) => c.value === value)) {
    choices.push({ value, label: value });
  }
  if (choices.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        {t("pluginPages.form.noChoices")}
      </p>
    );
  }
  const placeholder =
    textOf(field.placeholder, values) || t("pluginPages.form.choose");
  const chosen = choices.some((c) => c.value === value) ? value : null;
  return (
    <span className="flex flex-col gap-1">
      <Select
        items={choices}
        value={chosen}
        disabled={disabled}
        readOnly={readOnly}
        onValueChange={(next) => {
          if (typeof next === "string") {
            onChange(next);
          }
        }}
      >
        <SelectTrigger
          id={id}
          aria-label={label}
          aria-invalid={error === undefined ? undefined : true}
          placeholder={placeholder}
          width={selectWidthFor([placeholder, ...choices.map((c) => c.label)])}
        />
        <SelectContent>
          {choices.map((c) => (
            <SelectItem key={c.value} value={c.value} label={c.label}>
              <bdi dir="auto">{c.label}</bdi>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {error === undefined ? null : (
        <p className="text-sm text-critical-label">{error}</p>
      )}
    </span>
  );
}
