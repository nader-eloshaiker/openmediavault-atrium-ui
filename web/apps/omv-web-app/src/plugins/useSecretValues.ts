// SPDX-License-Identifier: GPL-3.0-or-later
// A plugin form's secret fields (formModel's secretFields: `passwordInput`, or `secret` in the plugin
// index), held apart from the form's draft as useSecretField holds one (docs/design/forms.md 3, UI-6):
// they never enter the form library's state. A plugin form has as many as its index gives, so they are
// one record by field name. Nothing is pre-filled; `clear` empties them all and gives their inputs a
// new key, so each starts empty. The form clears them on Discard and once a save has sent them.
import { useState } from "react";

export interface SecretValues {
  /** What is typed in each secret field the reader has typed in, by field name. */
  values: Readonly<Record<string, unknown>>;
  /** The secret inputs' key: a new one each time they are cleared. */
  key: number;
  set: (name: string, value: unknown) => void;
  clear: () => void;
}

export function useSecretValues(): SecretValues {
  const [values, setValues] = useState<Readonly<Record<string, unknown>>>({});
  const [key, setKey] = useState(0);
  return {
    values,
    key,
    set: (name, value) => setValues((now) => ({ ...now, [name]: value })),
    clear: () => {
      setValues({});
      setKey((k) => k + 1);
    },
  };
}

/** The values without the secret fields: the part of a plugin form's values its draft holds. */
export function withoutSecrets(
  values: Readonly<Record<string, unknown>>,
  secrets: readonly string[],
): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(values).filter(([name]) => !secrets.includes(name)),
  );
}

/** The secret fields of `next` whose value differs from `before`: the ones an edit typed in. */
export function secretEdits(
  before: Readonly<Record<string, unknown>>,
  next: Readonly<Record<string, unknown>>,
  secrets: readonly string[],
): [string, unknown][] {
  return secrets
    .filter((name) => !Object.is(before[name], next[name]))
    .map((name) => [name, next[name]]);
}
