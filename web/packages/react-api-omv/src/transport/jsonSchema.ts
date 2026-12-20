// SPDX-License-Identifier: GPL-3.0-or-later
// A small JSON Schema (2020-12) check for the two schemas the plugin pages bring (plugin contracts,
// section 8): the plugin index the transport reads, and each plugin call's request schema, which the
// tool built from the plugin's own datamodel. It knows exactly the keywords those schemas use. A
// schema with any other keyword that could limit a value cannot be checked, and so it fails: a call
// is never sent on a check that was skipped (UI-4). Pure.

/** A JSON Schema, as data. */
export type JsonSchema = boolean | Readonly<Record<string, unknown>>;

// Words that describe a value and never limit it. `x-omv-*` marks are the contract's own and are
// read elsewhere (or not at all), `format` is OMV's own name for a pattern the schema also states.
const ANNOTATIONS = new Set([
  "$schema",
  "$id",
  "title",
  "description",
  "default",
  "examples",
  "format",
  "readOnly",
  "writeOnly",
  "deprecated",
]);

const CHECKED = new Set([
  "$ref",
  "$defs",
  "type",
  "const",
  "enum",
  "anyOf",
  "oneOf",
  "allOf",
  "not",
  "properties",
  "required",
  "additionalProperties",
  "propertyNames",
  "maxProperties",
  "minProperties",
  "items",
  "minItems",
  "maxItems",
  "uniqueItems",
  "minLength",
  "maxLength",
  "pattern",
  "minimum",
  "maximum",
  "exclusiveMinimum",
  "exclusiveMaximum",
  "multipleOf",
]);

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

const typeOf = (v: unknown): string => {
  if (v === null) {
    return "null";
  }
  if (Array.isArray(v)) {
    return "array";
  }
  return typeof v;
};

function hasType(value: unknown, type: unknown): boolean {
  switch (type) {
    case "null":
      return value === null;
    case "boolean":
      return typeof value === "boolean";
    case "string":
      return typeof value === "string";
    case "number":
      return typeof value === "number" && Number.isFinite(value);
    case "integer":
      return typeof value === "number" && Number.isInteger(value);
    case "array":
      return Array.isArray(value);
    case "object":
      return isObject(value);
    default:
      return false;
  }
}

/** Deep equality of JSON values, for const, enum and uniqueItems. */
export function jsonEqual(a: unknown, b: unknown): boolean {
  if (a === b) {
    return true;
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((x, i) => jsonEqual(x, b[i]));
  }
  if (isObject(a) && isObject(b)) {
    const keys = Object.keys(a);
    return (
      keys.length === Object.keys(b).length &&
      keys.every((k) => Object.hasOwn(b, k) && jsonEqual(a[k], b[k]))
    );
  }
  return false;
}

const patterns = new Map<string, RegExp | null>();

function compile(source: string, flags: string): RegExp | null {
  try {
    return new RegExp(source, flags);
  } catch {
    return null;
  }
}

/** The pattern as an ECMAScript expression, with the u flag where it parses with it; null if not at all. */
function regexOf(source: string): RegExp | null {
  if (!patterns.has(source)) {
    patterns.set(source, compile(source, "u") ?? compile(source, ""));
  }
  return patterns.get(source) ?? null;
}

const at = (path: string, key: string | number) =>
  typeof key === "number" ? `${path}[${String(key)}]` : `${path}.${key}`;

/**
 * Where `value` does not match `schema`, as "path: problem"; empty when it matches. `root` holds the
 * `$defs` a `$ref` of the form `#/$defs/<name>` points to (the schema itself when left out).
 */
export function checkJsonSchema(
  value: unknown,
  schema: JsonSchema,
  root: JsonSchema = schema,
): string[] {
  const problems: string[] = [];
  walk(value, schema, root, "$", problems, 0);
  return problems;
}

/** Whether `value` matches `schema`. */
export const matchesJsonSchema = (
  value: unknown,
  schema: JsonSchema,
  root: JsonSchema = schema,
): boolean => checkJsonSchema(value, schema, root).length === 0;

