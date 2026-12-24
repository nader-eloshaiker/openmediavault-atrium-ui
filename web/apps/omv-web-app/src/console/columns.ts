// SPDX-License-Identifier: GPL-3.0-or-later
// A column table in a command's text (slice 17): a header line of column names, an optional rule of
// dashes under it, and rows whose cells stand under the names, such as smartctl's attribute table,
// mdadm's device list, `zfs list`, `smbstatus` and `lsof`. The columns come from where the text is
// blank in every line, not from single spaces, because cells hold spaces ("Sat Nov 21 10:15:02 AM
// 2026 UTC", "active sync"). Pure, and every cell stays text (UI-2).

/** One column: its name as printed, and whether its cells are figures (drawn right-aligned). */
export interface ReportColumn {
  name: string;
  numeric: boolean;
  /** Its cells are lists that wrap at their commas (NFS's options); others keep to one line. */
  wraps?: true;
}

/** A row's cells, one per column, and how deep its first cell is indented (a pool's tree). */
export interface ReportTableRow {
  level: number;
  cells: string[];
}

export interface ReportTable {
  /** The line over the table that names it ("Supported Power States", "config"); else null. */
  title: string | null;
  columns: ReportColumn[];
  rows: ReportTableRow[];
  /** Lines right under the rows, further in than the first column: smartctl's key to its FLAGS. */
  notes?: string[];
}

interface Token {
  start: number;
  end: number;
  text: string;
}

interface Segment {
  start: number;
  end: number;
  names: Token[];
}

const LETTER = /\p{L}/u;
const DIGIT = /\d/u;
/** A rule under a header: dashes, equals signs, plus signs and bars ("+++-====-===="). */
const TABLE_RULE = /^[\s=+|-]*$/u;
const RULE_MARKS = /[-=]/gu;
/** A figure: a count, a size, a percentage, a ratio or a power ("6,066", "5.00G", "1.00x", "0.00W"). */
const FIGURE =
  /^[-+]?\d[\d,]*(?:\.\d+)?\s?(?:%|[KMGTPE]i?B?|[kKMGT]?B|W|x|s|ms|h)?$/u;
