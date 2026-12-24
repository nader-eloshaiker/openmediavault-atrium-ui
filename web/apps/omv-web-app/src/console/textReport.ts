// SPDX-License-Identifier: GPL-3.0-or-later
// A command's text as a report (slice 16, widened in slice 17): what a call prints as aligned text,
// such as OpenZFS's arc_summary, smartctl's report, mdadm's details, zpool status or OMV's diagnostic
// report, read into sections of label and value rows, column tables and, where a part reads as
// neither, the lines as they came. The page then draws headings, aligned figures, tables and
// percentages as small meters. Text that does not read as a report gives null, and the page shows
// it as it is. Every part stays text (UI-2): nothing here is markup. Pure.
import { stripControl } from "@atrium-ui/react-ui-components";
import { isEmptyHeader, readTable, type ReportTable } from "./columns.ts";

export type { ReportColumn, ReportTable, ReportTableRow } from "./columns.ts";

/** A row's value: its percentage, when one of its figures is one, and its other figures in order. */
export interface ReportValue {
  /** "48.2 %" as printed, and its number for the meter (0 to 100). */
  percent: { text: string; value: number } | null;
  /** The value's other figures, each as printed: ["7.5 GiB"], or ["nas (x86_64)", "2.3.1-1"]. */
  figures: string[];
}

export type ReportRow =
  /** A label and its value; `note` is where the value comes from (`zfs get`'s SOURCE: "local"). */
  | {
      kind: "pair";
      depth: number;
      label: string;
      value: ReportValue;
      note?: string;
    }
  /** A label with no value of its own, over the rows under it ("Labels:"). */
  | { kind: "label"; depth: number; label: string }
  /** A line that is not a label and a value. */
  | { kind: "text"; depth: number; text: string }
  /** A column table (columns.ts). */
  | { kind: "table"; depth: number; table: ReportTable }
  /** Lines that read as neither, kept as they came (a routing table in the diagnostic report). */
  | { kind: "block"; depth: number; lines: string[] };

export interface ReportSection {
  /** The section's heading; null for the lines before the first heading. */
  title: string | null;
  /** The heading's own value ("ARC size (current):  48.2 %  7.5 GiB"); else null. */
  value: ReportValue | null;
  rows: ReportRow[];
  /** A part of the section before it ("Interface information enp2s0" under "Network interfaces"). */
  sub?: true;
}

export interface TextReport {
  sections: ReportSection[];
}

/** Beyond these the text is shown as it is: a report is a page, not a log. */
const MAX_CHARS = 200_000;
const MAX_LINES = 5_000;
/** How deep the rows nest at most; deeper lines take the last step. */
export const MAX_DEPTH = 3;

const LINE_END = /\r\n|\n\r|\n|\r/u;
const RULE = /^[-=_*~]{3,}$/u;
const RULED_TITLE = /^[-=]{3,}\s+(\S.*?)\s+[-=]{3,}$/u;
/** smartctl's "=== START OF INFORMATION SECTION ===". */
const START_OF = /^START OF (.+?) SECTION$/u;
const HAS_LETTER = /\p{L}/u;
const TWO_SPACES = /\s{2,}/u;
const PERCENT = /^(<\s*)?(\d+(?:\.\d+)?)\s?%$/u;
const COLON = /^([^:]{1,64}?)\s*:(?:\s+(.*))?$/u;
const EQUALS = /^([A-Za-z_][\w.-]{0,63})\s+=\s+(\S.*)$/u;
const SPACED = /^(\S(?:.{0,62}?\S)?)\s{2,}(\S.*)$/u;
/** The diagnostic report's headings: a line of equals signs, "= Title", a line of equals signs. */
const DOC_RULE = /^={10,}$/u;
const DOC_TITLE = /^=\s+(\S.*)$/u;
/** The diagnostic report's parts within a section, between lines of dashes. */
const PART_RULE = /^-{10,}$/u;
const UNDERLINE = /^={3,}$/u;

interface Line {
  indent: number;
  content: string;
}
type Slot = Line | "rule" | null;

const expandTabs = (line: string): string => {
  let out = "";
  for (const ch of line) {
    out += ch === "\t" ? " ".repeat(8 - (out.length % 8)) : ch;
  }
  return out;
};

function lineOf(line: string): Line | null {
  const content = line.trimStart();
  return content === ""
    ? null
    : { indent: line.length - content.length, content };
}

