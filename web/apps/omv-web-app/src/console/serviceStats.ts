// SPDX-License-Identifier: GPL-3.0-or-later
// Diagnostics > Services as reports (slice 17): SSH's output (`who -u` with no header, then `lsof`)
// and NFS's (`exportfs -v`, one folder a line) read into tables, so they draw as Samba's does. The
// column names `who` and `exportfs` do not print come from the caller, translated. Pure; every cell
// stays text (UI-2).
import {
  parseTextReport,
  type ReportRow,
  type ReportSection,
  type TextReport,
} from "./textReport.ts";

/** The names of `who -u`'s columns. */
export interface WhoColumns {
  user: string;
  terminal: string;
  signedIn: string;
  idle: string;
  process: string;
  from: string;
}

/** `who -u`: name, line, time (ISO date and minutes), idle, process, and "(address)" when remote. */
const WHO =
  /^(\S+)\s+(\S+)\s+(\d{4}-\d{2}-\d{2}\s+\d{1,2}:\d{2})\s+(\S+)\s+(\d+)(?:\s+\((.*)\))?$/u;
/** A part's title: "Currently logged in users:". */
const TITLE = /^(\S.*):$/u;

function partsOf(text: string): { title: string | null; lines: string[] }[] {
  const parts: { title: string | null; lines: string[] }[] = [];
  for (const line of text.split(/\r?\n/u)) {
    const title = TITLE.exec(line);
    if (title !== null) {
      parts.push({ title: title[1] ?? "", lines: [] });
    } else if (line.trim() !== "") {
      const part = parts.at(-1);
      if (part === undefined) {
        parts.push({ title: null, lines: [line] });
      } else {
        part.lines.push(line);
      }
    }
  }
  return parts;
}

/** A part's rows from the general reader: its tables and values, or its lines as text. */
function rowsOf(lines: readonly string[]): {
  rows: ReportRow[];
  tables: number;
} {
  const report = parseTextReport(lines.join("\n"));
  if (report === null) {
    return {
      rows: lines.map((text) => ({
        kind: "text",
        depth: 0,
        text: text.trim(),
      })),
      tables: 0,
    };
  }
  const rows = report.sections.flatMap((s) => s.rows);
  return { rows, tables: rows.filter((r) => r.kind === "table").length };
}

/**
 * OMV's SSH output as a report: "Currently logged in users" as a table of `who -u`'s lines, and
 * "Connections" as `lsof`'s table. Null when neither part holds a table ("No users connected").
 */
export function sshStatsReport(
  text: string,
  columns: WhoColumns,
): TextReport | null {
  const sections: ReportSection[] = [];
  let tables = 0;
  for (const part of partsOf(text)) {
    const who = part.lines.map((l) => WHO.exec(l.trim()));
    if (part.lines.length > 0 && who.every((m) => m !== null)) {
      sections.push({
        title: part.title,
        value: null,
        rows: [
          {
            kind: "table",
            depth: 0,
            table: {
              title: null,
              columns: [
                { name: columns.user, numeric: false },
                { name: columns.terminal, numeric: false },
                { name: columns.signedIn, numeric: false },
                { name: columns.idle, numeric: false },
                { name: columns.process, numeric: true },
                { name: columns.from, numeric: false },
              ],
              rows: who.map((m) => ({
                level: 0,
                cells: [
                  m?.[1] ?? "",
                  m?.[2] ?? "",
                  (m?.[3] ?? "").replace(/\s+/gu, " "),
                  m?.[4] ?? "",
                  m?.[5] ?? "",
                  m?.[6] ?? "",
                ],
              })),
            },
          },
        ],
      });
      tables += 1;
      continue;
    }
    const read = rowsOf(part.lines);
    tables += read.tables;
    sections.push({ title: part.title, value: null, rows: read.rows });
  }
  return tables === 0 ? null : { sections };
}

/** The names of the NFS table's columns. */
export interface ExportColumns {
  folder: string;
  client: string;
  options: string;
}

/** One client of an export: "192.0.2.0/24(sync,wdelay,…)". */
const CLIENT = /(\S+?)\(([^)]*)\)/gu;

/**
 * `exportfs -v` as a table: each folder, each client it is shared with, and the options, written with
 * a space after each comma so they wrap. A folder whose name is too long has its clients on the next,
 * indented line. Null when a line does not read so.
 */
export function nfsStatsReport(
  text: string,
  columns: ExportColumns,
): TextReport | null {
  const rows: { level: number; cells: string[] }[] = [];
  let folder: string | null = null;
  for (const raw of text.split(/\r?\n/u)) {
    if (raw.trim() === "") {
      continue;
    }
    const indented = /^\s/u.test(raw);
    const line = raw.trim();
    let rest = line;
    if (!indented) {
      const [path = "", ...more] = line.split(/\s+/u);
      if (!path.startsWith("/")) {
        return null;
      }
      folder = path;
      rest = more.join(" ");
    }
    if (folder === null) {
      return null;
    }
    for (const m of rest.matchAll(CLIENT)) {
      rows.push({
        level: 0,
        cells: [folder, m[1] ?? "", (m[2] ?? "").split(",").join(", ")],
      });
    }
  }
  if (rows.length === 0) {
    return null;
  }
  return {
    sections: [
      {
        title: null,
        value: null,
        rows: [
          {
            kind: "table",
            depth: 0,
            table: {
              title: null,
              columns: [
                { name: columns.folder, numeric: false },
                { name: columns.client, numeric: false },
                { name: columns.options, numeric: false, wraps: true },
              ],
              rows,
            },
          },
        ],
      },
    ],
  };
}