function walk(
  value: unknown,
  schema: JsonSchema,
  root: JsonSchema,
  path: string,
  out: string[],
  depth: number,
): void {
  if (depth > 64) {
    out.push(`${path}: nested too deeply to check`);
    return;
  }
  if (schema === true) {
    return;
  }
  if (schema === false || !isObject(schema)) {
    out.push(`${path}: not allowed`);
    return;
  }
  for (const key of Object.keys(schema)) {
    if (!CHECKED.has(key) && !ANNOTATIONS.has(key) && !key.startsWith("x-")) {
      out.push(`${path}: the keyword ${key} cannot be checked`);
      return;
    }
  }
  const s = schema;
  const sub = (v: unknown, child: unknown, p: string) =>
    walk(v, child as JsonSchema, root, p, out, depth + 1);
  const fits = (v: unknown, child: unknown) =>
    checkJsonSchema(v, child as JsonSchema, root).length === 0;

  if (typeof s.$ref === "string") {
    const match = /^#\/\$defs\/([A-Za-z0-9_.-]+)$/.exec(s.$ref);
    const defs = isObject(root) ? root.$defs : undefined;
    const target =
      match && isObject(defs) && Object.hasOwn(defs, match[1] as string)
        ? defs[match[1] as string]
        : undefined;
    if (target === undefined) {
      out.push(`${path}: the reference ${s.$ref} cannot be followed`);
      return;
    }
    sub(value, target, path);
  }

  if (s.type !== undefined) {
    const types = Array.isArray(s.type) ? s.type : [s.type];
    if (!types.some((t) => hasType(value, t))) {
      out.push(`${path}: expected ${types.join(" or ")}, got ${typeOf(value)}`);
      return;
    }
  }
  if (Object.hasOwn(s, "const") && !jsonEqual(value, s.const)) {
    out.push(`${path}: not the one allowed value`);
  }
  if (Array.isArray(s.enum) && !s.enum.some((e) => jsonEqual(value, e))) {
    out.push(`${path}: not one of the allowed values`);
  }
  if (Array.isArray(s.allOf)) {
    for (const alt of s.allOf) {
      sub(value, alt, path);
    }
  }
  if (Array.isArray(s.anyOf) && !s.anyOf.some((alt) => fits(value, alt))) {
    out.push(`${path}: matches none of the alternatives`);
  }
  if (Array.isArray(s.oneOf)) {
    const n = s.oneOf.filter((alt) => fits(value, alt)).length;
    if (n !== 1) {
      out.push(`${path}: matches ${String(n)} of the alternatives, not one`);
    }
  }
  if (s.not !== undefined && fits(value, s.not)) {
    out.push(`${path}: matches what is not allowed`);
  }

  if (typeof value === "string") {
    const length = [...value].length;
    if (typeof s.minLength === "number" && length < s.minLength) {
      out.push(`${path}: shorter than ${String(s.minLength)}`);
    }
    if (typeof s.maxLength === "number" && length > s.maxLength) {
      out.push(`${path}: longer than ${String(s.maxLength)}`);
    }
    if (typeof s.pattern === "string") {
      const re = regexOf(s.pattern);
      if (re === null) {
        out.push(`${path}: the pattern cannot be checked`);
      } else if (!re.test(value)) {
        out.push(`${path}: does not match the pattern`);
      }
    }
  }
  if (typeof value === "number") {
    if (typeof s.minimum === "number" && value < s.minimum) {
      out.push(`${path}: below ${String(s.minimum)}`);
    }
    if (typeof s.maximum === "number" && value > s.maximum) {
      out.push(`${path}: above ${String(s.maximum)}`);
    }
    if (typeof s.exclusiveMinimum === "number" && value <= s.exclusiveMinimum) {
      out.push(`${path}: not above ${String(s.exclusiveMinimum)}`);
    }
    if (typeof s.exclusiveMaximum === "number" && value >= s.exclusiveMaximum) {
      out.push(`${path}: not below ${String(s.exclusiveMaximum)}`);
    }
    if (
      typeof s.multipleOf === "number" &&
      s.multipleOf > 0 &&
      !Number.isInteger(value / s.multipleOf)
    ) {
      out.push(`${path}: not a multiple of ${String(s.multipleOf)}`);
    }
  }
  if (Array.isArray(value)) {
    if (typeof s.minItems === "number" && value.length < s.minItems) {
      out.push(`${path}: fewer than ${String(s.minItems)} items`);
    }
    if (typeof s.maxItems === "number" && value.length > s.maxItems) {
      out.push(`${path}: more than ${String(s.maxItems)} items`);
    }
    if (
      s.uniqueItems === true &&
      value.some((x, i) => value.findIndex((y) => jsonEqual(x, y)) !== i)
    ) {
      out.push(`${path}: items repeat`);
    }
    if (s.items !== undefined) {
      value.forEach((item, i) => sub(item, s.items, at(path, i)));
    }
  }
  if (isObject(value)) {
    const keys = Object.keys(value);
    if (typeof s.maxProperties === "number" && keys.length > s.maxProperties) {
      out.push(`${path}: more than ${String(s.maxProperties)} fields`);
    }
    if (typeof s.minProperties === "number" && keys.length < s.minProperties) {
      out.push(`${path}: fewer than ${String(s.minProperties)} fields`);
    }
    if (Array.isArray(s.required)) {
      for (const name of s.required) {
        if (typeof name === "string" && !Object.hasOwn(value, name)) {
          out.push(`${path}: missing ${name}`);
        }
      }
    }
    const props = isObject(s.properties) ? s.properties : {};
    for (const key of keys) {
      if (s.propertyNames !== undefined) {
        sub(key, s.propertyNames, `${at(path, key)} (its name)`);
      }
      if (Object.hasOwn(props, key)) {
        sub(value[key], props[key], at(path, key));
      } else if (s.additionalProperties === false) {
        out.push(`${path}: unexpected field ${key}`);
      } else if (s.additionalProperties !== undefined) {
        sub(value[key], s.additionalProperties, at(path, key));
      }
    }
  }
}
