// SPDX-License-Identifier: GPL-3.0-or-later
// One place on a plugin's page to show a text that one of its actions gave to copy (OMV's
// successCopyToClipboard): the page provides it, the actions call it.
import { createContext, use } from "react";

/** A text an action gave to copy, with the page it came from. */
export interface CopyText {
  page: string;
  text: string;
}

export const ShowCopyTextContext = createContext<(text: CopyText) => void>(
  () => undefined,
);

export const useShowCopyText = () => use(ShowCopyTextContext);
