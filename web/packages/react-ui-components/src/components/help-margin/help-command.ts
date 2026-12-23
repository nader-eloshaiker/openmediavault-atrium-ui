// SPDX-License-Identifier: GPL-3.0-or-later
// "Show help on this page" in the command palette (help margin pilot, proposal 4.4): offered while
// the page in view has notes under their owners. Its words say what selecting it does.
import type { CommandItem } from "../command-palette/command-palette";

interface HelpCommandOptions {
  shown: boolean;
  setShown: (shown: boolean) => void;
  /** The palette heading it is listed under. */
  group: string;
  /** "Show help on this page". */
  showLabel: string;
  /** "Hide help on this page". */
  hideLabel: string;
  keywords?: readonly string[];
}

/** The palette's entry for "Show help"; its words say what selecting it does. Its id is `page.help`. */
function helpCommand({
  shown,
  setShown,
  group,
  showLabel,
  hideLabel,
  keywords,
}: HelpCommandOptions): CommandItem {
  return {
    id: "page.help",
    label: shown ? hideLabel : showLabel,
    group,
    keywords,
    onSelect: () => {
      setShown(!shown);
    },
  };
}

export { helpCommand };
export type { HelpCommandOptions };
