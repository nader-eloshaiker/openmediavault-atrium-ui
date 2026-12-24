// SPDX-License-Identifier: GPL-3.0-or-later
// A plugin's form as data (plugin contracts, section 3): its fields' starting values, what each field
// shows, which checks refuse a value, and the request a save sends. The page holds the reader's edits;
// everything else is derived here. A secret field (`passwordInput`, x-omv-secret) never takes a value
// from a reply (UI-6): it starts empty, and a save that leaves it alone sends what is stored, read
// from the reply at that moment, never from the form. Pure.
//
// A switch only switches (owner, 2026-12-24): a `visible` or `hidden` modifier whose condition reads
// only the form's checkboxes (each drawn as a switch) does not hide its field; the field stays in view
// and is disabled instead, and is not checked, exactly as a hidden one is not. What is sent is the
// same as before. A modifier that reads another kind of field (a select) still hides.
import type {
  PluginIndexConstraint,
  PluginIndexField,
  PluginIndexOperand,
  PluginIndexValue,
} from "@atrium-ui/react-api-omv/generated";
import { holds, isEmptyValue, isOn } from "./constraint.ts";
import { paramsOf, textOf, valueOf, type TemplateScope } from "./template.ts";
import { jsonEqualValue } from "./values.ts";

/** OMV's uuid for an object that does not exist yet: a save with it creates the object. */
export const NEW_OBJECT_UUID = "fa4b1c66-ef79-11e5-87a0-0002b3a176b4";

export type FormValues = Readonly<Record<string, unknown>>;

/** Field types that hold no value of their own. */
const NO_VALUE = new Set<PluginIndexField["type"]>([
  "container",
  "divider",
  "hint",
  "paragraph",
]);

/** Every field, the fields of each container in place. */
export function flatFields(
  fields: readonly PluginIndexField[],
): PluginIndexField[] {
  return fields.flatMap((f) =>
    f.type === "container" ? [f, ...flatFields(f.fields ?? [])] : [f],
  );
}

/** The fields that hold a value, by name. */
export function valueFields(
  fields: readonly PluginIndexField[],
): (PluginIndexField & { name: string })[] {
  return flatFields(fields).filter(
    (f): f is PluginIndexField & { name: string } =>
      f.name !== undefined && !NO_VALUE.has(f.type),
  );
}

const emptyOf = (f: PluginIndexField): unknown => {
  switch (f.type) {
    case "checkbox":
      return false;
    case "numberInput":
    case "slider":
      return "";
    case "select":
      return f.multiple ? [] : "";
    default:
      return "";
  }
};

/** A number field's value as its text, the way the reader edits it. */
const asText = (v: unknown): unknown =>
  typeof v === "number" ? String(v) : v === null || v === undefined ? "" : v;

/**
 * The form's starting values: the reply's (an edit or a settings page), else each field's own
 * starting value, else empty. A new object takes OMV's new-object uuid. Secrets start empty.
 */
export function initialValues(
  fields: readonly PluginIndexField[],
  loaded: FormValues | undefined,
  scope: TemplateScope = {},
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const f of valueFields(fields)) {
    let v: unknown;
    if (f.type === "passwordInput") {
      v = "";
    } else if (loaded !== undefined && Object.hasOwn(loaded, f.name)) {
      v = loaded[f.name];
    } else if (f.type === "confObjUuid") {
      v = NEW_OBJECT_UUID;
    } else if (f.value !== undefined) {
      v = valueOf(f.value, scope);
    } else {
      v = emptyOf(f);
    }
    if (f.type === "numberInput" || f.type === "slider") {
      v = asText(v);
    }
    if (f.type === "checkbox") {
      v = isOn(v);
    }
    if (f.type === "select" && !f.multiple && (v === null || v === undefined)) {
      v = "";
    }
    out[f.name] = v;
  }
  return withDepsValues(fields, null, out);
}

/**
 * The `value` modifiers that follow other fields (`deps`, no condition), as the classic form
 * applies them: once at the start, and again whenever one of the fields they follow changes. A
 * schedule's description is such a field.
 */
function withDepsValues(
  fields: readonly PluginIndexField[],
  before: FormValues | null,
  after: Record<string, unknown>,
): Record<string, unknown> {
  const out = after;
  for (const f of valueFields(fields)) {
    for (const m of f.modifiers ?? []) {
      if (m.type !== "value" || m.constraint !== undefined) {
        continue;
      }
      const deps = (m.deps ?? []).filter((d) => d !== f.name);
      if (
        before === null ||
        deps.some((d) => !Object.is(before[d], after[d]))
      ) {
        out[f.name] = valueOf(m.typeConfig, out);
      }
    }
  }
  return out;
}