/** A header made only of capital names ("NAME  PROPERTY  VALUE  SOURCE"): a new table in the rows. */
const CAPS_NAME = /^[A-Z][A-Z0-9_#%/()-]*$/u;

/** At most this many columns: wider is not a table but a line of words. */
const MAX_COLUMNS = 16;

export function tokensOf(line: string): Token[] {
  const tokens: Token[] = [];
  for (const m of line.matchAll(/\S+/gu)) {
    tokens.push({ start: m.index, end: m.index + m[0].length, text: m[0] });
  }
  return tokens;
}

const isRule = (line: string): boolean =>
  line.trim() !== "" &&
  TABLE_RULE.test(line) &&
  (line.match(RULE_MARKS)?.length ?? 0) >= 3;

/**
 * A line that can name a table's columns: three to sixteen names in three groups or more, each with a letter or only marks
 * ("ID#", "||/"), none ending in a colon (that is a label: "Model Number:"), none a figure.
 */
export function isHeaderLine(line: string): boolean {
  const tokens = tokensOf(line);
  return (
    // Three names or groups of names apart by two spaces or more: "monitoring status   Monitored"
    // over "load average   [0.08]" is a list of labels and values, not a table.
    line.trim().split(/\s{2,}/u).length >= 3 &&
    tokens.length >= 3 &&
    tokens.length <= MAX_COLUMNS &&
    tokens.every(
      (t) =>
        !t.text.endsWith(":") &&
        (LETTER.test(t.text) || !DIGIT.test(t.text)) &&
        !FIGURE.test(t.text),
    )
  );
}

/** A label and a value with a colon ("Machine: nas"): a pair, never a table's row. */
const COLON_PAIR = /^[^:]{1,64}:(?:\s|$)/u;

/**
 * A line that can be a row under `header`: it starts before the second name and is not a label and
 * a value. The first row also needs a figure or a dash, so a line of words under a line of words is
 * not taken for a table; later rows need not ("spares" in a pool's tree, "sdd  AVAIL" under it).
 */
function isRowLine(line: string, header: Token[], first: boolean): boolean {
  const tokens = tokensOf(line);
  const second = header[1];
  const lead = tokens[0];
  return (
    lead !== undefined &&
    second !== undefined &&
    lead.start < second.start &&
    !COLON_PAIR.test(line.trim()) &&
    (!first || tokens.some((t) => DIGIT.test(t.text) || t.text === "-"))
  );
}

/** A line of capital names that differs from the header: the next table starts here. */
const isCapsHeader = (line: string, header: string): boolean => {
  const tokens = tokensOf(line);
  return (
    line.trim() !== header.trim() &&
    tokens.length >= 3 &&
    tokens.every((t) => CAPS_NAME.test(t.text))
  );
};

const isFigure = (cell: string): boolean => FIGURE.test(cell);

/**
 * The table that starts at `lines[start]`, and the index after its last row; null when the line does
 * not start one. `lines` have their tabs expanded and their ends trimmed.
 */
export function readTable(
  lines: readonly string[],
  start: number,
): { table: ReportTable; end: number } | null {
  const headerLine = lines[start];
  if (headerLine === undefined || !isHeaderLine(headerLine)) {
    return null;
  }
  const header = tokensOf(headerLine);
  let at = start + 1;
  if (lines[at] !== undefined && isRule(lines[at] ?? "")) {
    at += 1;
  }
  const rows: string[] = [];
  while (at < lines.length) {
    const line = lines[at] ?? "";
    if (
      line.trim() === "" ||
      isRule(line) ||
      !isRowLine(line, header, rows.length === 0) ||
      isCapsHeader(line, headerLine)
    ) {
      break;
    }
    rows.push(line);
    at += 1;
  }
  if (rows.length === 0) {
    return null;
  }
  const columns = segmentsOf(headerLine, header, rows);
  if (columns.length < 2) {
    return null;
  }
  const cells = rows.map((row) =>
    columns.map((c) => row.slice(c.start, c.end).trim()),
  );
  const numeric = columns.map((_, i) => {
    const filled = cells.map((r) => r[i] ?? "").filter((c) => c !== "");
    return (
      filled.some(isFigure) && filled.every((c) => isFigure(c) || c === "-")
    );
  });
  // A first column of names indented by depth (a pool's tree: the pool, its mirror, its disks).
  const lead = rows.map((row) => {
    const region = row.slice(columns[0]?.start ?? 0, columns[0]?.end ?? 0);
    return region.length - region.trimStart().length;
  });
  const least = Math.min(...lead);
  const tree = !numeric[0] && lead.some((l) => l !== least);
  // The key under the rows: lines that start under a later column, up to a blank line.
  const notes: string[] = [];
  const keyFrom = header[1]?.start ?? 0;
  while (at < lines.length) {
    const line = lines[at] ?? "";
    const lead = line.length - line.trimStart().length;
    if (line.trim() === "" || lead < keyFrom) {
      break;
    }
    notes.push(line);
    at += 1;
  }
  const least2 = Math.min(...notes.map((l) => l.length - l.trimStart().length));
  return {
    table: {
      title: null,
      columns: columns.map((c, i) => ({
        name: c.names.map((n) => n.text).join(" "),
        numeric: numeric[i] ?? false,
      })),
      rows: cells.map((row, i) => ({
        level: tree ? Math.floor(((lead[i] ?? least) - least) / 2) : 0,
        cells: row,
      })),
      ...(notes.length === 0
        ? {}
        : { notes: notes.map((l) => l.slice(least2)) }),
    },
    end: at,
  };
}

/** The columns: runs of text between the places that are blank in every line, joined by their names. */
function segmentsOf(
  headerLine: string,
  header: Token[],
  rows: readonly string[],
): Segment[] {
  const all = [headerLine, ...rows];
  const width = Math.max(...all.map((l) => l.length));
  const runs: { start: number; end: number }[] = [];
  let open = -1;
  for (let p = 0; p <= width; p++) {
    const blank = p === width || all.every((l) => (l[p] ?? " ") === " ");
    if (!blank && open < 0) {
      open = p;
    } else if (blank && open >= 0) {
      runs.push({ start: open, end: p });
      open = -1;
    }
  }
  let segments: Segment[] = runs.map((r) => ({
    ...r,
    names: header.filter((t) => t.start < r.end && t.end > r.start),
  }));
  const hasData = (s: Segment) =>
    rows.some((row) => row.slice(s.start, s.end).trim() !== "");

  // A run with no name one space after the last is more of that cell ("10:15:02 AM 2026 UTC"); a
  // name with nothing under it one space after another is the rest of that name ("Protocol
  // Version").
  const merged: Segment[] = [];
  for (const s of segments) {
    const prev = merged.at(-1);
    const gap = prev === undefined ? Infinity : s.start - prev.end;
    if (
      prev !== undefined &&
      gap <= 1 &&
      (s.names.length === 0 || !hasData(s))
    ) {
      prev.end = s.end;
      prev.names.push(...s.names);
    } else {
      merged.push({ ...s, names: [...s.names] });
    }
  }
  segments = merged;

  // A run with names over a wider cell ("SharePath   Name   Time" over one long path) gives its
  // later names to the runs with no name that follow it.
  for (let i = 0; i < segments.length; i++) {
    const s = segments[i];
    if (s === undefined || s.names.length < 2) {
      continue;
    }
    let j = i + 1;
    while (s.names.length > 1 && segments[j]?.names.length === 0) {
      const next = segments[j];
      const name = s.names.splice(1, 1)[0];
      if (next !== undefined && name !== undefined) {
        next.names.push(name);
      }
      j += 1;
    }
  }
  // A run with no name before the first named one belongs to it.
  while (segments.length > 1 && segments[0]?.names.length === 0) {
    const [first, second] = segments;
    if (first === undefined || second === undefined) {
      break;
    }
    second.start = first.start;
    segments.shift();
  }
  return segments;
}

/**
 * A table's header with no rows under it (iptables' "target  prot opt source  destination" over an
 * empty chain): words only, four or more, in three groups. It is a line of text, not a label and a
 * value.
 */
export function isEmptyHeader(line: string): boolean {
  const tokens = tokensOf(line);
  return (
    isHeaderLine(line) &&
    tokens.length >= 4 &&
    tokens.every((t) => /^\p{L}[\p{L}_-]*$/u.test(t.text))
  );
}
