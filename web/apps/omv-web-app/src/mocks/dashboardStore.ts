// SPDX-License-Identifier: GPL-3.0-or-later
// What the mock user's store holds for the dashboard at the start (journal 2026-12-23, slice 12):
// on the default scenario, the classic interface's own choice of dashboard widgets
// (`dashboard_widgets`, a JSON list of widget ids), with two of openmediavault's own widgets and
// four of the mock plugins' items: QNAP's fans and temperatures, Compose's containers, the UPS
// battery and the UPS load (a live chart). Atrium UI shows those four from the start, and its notice names the plugins' other
// items as new. Development and test code only (UI-11).
import { CLASSIC_BOARD_KEY } from "../dashboard/boardModel.ts";

const CLASSIC_CHOICE = [
  // openmediavault's own widgets (system information, file systems): no plugin's item.
  "bb8fa1b6-df13-11ea-9ef7-933dec0aeaf3",
  "1dc0ac9a-df14-11ea-8342-6fcac5f2e571",
  // QNAP: fans and temperatures (grid).
  "b8d2e95b-2403-47d2-b795-3887b3f4ad96",
  // Compose: containers (datatable).
  "33ebe908-8878-11ec-991b-f356096873ad",
  // UPS: battery (gauge).
  "16b7007d-1585-4920-8893-073af0e3356c",
  // UPS: load (livechart, openmediavault 8.10).
  "17a7990c-6776-476f-8e0f-450dbd0dbb05",
];

/** The scenario's dashboard keys in the store. */
export function storedDashboard(name: string): Record<string, string> {
  return name === "admin"
    ? { [CLASSIC_BOARD_KEY]: JSON.stringify(CLASSIC_CHOICE) }
    : {};
}