export interface FieldState {
  hidden: boolean;
  disabled: boolean;
  /** The switches that keep it disabled now, where the classic form would hide it. */
  switchedOffBy: readonly string[];
}

/** The names of the form's checkboxes: each is drawn as a switch. */
export function switchNames(
  fields: readonly PluginIndexField[],
): ReadonlySet<string> {
  return new Set(
    valueFields(fields)
      .filter((f) => f.type === "checkbox")
      .map((f) => f.name),
  );
}

/** Every field a condition reads. */
function propsOf(c: PluginIndexConstraint): string[] {
  const of = (o: PluginIndexOperand | undefined): string[] =>
    o === undefined ? [] : "op" in o ? propsOf(o) : "prop" in o ? [o.prop] : [];
  return c.args.flatMap((arg) => of(arg));
}

const NO_SWITCHES: ReadonlySet<string> = new Set();

/**
 * Whether a field shows and takes input now, from its own settings and its modifiers. Give
 * `switches` (`switchNames`) so that a field a switch would hide stays in view, disabled.
 */
export function fieldState(
  f: PluginIndexField,
  values: FormValues,
  switches: ReadonlySet<string> = NO_SWITCHES,
): FieldState {
  let hidden = f.type === "hidden" || f.type === "confObjUuid";
  let disabled =
    f.disabled === true ||
    (f.disabled !== undefined &&
      f.disabled !== false &&
      isOn(valueOf(f.disabled as PluginIndexValue, values)));
  // Hidden by a switch: kept in view, disabled. The last visibility modifier decides, as before.
  let byModifier: { hide: boolean; by: string[] | null } | null = null;
  // Disabled by a switch (OMV's `disabled` and `enabled` modifiers): the switch says why, once.
  let disabledBy: string[] | null = null;
  for (const m of f.modifiers ?? []) {
    const on = m.constraint === undefined ? true : holds(m.constraint, values);
    const opposite = m.opposite !== false;
    const read = m.constraint === undefined ? [] : propsOf(m.constraint);
    const bySwitch =
      read.length > 0 && read.every((name) => switches.has(name))
        ? [...new Set(read)]
        : null;
    switch (m.type) {
      case "visible":
        if (on || opposite) {
          byModifier = { hide: !on, by: bySwitch };
        }
        break;
      case "hidden":
        if (on || opposite) {
          byModifier = { hide: on, by: bySwitch };
        }
        break;
      case "disabled":
        if (on || opposite) {
          disabled = on;
          disabledBy = on ? bySwitch : null;
        }
        break;
      case "enabled":
        if (on || opposite) {
          disabled = !on;
          disabledBy = on ? null : bySwitch;
        }
        break;
      default:
        break;
    }
  }
  let switchedOffBy: readonly string[] = [];
  if (byModifier !== null) {
    if (byModifier.by === null) {
      hidden = byModifier.hide;
    } else if (byModifier.hide) {
      switchedOffBy = byModifier.by;
    }
  }
  if (disabled && disabledBy !== null) {
    switchedOffBy = [...new Set([...switchedOffBy, ...disabledBy])];
  }
  return {
    hidden,
    disabled: disabled || switchedOffBy.length > 0,
    switchedOffBy,
  };
}

/**
 * The switches that keep another field disabled now, each with whether it is on: each says why
 * once, under itself ("Turn on … to change these.", or "Turn off …" for a field it holds while on),
 * instead of a line under every field.
 */
export function switchesHolding(
  fields: readonly PluginIndexField[],
  values: FormValues,
  switches: ReadonlySet<string>,
): ReadonlyMap<string, boolean> {
  const out = new Map<string, boolean>();
  for (const f of valueFields(fields)) {
    const state = fieldState(f, values, switches);
    if (state.hidden) {
      continue;
    }
    for (const name of state.switchedOffBy) {
      out.set(name, isOn(values[name]));
    }
  }
  return out;
}

/**
 * The values after the reader changed one: the value modifiers (`checked`, `unchecked`, `value`)
 * whose condition turned on or off with this change set their field, as the classic form does.
 */
export function afterEdit(
  fields: readonly PluginIndexField[],
  before: FormValues,
  name: string,
  value: unknown,
): Record<string, unknown> {
  const after: Record<string, unknown> = { ...before, [name]: value };
  return withValueModifiers(fields, before, after);
}

