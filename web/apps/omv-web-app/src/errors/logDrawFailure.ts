// SPDX-License-Identifier: GPL-3.0-or-later
// A page or a region that failed while drawing writes one console line: what failed, and the
// failure's name and message. Without it a failure that is not an Error (a plain object with a
// message) shows in Firefox only as "uncaught exception: Object { message }" (issue #186). Never the
// stack (UI-9): only the name and the message, each cut to one short line.

const MAX = 300;

/** The failure's name and message as one line; an unknown shape says so. */
export function describeFailure(error: unknown): string {
  if (error instanceof Error) {
    return clip(`${error.name}: ${error.message}`);
  }
  if (typeof error === "object" && error !== null) {
    const name =
      "name" in error && typeof error.name === "string" ? error.name : "Object";
    const message =
      "message" in error && typeof error.message === "string"
        ? error.message
        : "(no message)";
    return clip(`${name}: ${message}`);
  }
  return clip(`${typeof error}: ${String(error)}`);
}

export function logDrawFailure(what: string, error: unknown): void {
  console.error(`Atrium UI could not draw ${what}. ${describeFailure(error)}`);
}

function clip(line: string): string {
  const one = line.replace(/\s+/g, " ").trim();
  return one.length > MAX ? `${one.slice(0, MAX)}…` : one;
}
