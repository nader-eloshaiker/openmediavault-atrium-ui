// SPDX-License-Identifier: GPL-3.0-or-later
// The one way a route reads its address (UI-4, docs/design/forms.md 3). Every path parameter goes
// through a valibot schema before a page sees it, and no schema ever throws: a value that does not
// pass becomes null (an object that is not there, which the page shows as not found without a call
// for it) or "" (a segment that selects nothing in a fixed table). A parameter is only an identifier of
// the object viewed; nothing in an address names a service, a method or the parameters of a call, and
// nothing in it is a place to go next (UI-3).
//
// The router decodes a segment before it is parsed, so a schema sees "sd/a" for "sd%2Fa" and refuses
// it as any other value with a slash. The checks themselves stay with the models that own each name
// (isDiskName, isPoolAddress, ...), so the address and the page use the same rule.
import * as v from "valibot";

/** A parameter's value is never longer than this, whatever its own rule allows. */
export const MAX_PARAM_LENGTH = 1024;

const text = v.pipe(v.string(), v.maxLength(MAX_PARAM_LENGTH));

/**
 * An identifier of the object viewed: the value when `accepts` passes it, else null. The page shows
 * null as "not found" and makes no call for it.
 */
export const objectParam = (accepts: (value: string) => boolean) =>
  v.fallback(v.nullable(v.pipe(text, v.check(accepts))), null);

/**
 * A segment that selects an entry of a fixed table (the menu, the plugin index): the value when
 * `accepts` passes it, else "", which selects nothing.
 */
export const segmentParam = (accepts: (value: string) => boolean) =>
  v.fallback(v.pipe(text, v.check(accepts)), "");

type ParamEntries = Record<
  string,
  ReturnType<typeof objectParam> | ReturnType<typeof segmentParam>
>;

type ParamsOf<TEntries extends ParamEntries> = v.InferOutput<
  v.ObjectSchema<TEntries, undefined>
>;

/** The checked parameters' raw form again, for links: null is written as "". */
function stringifyParams<TEntries extends ParamEntries>(
  params: ParamsOf<TEntries>,
): Record<keyof TEntries, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(params)) {
    out[key] = typeof value === "string" ? value : "";
  }
  // Every key of the schema is in `params` (the parse below fills each one): the shape holds.
  return out as Record<keyof TEntries, string>;
}

/**
 * A route's `params` option from its parameters' schemas: `parse` checks each one (and drops any
 * other), `stringify` writes them back for links. Both are total: a bad address never throws.
 */
export function routeParams<TEntries extends ParamEntries>(entries: TEntries) {
  const schema = v.object(entries);
  return {
    parse: (raw: Record<string, string>): ParamsOf<TEntries> =>
      v.parse(schema, raw),
    stringify: stringifyParams<TEntries>,
  };
}