/** Apply the value modifiers whose condition differs between `before` and `after`. */
export function withValueModifiers(
  fields: readonly PluginIndexField[],
  before: FormValues | null,
  after: Record<string, unknown>,
): Record<string, unknown> {
  const out = { ...after };
  for (const f of valueFields(fields)) {
    for (const m of f.modifiers ?? []) {
      if (
        m.type !== "checked" &&
        m.type !== "unchecked" &&
        m.type !== "value"
      ) {
        continue;
      }
      if (m.type === "value" && m.constraint === undefined) {
        continue; // follows its deps, below
      }
      const now =
        m.constraint === undefined ? true : holds(m.constraint, after);
      const was =
        before === null
          ? !now
          : m.constraint === undefined
            ? true
            : holds(m.constraint, before);
      if (now === was) {
        continue;
      }
      if (m.type === "value") {
        if (now) {
          out[f.name] = valueOf(m.typeConfig, after);
        }
      } else if (now || m.opposite !== false) {
        out[f.name] = m.type === "checked" ? now : !now;
      }
    }
  }
  return before === null ? out : withDepsValues(fields, before, out);
}

/** Why a field's value is refused. The page puts each into words. */
export type FieldProblem =
  | { kind: "required" }
  | { kind: "min"; min: number }
  | { kind: "max"; max: number }
  | { kind: "minLength"; min: number }
  | { kind: "maxLength"; max: number }
  | { kind: "number" }
  | { kind: "pattern" }
  | { kind: "patternType"; type: string }
  | { kind: "message"; text: PluginIndexField["label"] };

