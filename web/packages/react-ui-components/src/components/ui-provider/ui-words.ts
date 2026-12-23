// SPDX-License-Identifier: GPL-3.0-or-later
// The few words the library says by itself, where no caller passes a label: the help margin's
// heading and the "Show help" toggle. The app gives them from its catalogue through `UiProvider`.
import { createContext, use } from "react";

export interface UiWords {
  /** The heading of the help margin: "Help". */
  helpHeading: string;
  /** The toggle that shows the notes under their owners: "Show help". */
  helpShow: string;
}

const ENGLISH: UiWords = {
  helpHeading: "Help",
  helpShow: "Show help",
};

export const UiWordsContext = createContext<UiWords>(ENGLISH);

export function uiWordsWith(words: Partial<UiWords> | undefined): UiWords {
  return words ? { ...ENGLISH, ...words } : ENGLISH;
}

/** The library's own words, from the enclosing `UiProvider`. */
export function useUiWords(): UiWords {
  return use(UiWordsContext);
}
