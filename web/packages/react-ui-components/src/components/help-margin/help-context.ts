// SPDX-License-Identifier: GPL-3.0-or-later
// The contexts of the help margin pilot. Kept apart from the components, so `Field`, `Page` and the
// margin read the same ones without importing each other.
import * as React from "react";
import type { HelpGroupValue, HelpStore } from "./help-store";

/** Where the notes of a page stand: in the margin beside its content, or under their owners. */
export type HelpHome = "margin" | "inline";

export interface HelpContextValue {
  store: HelpStore;
  home: HelpHome;
  /** "Show help" is pressed: inline notes are shown. In the margin every note is shown anyway. */
  shown: boolean;
  setShown: (shown: boolean) => void;
  /** The page has at least one note. */
  hasNotes: boolean;
  /** The margin's name for assistive technology: "Help for Date and time". */
  label: string;
}

export const HelpContext = React.createContext<HelpContextValue | null>(null);

export const HelpGroupContext = React.createContext<HelpGroupValue | null>(
  null,
);

/** The thing a note belongs to (a settings row, a field, a section's heading) learns its note's id. */
export interface HelpOwnerValue {
  setNoteId: (id: string | null) => void;
  /** The owner is a Base UI field: its note is the field's description. */
  field: boolean;
}

export const HelpOwnerContext = React.createContext<HelpOwnerValue | null>(
  null,
);

/** The reader's "Show help" choice for the whole app, and whether the page in view offers it. */
export interface HelpPreferenceValue {
  shown: boolean;
  setShown: (shown: boolean) => void;
  /** A page with notes in their inline home is on screen: the palette offers "Show help". */
  available: boolean;
  setAvailable: (owner: string, available: boolean) => void;
}

export const HelpPreferenceContext =
  React.createContext<HelpPreferenceValue | null>(null);

/**
 * Where the notes of the enclosing page stand: "margin" or "inline". `null` outside a page that uses
 * notes; there an explanation still waits behind the (i).
 */
export function useHelpHome(): HelpHome | null {
  return React.use(HelpContext)?.home ?? null;
}

/** The help system of the enclosing page, or `null` where the page still uses the (i). */
export function useHelp(): HelpContextValue | null {
  return React.use(HelpContext);
}

/** The app-wide "Show help" choice, from `HelpPreferenceProvider`; `null` without one. */
export function useHelpPreference(): HelpPreferenceValue | null {
  return React.use(HelpPreferenceContext);
}
