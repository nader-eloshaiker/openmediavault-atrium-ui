// SPDX-License-Identifier: GPL-3.0-or-later
// openmediavault's own graph images, shown as <img>, read with GET from /download.php for
// Rrd.getGraph only, as the classic interface shows them (UI-10): a plugin's graph page (second
// exception, owner 2026-12-21), the same pictures as a plugin's dashboard items (owner, 2026-12-23),
// and the core Performance statistics page (third exception, owner 2026-12-25). This is the one place
// that builds that address. The graph's name comes from the checked plugin index, or from the
// Performance statistics page's fixed list and the names it makes from OMV's own list reads, and is
// checked again here; the period is one of the fixed list; the time only makes the browser read the
// picture again. Nothing else enters the address: no service, method or parameter from data, and no
// other host (UI-3, UI-7).
import { DOWNLOAD_ENDPOINT } from "./rpcClient.ts";

/** The periods openmediavault draws each graph for, in the classic interface's order. */
export const GRAPH_PERIODS = ["hour", "day", "week", "month", "year"] as const;

export type GraphPeriod = (typeof GRAPH_PERIODS)[number];

/** A graph's name, as the plugin pages tool checks it: letters, digits, `-` and `_` only (UI-10). */
const GRAPH_NAME = /^[A-Za-z0-9_-]{1,64}$/;

const isPeriod = (value: unknown): value is GraphPeriod =>
  typeof value === "string" &&
  (GRAPH_PERIODS as readonly string[]).includes(value);

/**
 * The address of one graph picture for one period, or null when the name or the period is not one
 * this interface sends. `time` is a whole number of seconds; a new one reads the picture again
 * (openmediavault sends it with `Cache-Control: no-store`, and the classic interface does the same).
 */
export function graphImageAddress(
  name: string,
  period: GraphPeriod,
  time: number,
): string | null {
  if (
    typeof name !== "string" ||
    !GRAPH_NAME.test(name) ||
    !isPeriod(period) ||
    !Number.isSafeInteger(time) ||
    time < 0
  ) {
    return null;
  }
  const params = encodeURIComponent(JSON.stringify({ kind: name, period }));
  return `${DOWNLOAD_ENDPOINT}?service=Rrd&method=getGraph&params=${params}&time=${time}`;
}
