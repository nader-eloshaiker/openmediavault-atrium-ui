// SPDX-License-Identifier: GPL-3.0-or-later
// A secret field of a form (x-omv-secret: a password, UI-6), held apart from the form's draft so it
// never enters the form library's state, its devtools events or any copy of the draft. It is never
// pre-filled from a response: it starts empty, and `clear` empties it and remounts the input (the
// field is uncontrolled, so the typed text leaves the DOM too). The page clears it when a write takes
// it, on Discard, and when the question it answers changes.
import { useState } from "react";

export interface SecretField {
  /** What is typed now; "" when nothing is. */
  value: string;
  /** The input's key: a new one each time the secret is cleared, so the input starts empty. */
  key: number;
  onChange: (value: string) => void;
  /** Takes the typed text out, and hands it over once (to the write that sends it). */
  take: () => string;
  clear: () => void;
}

export function useSecretField(): SecretField {
  const [value, setValue] = useState("");
  const [key, setKey] = useState(0);
  const clear = () => {
    setValue("");
    setKey((k) => k + 1);
  };
  return {
    value,
    key,
    onChange: setValue,
    take: () => {
      const typed = value;
      clear();
      return typed;
    },
    clear,
  };
}
