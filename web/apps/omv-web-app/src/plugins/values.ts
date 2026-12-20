// SPDX-License-Identifier: GPL-3.0-or-later
// Small value helpers of the plugin pages. Pure.

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/** Deep equality of values read from JSON: a form's value against what was read. */
export function jsonEqualValue(a: unknown, b: unknown): boolean {
  if (a === b) {
    return true;
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((x, i) => jsonEqualValue(x, b[i]));
  }
  if (isObject(a) && isObject(b)) {
    const keys = Object.keys(a);
    return (
      keys.length === Object.keys(b).length &&
      keys.every((k) => Object.hasOwn(b, k) && jsonEqualValue(a[k], b[k]))
    );
  }
  return false;
}

/** The rows of a list reply: `{ total, data }` as getList answers, or a plain list. */
export function rowsOf(reply: unknown): Record<string, unknown>[] | undefined {
  const list = Array.isArray(reply)
    ? reply
    : isObject(reply) && Array.isArray(reply.data)
      ? reply.data
      : isObject(reply) && isObject(reply.data)
        ? Object.values(reply.data)
        : undefined;
  return list?.filter(isObject);
}

export { isObject };
