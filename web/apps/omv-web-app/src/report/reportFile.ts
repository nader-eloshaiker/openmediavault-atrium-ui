// SPDX-License-Identifier: GPL-3.0-or-later
// Diagnostics > Report: the name of the file "Save as file" writes. The text is made in the browser
// from the report already on the page; nothing is fetched for it (no download endpoint).

/** The host name as a safe part of a file name: lower case, letters, digits, dots and hyphens only. */
function hostPart(hostname: string | undefined): string {
  return (hostname ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9.-]+/g, "-")
    .replace(/^[.-]+|[.-]+$/g, "");
}

const twoDigits = (n: number) => String(n).padStart(2, "0");

/** The local calendar date as yyyy-mm-dd. */
export function isoDay(date: Date): string {
  return `${String(date.getFullYear())}-${twoDigits(date.getMonth() + 1)}-${twoDigits(date.getDate())}`;
}

/**
 * omv-report-<host>-<yyyy-mm-dd>.txt, the date the report was made on, in local time. Without a
 * usable host name: omv-report-<yyyy-mm-dd>.txt.
 */
export function reportFileName(
  hostname: string | undefined,
  madeAt: Date,
): string {
  const host = hostPart(hostname);
  return host === ""
    ? `omv-report-${isoDay(madeAt)}.txt`
    : `omv-report-${host}-${isoDay(madeAt)}.txt`;
}

/** The report's lines as the server joined them ("\n"); a final empty line is dropped. */
export function reportLines(text: string): string[] {
  const lines = text.split("\n");
  if (lines.length > 1 && lines[lines.length - 1] === "") {
    lines.pop();
  }
  return lines;
}
