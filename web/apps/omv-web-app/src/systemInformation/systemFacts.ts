// SPDX-License-Identifier: GPL-3.0-or-later
// Diagnostics > System information: the parts of System.getInformation's reply that need a rule, and
// the facts as plain text for a forum post. Pure, so each rule is tested without React.
import type { SystemInformation } from "@atrium-ui/react-api-omv/generated";

/** One fact as the page shows it in words: its label, and its value or null when not reported. */
export interface FactText {
  label: string;
  value: string | null;
}

/** The three load averages with two decimals, as `uptime` prints them; null when one is missing. */
export function loadFigures(
  load: SystemInformation["loadAverage"],
): { one: string; five: string; fifteen: string } | null {
  const values = [load?.["1min"], load?.["5min"], load?.["15min"]];
  if (values.some((v) => typeof v !== "number" || !Number.isFinite(v))) {
    return null;
  }
  const [one, five, fifteen] = values.map((v) => (v ?? 0).toFixed(2));
  return { one: one ?? "", five: five ?? "", fifteen: fifteen ?? "" };
}

/** A count the server may leave out or send as null (cores on some ARM boards); null when unusable. */
export const positiveNumber = (
  value: number | null | undefined,
): number | null =>
  typeof value === "number" && Number.isFinite(value) && value > 0
    ? value
    : null;

/** A server string, or null when it is missing or blank. */
export const presentText = (value: string | null | undefined): string | null =>
  typeof value === "string" && value.trim() !== "" ? value : null;

/**
 * Whether the reply says anything about the processor: its model, its cores or its clock speed. Some
 * boards (the captured ARM one) report none of the three; the page then gives the processor one row.
 */
export const processorReported = (
  info: Pick<SystemInformation, "cpuModelName" | "cpuCores" | "cpuMhz">,
): boolean =>
  presentText(info.cpuModelName) !== null ||
  positiveNumber(info.cpuCores) !== null ||
  positiveNumber(info.cpuMhz) !== null;

// Plain text keeps to one line per fact: a line break or a no-break space in a value becomes a space,
// so a value cannot add a line of its own.
const oneLine = (text: string): string =>
  text.replace(/[\s\u00a0]+/g, " ").trim();

/**
 * The facts as plain text lines, "Label: value", one fact per line, for pasting into a forum post. A
 * fact with no value says `notReported`.
 */
export function factsAsText(
  facts: readonly FactText[],
  notReported: string,
): string {
  return facts
    .map((f) => `${oneLine(f.label)}: ${oneLine(f.value ?? notReported)}`)
    .join("\n");
}
