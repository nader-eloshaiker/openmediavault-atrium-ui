// SPDX-License-Identifier: GPL-3.0-or-later
// "Show as text" on a command's report (slice 17): whether the reader chose the text as it came over
// the report, for each kind of report. Held in memory for this visit only (not persisted), so it
// holds while the reader moves from one disk's report to the next; a fixed view name is the only key,
// never anything the server sent (UI-13).
import { create } from "zustand";

/** The views that draw a command's text as a report. */
export type ConsoleView =
  | "smart"
  | "md"
  | "zfsPool"
  | "zfsFilesystem"
  | "filesystem"
  | "diagnosticReport"
  | "certificate"
  | "serviceStats";

interface ConsoleViewState {
  asText: Partial<Record<ConsoleView, boolean>>;
  setAsText: (view: ConsoleView, asText: boolean) => void;
}

export const useConsoleViewStore = create<ConsoleViewState>()((set) => ({
  asText: {},
  setAsText: (view, asText) =>
    set((state) => ({ asText: { ...state.asText, [view]: asText } })),
}));