// OMV's own value checks by name (its form's patternType), for the ones a value can be told by. The
// others are left to the backend, which checks every value again against its datamodel.
const PATTERN_TYPES: Readonly<Record<string, RegExp>> = {
  integer: /^-?\d+$/,
  numeric: /^-?\d+$/,
  decimal: /^-?\d+(\.\d+)?$/,
  float: /^-?\d+(\.\d+)?([eE][-+]?\d+)?$/,
  port: /^\d{1,5}$/,
  time: /^([01]?\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/,
  email: /^[^\s@]+@[^\s@]+$/,
  ipv4: /^((25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(25[0-5]|2[0-4]\d|1?\d?\d)$/,
  netmask: /^((25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(25[0-5]|2[0-4]\d|1?\d?\d)$/,
  macAddress: /^([0-9a-fA-F]{2}[:-]){5}[0-9a-fA-F]{2}$/,
  hostName:
    /^[a-zA-Z0-9]([-a-zA-Z0-9]{0,61}[a-zA-Z0-9])?(\.[a-zA-Z0-9]([-a-zA-Z0-9]{0,61}[a-zA-Z0-9])?)*$/,
  domainName:
    /^[a-zA-Z0-9]([-a-zA-Z0-9]{0,61}[a-zA-Z0-9])?(\.[a-zA-Z0-9]([-a-zA-Z0-9]{0,61}[a-zA-Z0-9])?)*$/,
  wordChars: /^[\w]+$/,
};

/**
 * Whether text matches a plugin's own pattern. A pattern that cannot be read here is left to the
 * backend, which checks every value again.
 */
function patternHolds(source: string, text: string): boolean {
  for (const flags of ["u", ""]) {
    try {
      return new RegExp(source, flags).test(text);
    } catch {
      // Try without the u flag: OMV's patterns are PHP's, and some only parse that way.
    }
  }
  return true;
}

const isNumberField = (f: PluginIndexField) =>
  f.type === "numberInput" || f.type === "slider";

const textOfField = (v: unknown) =>
  typeof v === "string" ? v : typeof v === "number" ? String(v) : "";

/** The checks a field's value fails now, first problem only; fields that are hidden or off are not checked. */
export function problemsOf(
  fields: readonly PluginIndexField[],
  values: FormValues,
): Map<string, FieldProblem> {
  const out = new Map<string, FieldProblem>();
  const switches = switchNames(fields);
  for (const f of valueFields(fields)) {
    const state = fieldState(f, values, switches);
    if (state.disabled || (state.hidden && f.type !== "hidden")) {
      continue;
    }
    if (f.type === "confObjUuid" || f.type === "hidden") {
      continue;
    }
    const v = values[f.name];
    const val = f.validators ?? {};
    const required =
      val.required === true ||
      (val.requiredIf !== undefined && holds(val.requiredIf, values));
    const empty = f.type === "checkbox" ? false : isEmptyValue(v);
    const problem = ((): FieldProblem | null => {
      if (empty) {
        return required && !(f.type === "passwordInput")
          ? { kind: "required" }
          : null;
      }
      const text = textOfField(v);
      if (isNumberField(f)) {
        const n = Number(text);
        if (text.trim() === "" || !Number.isFinite(n)) {
          return { kind: "number" };
        }
        const min = val.min ?? f.min;
        const max = val.max ?? f.max;
        if (min !== undefined && n < min) {
          return { kind: "min", min };
        }
        if (max !== undefined && n > max) {
          return { kind: "max", max };
        }
      }
      if (typeof v === "string") {
        if (val.minLength !== undefined && [...v].length < val.minLength) {
          return { kind: "minLength", min: val.minLength };
        }
        if (val.maxLength !== undefined && [...v].length > val.maxLength) {
          return { kind: "maxLength", max: val.maxLength };
        }
        if (val.pattern !== undefined) {
          if (!patternHolds(val.pattern.pattern, v)) {
            return val.pattern.message === undefined
              ? { kind: "pattern" }
              : { kind: "message", text: val.pattern.message };
          }
        }
      }
      if (val.patternType !== undefined) {
        const re = PATTERN_TYPES[val.patternType];
        if (re !== undefined && !re.test(text)) {
          return { kind: "patternType", type: val.patternType };
        }
      }
      return null;
    })();
    const custom =
      problem ??
      (val.custom ?? [])
        .filter((c) => !holds(c.constraint, values))
        .map((c): FieldProblem => ({
          kind: "message",
          text: c.message ?? "",
        }))[0] ??
      null;
    if (custom !== null) {
      out.set(f.name, custom);
    }
  }
  return out;
}

/** The names of the fields whose value differs from where it started. Secrets count once typed. */
export function changedFields(
  fields: readonly PluginIndexField[],
  initial: FormValues,
  values: FormValues,
): string[] {
  return valueFields(fields)
    .filter((f) => f.type !== "confObjUuid")
    .filter((f) => !jsonEqualValue(initial[f.name], values[f.name]))
    .map((f) => f.name);
}

/** A field's value as the request carries it: a number as a number, text trimmed when it asks. */
function sent(f: PluginIndexField, v: unknown): unknown {
  if (isNumberField(f)) {
    const text = textOfField(v).trim();
    return text === "" ? null : Number(text);
  }
  if (f.type === "checkbox") {
    return v === true;
  }
  if (typeof v === "string" && f.trim === true) {
    return v.trim();
  }
  return v;
}

/**
 * The request a save sends: every field that holds a value (OMV's form sends all of them, also the
 * ones that are off now), then the post's own parameters filled in. A secret the reader left alone
 * sends what `loaded` holds for it, read from the reply at this moment.
 */
export function requestOf(
  fields: readonly PluginIndexField[],
  values: FormValues,
  loaded: FormValues | undefined,
  postParams: Readonly<Record<string, PluginIndexValue>> | undefined,
  scope: TemplateScope = {},
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const f of valueFields(fields)) {
    if (f.submitValue === false) {
      continue;
    }
    let v = values[f.name];
    if (f.type === "passwordInput" && (v === "" || v === undefined)) {
      v = loaded?.[f.name] ?? "";
    }
    out[f.name] = sent(f, v);
  }
  return { ...out, ...paramsOf(postParams, { ...scope, ...values }) };
}

/** The form's secret fields, by name: never pre-filled from a reply, never kept (UI-6). */
export const secretFields = (fields: readonly PluginIndexField[]): string[] =>
  valueFields(fields)
    .filter((f) => f.type === "passwordInput" || f.secret === true)
    .map((f) => f.name);

/** The fields between two dividers, under the divider's title. */
export interface FieldGroup {
  title: string;
  fields: PluginIndexField[];
}

/** A form's fields in groups: a divider starts one under its title; a container's fields stand in place. */
export function fieldGroups(
  fields: readonly PluginIndexField[],
  values: FormValues,
): FieldGroup[] {
  const groups: FieldGroup[] = [{ title: "", fields: [] }];
  const add = (list: readonly PluginIndexField[]) => {
    for (const f of list) {
      if (f.type === "divider") {
        groups.push({ title: textOf(f.title ?? f.text, values), fields: [] });
      } else if (f.type === "container") {
        add(f.fields ?? []);
      } else {
        groups.at(-1)?.fields.push(f);
      }
    }
  };
  add(fields);
  return groups.filter((g) => g.fields.length > 0 || g.title !== "");
}
