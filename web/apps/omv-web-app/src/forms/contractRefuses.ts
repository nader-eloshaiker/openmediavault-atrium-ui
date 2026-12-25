// SPDX-License-Identifier: GPL-3.0-or-later
// What the contract would refuse (docs/04 "Rules for authors"): a request checked with the request
// schema generated from the contract (react-api-omv/forms), through its Standard Schema interface, so
// a form allows exactly what the backend accepts. The page's own rule functions give the words; this
// is the floor under them, for whatever they do not cover.
import type { StandardSchemaV1 } from "@tanstack/react-form";

/** The top-level fields of `request` the schema refuses. An unexpected asynchronous schema refuses all. */
export function contractRefuses(
  schema: StandardSchemaV1,
  request: unknown,
): ReadonlySet<string> {
  const result = schema["~standard"].validate(request);
  if (result instanceof Promise) {
    // The generated schemas are synchronous; one that is not cannot vouch for anything here.
    return new Set(["*"]);
  }
  const fields = new Set<string>();
  for (const issue of result.issues ?? []) {
    const first = issue.path?.[0];
    const key = typeof first === "object" ? first.key : first;
    fields.add(key === undefined ? "*" : String(key));
  }
  return fields;
}

/** Whether one value passes a field's schema (an entry of a request schema). */
export function contractAccepts(
  schema: StandardSchemaV1,
  value: unknown,
): boolean {
  const result = schema["~standard"].validate(value);
  return !(result instanceof Promise) && result.issues === undefined;
}
