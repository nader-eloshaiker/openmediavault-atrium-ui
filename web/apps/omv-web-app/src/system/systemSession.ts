// SPDX-License-Identifier: GPL-3.0-or-later
// What the System pages keep in memory for the session (docs/design/redesign-system.md 1): what this
// session saved since the last apply, for the pending mark beside each page's status while the module
// that save marked is pending. In memory only (UI-13); emptied when the session ends (app.ts).
import { savedMarks } from "../pending/savedMarks.ts";
import { createMemoryStore } from "../shell/memoryStore.ts";

/** The modules a time save marks pending that say the change is not in use yet (read from source). */
export const TIME_MODULES = ["timezone", "chrony"] as const;

export interface SystemSessionState {
  /** This session saved the time settings, and no apply or undo has run since. */
  timeSaved: boolean;
}

export const systemSession = createMemoryStore<SystemSessionState>({
  timeSaved: false,
});

const timeMarks = savedMarks.track(TIME_MODULES, () =>
  systemSession.set((s) => (s.timeSaved ? { timeSaved: false } : {})),
);

/** The time settings were saved. */
export const recordTimeSaved = (): void => {
  timeMarks.saved();
  systemSession.set((s) => (s.timeSaved ? {} : { timeSaved: true }));
};

/** The pending mark beside the Date and time status. */
export const timePending = (
  state: SystemSessionState,
  pending: readonly string[],
): boolean => state.timeSaved && TIME_MODULES.some((m) => pending.includes(m));
