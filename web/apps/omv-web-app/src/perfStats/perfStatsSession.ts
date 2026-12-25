// SPDX-License-Identifier: GPL-3.0-or-later
// What the Performance statistics page keeps in memory for the session (slice 24): the period the
// reader chose, which holds on every tab; the graph chosen on the tabs with one graph per item; the
// task registry's id of the last "Redraw graphs"; and when the last redraw ended, so the pictures are
// read again after it. Never in the address (UI-4) or in browser storage (UI-13); the task handle
// never leaves the task helper (UI-5). Emptied when the session ends (app.ts).
import type { GraphPeriod } from "@atrium-ui/react-api-omv/plugins";
import { createMemoryStore } from "../shell/memoryStore.ts";

export interface PerfStatsSessionState {
  period: GraphPeriod;
  /** The graph chosen on the Network and File systems tabs, by tab. */
  chosen: Readonly<Partial<Record<"network-interfaces" | "df", string>>>;
  /** The task registry's id of the last redraw, or null. */
  redrawTask: number | null;
  /** When the last redraw ended well, in whole seconds since 1970, or null. */
  redrawnAt: number | null;
}

export const perfStatsSession = createMemoryStore<PerfStatsSessionState>({
  period: "day",
  chosen: {},
  redrawTask: null,
  redrawnAt: null,
});
