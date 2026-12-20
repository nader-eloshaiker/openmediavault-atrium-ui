// SPDX-License-Identifier: GPL-3.0-or-later
// The conditions of a plugin's form, as the index holds them (plugin contracts, section 3: the
// fields' `modifiers` and `validators`, `requiredIf`, an action's `enabled`): an operator over the
// form's fields and literal values. Evaluated on the values the form holds now. Pure.
import type {
  PluginIndexConstraint,
  PluginIndexOperand,
} from "@atrium-ui/react-api-omv/generated";
import { readPath, textOfValue, valueOf } from "./template.ts";
import { jsonEqualValue } from "./values.ts";

const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;

/** Whether a value is "on", as the classic interface reads a checkbox, a flag or its text. */
export const isOn = (v: unknown): boolean =>
  v === true ||
  v === 1 ||
  (typeof v === "string" &&
    ["true", "1", "yes", "y", "on"].includes(v.toLowerCase()));

/** Nothing there: no value, empty text, an empty list or map. A number or a flag is a value. */
export const isEmptyValue = (v: unknown): boolean =>
  v === null ||
  v === undefined ||
  v === "" ||
  (Array.isArray(v) && v.length === 0) ||
  (typeof v === "object" && !Array.isArray(v) && Object.keys(v).length === 0);

function operand(
  o: PluginIndexOperand | undefined,
  values: Readonly<Record<string, unknown>>,
): unknown {
  if (o === undefined) {
    return undefined;
  }
  if ("op" in o) {
    return holds(o, values);
  }
  if ("prop" in o) {
    return readPath(values, o.prop);
  }
  return valueOf(o.value, values);
}

const num = (v: unknown) =>
  typeof v === "number" ? v : Number(textOfValue(v));

/** Whether the condition holds for these values. An operator it does not know never holds. */
export function holds(
  c: PluginIndexConstraint,
  values: Readonly<Record<string, unknown>>,
): boolean {
  const [x, y] = c.args;
  const a = () => operand(x, values);
  const b = () => operand(y, values);
  switch (c.op) {
    case "and":
      return c.args.every((arg) => Boolean(operand(arg, values)));
    case "or":
      return c.args.some((arg) => Boolean(operand(arg, values)));
    case "not":
      return !a();
    case "if":
      return !a() || Boolean(b());
    case "eq":
      return jsonEqualValue(a(), b());
    case "ne":
      return !jsonEqualValue(a(), b());
    case "lt":
      return num(a()) < num(b());
    case "le":
      return num(a()) <= num(b());
    case "gt":
      return num(a()) > num(b());
    case "ge":
      return num(a()) >= num(b());
    case "empty":
      return isEmptyValue(a());
    case "notEmpty":
      return !isEmptyValue(a());
    case "in": {
      const list = b();
      const v = a();
      return Array.isArray(list)
        ? list.some((item) => jsonEqualValue(item, v))
        : typeof list === "string" && list.includes(textOfValue(v));
    }
    case "startsWith":
      return textOfValue(a()).startsWith(textOfValue(b()));
    case "endsWith":
      return textOfValue(a()).endsWith(textOfValue(b()));
    case "regex":
      try {
        return new RegExp(textOfValue(b())).test(textOfValue(a()));
      } catch {
        return false;
      }
    case "length": {
      const v = a();
      const n = Array.isArray(v) || typeof v === "string" ? v.length : 0;
      return y === undefined ? n > 0 : n === num(b());
    }
    case "uuid":
      return UUID.test(textOfValue(a()));
    case "truthy":
      return isOn(a());
    case "falsy":
      return !isOn(a());
  }
}