/** A value as its figures: split where the text has two or more spaces, a percentage picked out. */
export function valueOf(text: string): ReportValue {
  let percent: ReportValue["percent"] = null;
  const figures: string[] = [];
  // "(   0)" is "(0)": smartctl pads the figure in its brackets.
  const parts = text.trim().replace(/\(\s+/gu, "(").split(TWO_SPACES);
  for (const part of datesKept(parts)) {
    if (part === "") {
      continue;
    }
    const m = PERCENT.exec(part);
    const n = m === null ? Number.NaN : Number(m[2]);
    if (percent === null && m !== null && n >= 0 && n <= 100) {
      percent = { text: part.replace(/^<\s*/u, "< "), value: n };
    } else {
      figures.push(part);
    }
  }
  return { percent, figures };
}

/** A month's name at the end of a part: a date printed with its day padded ("Jan  1 00:00:00"). */
const MONTH_END =
  /(?:^|\s)(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)$/u;

/** The parts of a value with a padded day joined back to its month: "Jan" and "1 00:00" are one. */
function datesKept(parts: readonly string[]): string[] {
  const kept: string[] = [];
  for (const part of parts) {
    const prev = kept.at(-1);
    if (
      prev !== undefined &&
      MONTH_END.test(prev) &&
      /^\d{1,2}\b/u.test(part)
    ) {
      kept[kept.length - 1] = `${prev} ${part}`;
    } else {
      kept.push(part);
    }
  }
  return kept;
}

const LOWER_WORD = /^\p{Ll}{2,}[,.;]?$/u;

/**
 * A value that is a sentence ("One or more devices has been taken offline by the administrator."),
 * drawn as words that wrap, not as a figure: four words or more, three of them plain lower-case ones,
 * ending in a full stop or 40 characters long.
 */
export function isProse(text: string): boolean {
  const trimmed = text.trim();
  const words = trimmed.split(/\s+/u);
  return (
    words.length >= 4 &&
    words.filter((w) => LOWER_WORD.test(w)).length >= 3 &&
    (trimmed.endsWith(".") || trimmed.length >= 40)
  );
}

interface Pair {
  label: string;
  value: string | null;
}

/** A pair and how it was written: `colon` is the colon's place in the line, `at` the value's. */
interface ReadPair extends Pair {
  colon: number | null;
  at: number | null;
}

function readPair(content: string): ReadPair | null {
  const colon = COLON.exec(content);
  if (colon !== null) {
    const label = colon[1]?.trim() ?? "";
    if (
      label !== "" &&
      HAS_LETTER.test(label) &&
      !TWO_SPACES.test(label) &&
      !label.startsWith("/") &&
      !label.startsWith("#")
    ) {
      const value = colon[2]?.trim() ?? "";
      const colonAt = content.indexOf(":", (colon[1] ?? "").length);
      return {
        label,
        value: value === "" ? null : value,
        colon: colonAt,
        at: value === "" ? null : content.indexOf(value, colonAt + 1),
      };
    }
  }
  const equals = EQUALS.exec(content);
  if (equals !== null) {
    const value = equals[2]?.trim() ?? "";
    return {
      label: equals[1] ?? "",
      value,
      colon: null,
      at: content.lastIndexOf(value),
    };
  }
  const spaced = SPACED.exec(content);
  if (spaced !== null) {
    const label = spaced[1] ?? "";
    // Not "1201 alex   [0m 42s]" (a line of a list), "up for 2 days,  3 hrs" (a sentence), nor
    // "UUID=…  /  ext4" or "/dev/sda1  /srv" (a line of a table).
    if (
      HAS_LETTER.test(label) &&
      !/^[\d/#]/u.test(label) &&
      !label.includes("=") &&
      !/[,;.]$/u.test(label)
    ) {
      const value = spaced[2]?.trim() ?? "";
      return { label, value, colon: null, at: content.lastIndexOf(value) };
    }
  }
  return null;
}

/**
 * A line as a label and its value: "Label:  value", "name = value", or "name    value" (two or more
 * spaces between). "Label:" alone is a label with no value. Anything else is null.
 */
export function pairOf(content: string): Pair | null {
  const pair = readPair(content);
  return pair === null ? null : { label: pair.label, value: pair.value };
}

const isAllCaps = (content: string): boolean =>
  content.length <= 64 &&
  /\p{Lu}{2,}/u.test(content) &&
  (content.match(/\p{Lu}/gu)?.length ?? 0) >= 3 &&
  !/\p{Ll}/u.test(content);

/** Words that keep their capitals when a heading in capitals is written in sentence case. */
const KEEP_CAPS = new Set(["SMART", "ATA", "SCSI", "SAS", "NVMe", "ZFS", "ID"]);

/**
 * A heading as it reads: smartctl's "START OF READ SMART DATA SECTION" is "Read SMART data", and a
 * label's colon is left off.
 */
export function titleOf(text: string): string {
  const trimmed = text.trim().replace(/\s*:$/u, "");
  const start = START_OF.exec(trimmed);
  if (start === null) {
    return trimmed;
  }
  return (start[1] ?? "")
    .split(/\s+/u)
    .map((word, i) => {
      if (KEEP_CAPS.has(word) || word === "NVME") {
        return word === "NVME" ? "NVMe" : word;
      }
      const lower = word.toLowerCase();
      return i === 0 ? lower.charAt(0).toUpperCase() + lower.slice(1) : lower;
    })
    .join(" ");
}

/** What a reading found, for the decision whether the text reads as a report. */
interface Reading {
  sections: ReportSection[];
  pairs: number;
  texts: number;
  tables: number;
  tableRows: number;
  headed: number;
}

/**
 * The places of labels whose colons stand in one column with the labels right-aligned to it
 * (mdadm's "     Raid Level : raid1", zpool's " state: ONLINE"): three or more such lines in a run
 * stand at the indent of the furthest left, so they read as one list and not as nested rows.
 */
function alignedIndents(slots: readonly Slot[]): number[] {
  const indents = slots.map((s) => (s !== null && s !== "rule" ? s.indent : 0));
  let run: number[] = [];
  let column = -1;
  const close = () => {
    const least = Math.min(...run.map((i) => indents[i] ?? 0));
    const varied = run.some((i) => indents[i] !== least);
    if (run.length >= 3 && varied) {
      for (const i of run) {
        indents[i] = least;
      }
    }
    run = [];
  };
  slots.forEach((slot, i) => {
    if (slot === null || slot === "rule") {
      return;
    }
    const pair = readPair(slot.content);
    if (pair?.colon === null || pair === null) {
      return;
    }
    const at = slot.indent + pair.colon;
    if (at !== column) {
      close();
      column = at;
    }
    run.push(i);
  });
  close();
  return indents;
}

/** `zfs get`'s columns: each row is a property, its value and where the value comes from. */
const PROPERTY_COLUMNS = ["NAME", "PROPERTY", "VALUE", "SOURCE"];

function propertyRows(table: ReportTable, depth: number): ReportRow[] | null {
  const names = table.columns.map((c) => c.name);
  if (
    names.length !== PROPERTY_COLUMNS.length ||
    names.some((n, i) => n !== PROPERTY_COLUMNS[i])
  ) {
    return null;
  }
  return table.rows.map(({ cells }) => {
    const source = cells[3] ?? "";
    return {
      kind: "pair",
      depth,
      label: cells[1] ?? "",
      value: { percent: null, figures: [cells[2] ?? ""] },
      ...(source === "" || source === "-" ? {} : { note: source }),
    };
  });
}

/** Lines that are not a report drawn as they came, without their common indent. */
function blockOf(lines: readonly string[]): ReportRow {
  const filled = lines.filter((l) => l.trim() !== "");
  const least = Math.min(...filled.map((l) => l.length - l.trimStart().length));
  return {
    kind: "block",
    depth: 0,
    lines: lines.map((l) => l.slice(Math.min(least, l.length))),
  };
}

/** Reads lines (tabs expanded, ends trimmed) into sections, and counts what it found. */
function readLines(raws: readonly string[]): Reading | null {
  const slots: Slot[] = raws.map((r) => {
    const line = lineOf(r);
    return line !== null && RULE.test(line.content) ? "rule" : line;
  });
  const tables = new Map<number, { table: ReportTable; end: number }>();
  for (let i = 0; i < raws.length; i++) {
    if (slots[i] === null || slots[i] === "rule") {
      continue;
    }
    const found = readTable(raws, i);
    if (found !== null) {
      tables.set(i, found);
      i = found.end - 1;
    }
  }
  const indents = alignedIndents(slots);
  const filled = slots
    .map((s, i) => (s !== null && s !== "rule" ? (indents[i] ?? 0) : null))
    .filter((n): n is number => n !== null);
  if (filled.length === 0) {
    return null;
  }
  const base = Math.min(...filled);
  const nextIndex = (i: number): number => {
    for (let j = i + 1; j < slots.length; j++) {
      if (slots[j] !== null && slots[j] !== undefined) {
        return j;
      }
    }
    return -1;
  };

  const sections: ReportSection[] = [];
  let current: ReportSection | null = null;
  let stack: number[] = [];
  /** 1 while the stack's first indent is the heading's, so the rows under it start at depth 0. */
  let offset = 0;
  let afterBreak = false;
  /** The row the next line may continue, where its value starts, and its indent. */
  let last: {
    section: ReportSection;
    index: number;
    at: number | null;
    indent: number;
  } | null = null;
  /** The last row that may name a table under it: its section, place and line. */
  let caption: {
    section: ReportSection;
    index: number;
    line: number;
    words: number;
  } | null = null;
  /** Labels that are words, not a label with a colon: they count as text (readsAsReport). */
  const wordLabels = new WeakSet<ReportRow>();
  /** The first and last line each section holds, to keep a part of text as it came (blockOf). */
  const spans = new Map<ReportSection, { from: number; to: number }>();
  const mark = (section: ReportSection, from: number, to = from) => {
    const span = spans.get(section);
    spans.set(section, {
      from: Math.min(span?.from ?? from, from),
      to: Math.max(span?.to ?? to, to),
    });
  };

  /**
   * Set under a chapter's heading (smartctl's "=== START OF … SECTION ===", an underlined or capital
   * heading): what follows belongs to it until the next chapter, and the sections opened in it are
   * its parts.
   */
  let chapter = false;
  const open = (
    title: string | null,
    value: ReportValue | null,
    indent: number,
    opensChapter = false,
  ): ReportSection => {
    const section: ReportSection = { title, value, rows: [] };
    if (opensChapter) {
      chapter = true;
    } else if (chapter) {
      section.sub = true;
    }
    sections.push(section);
    stack = title === null ? [] : [indent];
    offset = title === null ? 0 : 1;
    afterBreak = false;
    last = null;
    caption = null;
    return section;
  };

  /** Under a chapter's own heading, a blank line does not end its section; in a part of it, it does. */
  const chapterGoesOn = (section: ReportSection) =>
    chapter && section.sub !== true;

  for (let i = 0; i < slots.length; i++) {
    const line = slots[i];
    if (line === null || line === undefined || line === "rule") {
      afterBreak = true;
      last = null;
      if (line === "rule") {
        caption = null;
      }
      continue;
    }
    const indent = indents[i] ?? line.indent;
    const { content } = line;
    const broke = afterBreak;
    const top = indent <= base;
    const found = tables.get(i);

    if (found !== undefined) {
      // The line just over the table names it, as does a short label a blank line over it
      // ("config:").
      let title: string | null = null;
      let section: ReportSection | null = current;
      if (caption !== null && (caption.line === i - 1 || caption.words <= 2)) {
        const row = caption.section.rows[caption.index];
        // Not a version line ("Samba version 4.22.4"): that says what printed the table.
        if (
          row !== undefined &&
          (row.kind === "label" ||
            (row.kind === "text" && !/\d+\.\d+/u.test(row.text)))
        ) {
          title = titleOf(row.kind === "label" ? row.label : row.text);
          caption.section.rows.splice(caption.index, 1);
          section = caption.section;
        }
      }
      if (
        section === null ||
        (title === null &&
          afterBreak &&
          !chapterGoesOn(section) &&
          !(section.title !== null && section.rows.length === 0))
      ) {
        section = open(null, null, indent);
      }
      current = section;
      const depth = 0;
      const properties = propertyRows(found.table, depth);
      if (properties !== null) {
        section.rows.push(...properties);
      } else {
        section.rows.push({
          kind: "table",
          depth,
          table: { ...found.table, title },
        });
      }
      mark(section, i, found.end - 1);
      i = found.end - 1;
      afterBreak = false;
      last = null;
      caption = null;
      continue;
    }

    const ruled = RULED_TITLE.exec(content);
    if (ruled !== null) {
      current = open(titleOf(ruled[1] ?? content), null, indent, true);
      continue;
    }
    // A line underlined by a rule right under it: "Database information" over "----".
    if (slots[i + 1] === "rule") {
      current = open(titleOf(content), null, indent, true);
      i += 1;
      continue;
    }
    // An empty table's header reads as words, not as a label and a value.
    const pair =
      tables.has(nextIndex(i)) || !isEmptyHeader(raws[i] ?? "")
        ? readPair(content)
        : null;

    // A line that carries on the value above it: zpool's "status:" over its next lines, OpenSSL's
    // "Serial Number:" over the number, kubectl's "Labels:" over more labels.
    const before = last as typeof last;
    if (before !== null && !afterBreak && pair === null) {
      const row = before.section.rows[before.index];
      const carries =
        before.at !== null ? indent >= before.at : indent > before.indent;
      if (row !== undefined && carries && !isAllCaps(content)) {
        if (row.kind === "label") {
          mark(before.section, i);
          before.section.rows[before.index] = {
            kind: "pair",
            depth: row.depth,
            label: row.label,
            value: valueOf(content),
          };
          before.at = indent;
          continue;
        }
        if (row.kind === "pair") {
          mark(before.section, i);
          const figures = row.value.figures;
          const tail = figures.at(-1);
          if (tail !== undefined && isProse(tail)) {
            figures[figures.length - 1] = `${tail} ${content}`;
          } else {
            figures.push(content);
          }
          continue;
        }
      }
    }

    const nextAt = nextIndex(i);
    const following = nextAt < 0 ? null : slots[nextAt];
    const followingIndent = nextAt < 0 ? -1 : (indents[nextAt] ?? 0);
    const hasChildren =
      following !== null &&
      following !== undefined &&
      following !== "rule" &&
      followingIndent > indent;
    // A label right over a table, or a short one a blank line over it ("config:"), names the table
    // rather than opening a section.
    const overTable = tables.has(nextAt);
    const words = (pair?.label ?? content).split(/\s+/u).length;
    const captions = overTable && (nextAt === i + 1 || words <= 2);
    /** The next line with words, when there is one and no rule comes first. */
    const next: Line | null =
      following === null || following === undefined || following === "rule"
        ? null
        : following;
    const overPair = next !== null && readPair(next.content) !== null;
    if (top && !captions) {
      if (pair !== null && pair.value === null) {
        current = open(titleOf(pair.label), null, indent);
        continue;
      }
      if (pair === null && isAllCaps(content)) {
        current = open(content, null, indent, true);
        continue;
      }
      // A line of words right over labels and values at its own indent names them:
      // "SMART/Health Information (NVMe Log 0x02)" over "Critical Warning:  0x00".
      if (
        pair === null &&
        broke &&
        nextAt === i + 1 &&
        next !== null &&
        followingIndent === indent &&
        readPair(next.content)?.value != null &&
        !/[.!?]$/u.test(content) &&
        content.length <= 64
      ) {
        current = open(titleOf(content), null, indent);
        continue;
      }
      // A label and a value over rows indented under it heads them, unless the next line stands under
      // the value: that line carries on the value (zpool's "status:").
      const underValue =
        pair?.at !== null &&
        pair?.at !== undefined &&
        followingIndent >= line.indent + pair.at;
      if (
        pair !== null &&
        pair.value !== null &&
        hasChildren &&
        (overPair || !underValue)
      ) {
        current = open(pair.label, valueOf(pair.value), indent);
        continue;
      }
    }
    // After a blank line or a rule, a line at the left edge starts a section of its own, unless it
    // is the first line under a heading.
    if (
      current === null ||
      (afterBreak &&
        top &&
        !chapterGoesOn(current) &&
        !(current.title !== null && current.rows.length === 0))
    ) {
      current = open(null, null, indent);
    }
    afterBreak = false;
    // Rows as far left as their heading ("Database information" over its rows) start at depth 0.
    if (offset === 1 && indent <= (stack[0] ?? 0)) {
      stack = [];
      offset = 0;
    }
    while (stack.length > 0 && (stack.at(-1) ?? 0) >= indent) {
      stack.pop();
    }
    const depth = Math.max(0, Math.min(MAX_DEPTH, stack.length - offset));
    stack.push(indent);
    const index: number = current.rows.length;
    mark(current, i);
    // A line over rows indented under it, with a value under it, names them: OpenSSL's "Validity".
    const overPairs = hasChildren && overPair;
    // A line over one line of its own, alone between blank lines, names it: "Error Information
    // (NVMe Log 0x01, 4 of 4 entries)" over "No Errors Logged".
    const overOne =
      broke &&
      nextAt === i + 1 &&
      next !== null &&
      followingIndent === indent &&
      readPair(next.content) === null &&
      (slots[i + 2] === null ||
        slots[i + 2] === "rule" ||
        slots[i + 2] === undefined);
    if (pair === null && (overPairs || overOne) && !captions) {
      const named: ReportRow = { kind: "label", depth, label: content };
      current.rows.push(named);
      // Words, not a value: they count as text when deciding whether this is a report.
      wordLabels.add(named);
      last = null;
      caption = null;
    } else if (pair === null) {
      current.rows.push({ kind: "text", depth, text: content });
      last = null;
      caption = {
        section: current,
        index,
        line: i,
        words: content.split(/\s+/u).length,
      };
    } else if (pair.value === null) {
      current.rows.push({ kind: "label", depth, label: pair.label });
      last = { section: current, index, at: null, indent };
      caption = {
        section: current,
        index,
        line: i,
        words: pair.label.split(/\s+/u).length,
      };
    } else {
      // A label broken over two lines: smartctl's "Total time to complete Offline" over "data
      // collection:  (44400) seconds.".
      const head = caption as typeof caption;
      const broken =
        head !== null && head.line === i - 1 && head.section === current
          ? head.section.rows[head.index]
          : undefined;
      let label = pair.label;
      if (
        broken?.kind === "text" &&
        broken.depth === depth &&
        /^\p{Ll}/u.test(label)
      ) {
        label = `${broken.text} ${label}`;
        current.rows.pop();
      }
      current.rows.push({
        kind: "pair",
        depth,
        label,
        value: valueOf(pair.value),
      });
      last = {
        section: current,
        index: current.rows.length - 1,
        at: pair.at === null ? null : line.indent + pair.at,
        indent,
      };
      caption = null;
    }
  }

  // A section of more lines of words than values is a part of text, kept as it came: a block
  // group's lines in dumpe2fs's report, under its "Group 0: (Blocks 0-32767)" heading.
  for (const section of sections) {
    const words = section.rows.filter(
      (r) => r.kind === "text" || wordLabels.has(r),
    ).length;
    const values = section.rows.filter(
      (r) => r.kind === "pair" || r.kind === "table",
    ).length;
    const span = spans.get(section);
    if (words >= 3 && words > values && span !== undefined) {
      section.rows = [blockOf(raws.slice(span.from, span.to + 1))];
    }
  }
  // A heading with nothing under it says nothing ("Ban statistics:" right over "Banned Hosts:").
  const kept = sections.filter(
    (s) => s.rows.length > 0 || (s.title !== null && s.value !== null),
  );
  const rows = kept.flatMap((s) => s.rows);
  const count = (test: (r: ReportRow) => boolean) => rows.filter(test).length;
  return {
    sections: kept,
    pairs:
      count((r) => r.kind === "pair") +
      kept.filter((s) => s.value !== null).length,
    texts: count((r) => r.kind === "text" || wordLabels.has(r)),
    tables: count((r) => r.kind === "table"),
    tableRows: rows.reduce(
      (n, r) => n + (r.kind === "table" ? r.table.rows.length : 0),
      0,
    ),
    headed: kept.filter((s) => s.title !== null).length,
  };
}

/** Label and value rows, and table rows, for at least three in four of a reading's rows. */
const mostlyValues = (r: Reading): boolean => {
  const good = r.pairs + r.tableRows;
  return good * 4 >= (good + r.texts) * 3;
};

/**
 * A whole text reads as a report with label and value rows or tables for at least three in four of
 * its rows, and either two headed sections and four values, a table, or eight values.
 */
function readsAsReport(r: Reading): boolean {
  if (!mostlyValues(r)) {
    return false;
  }
  if (r.tables > 0) {
    return r.pairs + r.tableRows >= 2;
  }
  return (r.headed >= 2 && r.pairs >= 4) || r.pairs >= 8;
}

/** One part of a section of the diagnostic report: its rows, or its lines as a block. */
function partRows(lines: readonly string[]): ReportRow[] {
  let from = 0;
  let to = lines.length;
  while (from < to && (lines[from] ?? "").trim() === "") {
    from += 1;
  }
  while (to > from && (lines[to - 1] ?? "").trim() === "") {
    to -= 1;
  }
  const part = lines.slice(from, to);
  if (part.length === 0) {
    return [];
  }
  const reading = readLines(part);
  if (
    reading === null ||
    reading.pairs + reading.tableRows === 0 ||
    !mostlyValues(reading)
  ) {
    return [blockOf(part)];
  }
  const rows: ReportRow[] = [];
  for (const section of reading.sections) {
    const under = section.title === null ? 0 : 1;
    if (section.title !== null) {
      rows.push(
        section.value === null
          ? { kind: "label", depth: 0, label: section.title }
          : {
              kind: "pair",
              depth: 0,
              label: section.title,
              value: section.value,
            },
      );
    }
    for (const row of section.rows) {
      rows.push({ ...row, depth: Math.min(MAX_DEPTH, row.depth + under) });
    }
  }
  return rows;
}

/**
 * OMV's diagnostic report (omv-sysinfo): sections under "= Title" between lines of equals signs, and
 * parts in them between lines of dashes, each part perhaps under its own underlined title. A part
 * that reads as labels and values or a table is drawn as one; any other part keeps its lines.
 */
function readDocument(raws: readonly string[]): TextReport | null {
  const heads: { at: number; title: string }[] = [];
  for (let i = 0; i + 2 < raws.length; i++) {
    const title = DOC_TITLE.exec((raws[i + 1] ?? "").trim());
    if (
      DOC_RULE.test((raws[i] ?? "").trim()) &&
      title !== null &&
      DOC_RULE.test((raws[i + 2] ?? "").trim())
    ) {
      heads.push({ at: i, title: title[1]?.trim() ?? "" });
      i += 2;
    }
  }
  if (heads.length < 2) {
    return null;
  }
  const sections: ReportSection[] = [];
  const before = partRows(raws.slice(0, heads[0]?.at ?? 0));
  if (before.length > 0) {
    sections.push({ title: null, value: null, rows: before });
  }
  heads.forEach((head, k) => {
    const end = heads[k + 1]?.at ?? raws.length;
    const body = raws.slice(head.at + 3, end);
    const parts: string[][] = [[]];
    for (const line of body) {
      if (PART_RULE.test(line.trim())) {
        parts.push([]);
      } else {
        parts.at(-1)?.push(line);
      }
    }
    const section: ReportSection = { title: head.title, value: null, rows: [] };
    sections.push(section);
    let into = section;
    for (const part of parts) {
      const first = part.findIndex((l) => l.trim() !== "");
      const titled =
        first >= 0 && UNDERLINE.test((part[first + 1] ?? "").trim());
      if (titled) {
        const sub: ReportSection = {
          title: titleOf(part[first] ?? ""),
          value: null,
          rows: partRows(part.slice(first + 2)),
          sub: true,
        };
        sections.push(sub);
        into = sub;
      } else {
        into.rows.push(...partRows(part));
      }
    }
  });
  // A part with nothing in it is left out; a section stays while a part of it has rows.
  const withRows = sections.filter((s) => s.sub !== true || s.rows.length > 0);
  return {
    sections: withRows.filter(
      (s, i) => s.rows.length > 0 || withRows[i + 1]?.sub === true,
    ),
  };
}

/**
 * The text as a report, or null when it does not read as one (readsAsReport). OMV's diagnostic report
 * is read by its own headings (readDocument).
 */
export function parseTextReport(text: string): TextReport | null {
  if (text.length > MAX_CHARS) {
    return null;
  }
  const raws = text.split(LINE_END);
  if (raws.length > MAX_LINES) {
    return null;
  }
  // What a terminal would interpret (escape sequences, other controls, bidirectional overrides) goes
  // first, as in the terminal block: every label and value is then plain text.
  const lines = raws.map((r) => expandTabs(stripControl(r)).trimEnd());
  const document = readDocument(lines);
  if (document !== null) {
    return document;
  }
  const reading = readLines(lines);
  return reading === null || !readsAsReport(reading)
    ? null
    : { sections: reading.sections };
}
