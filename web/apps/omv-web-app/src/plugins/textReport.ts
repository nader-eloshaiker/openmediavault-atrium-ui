// SPDX-License-Identifier: GPL-3.0-or-later
// A plugin's text page as a report (slice 16): what a call prints as aligned text, such as OpenZFS's
// arc_summary, read into sections of label and value rows, so the page can draw headings, aligned
// figures and percentages as small meters. Text that does not read as a report gives null, and the
// page shows it as it is. Every part stays text (UI-2): nothing here is markup. Pure.

/** A row's value: its percentage, when one of its figures is one, and its other figures in order. */
export interface ReportValue {
  /** "48.2 %" as printed, and its number for the meter (0 to 100). */
  percent: { text: string; value: number } | null;
  /** The value's other figures, each as printed: ["7.5 GiB"], or ["nas (x86_64)", "2.3.1-1"]. */
  figures: string[];
}

export type ReportRow =
  /** A label and its value. */
  | { kind: "pair"; depth: number; label: string; value: ReportValue }
  /** A label with no value of its own, over the rows under it ("Labels:"). */
  | { kind: "label"; depth: number; label: string }
  /** A line that is not a label and a value. */
  | { kind: "text"; depth: number; text: string };

export interface ReportSection {
  /** The section's heading; null for the lines before the first heading. */
  title: string | null;
  /** The heading's own value ("ARC size (current):  48.2 %  7.5 GiB"); else null. */
  value: ReportValue | null;
  rows: ReportRow[];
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
const HAS_LETTER = /\p{L}/u;
const TWO_SPACES = /\s{2,}/u;
const PERCENT = /^(<\s*)?(\d+(?:\.\d+)?)\s?%$/u;
const COLON = /^([^:]{1,64}?)\s*:(?:\s+(.*))?$/u;
const EQUALS = /^([A-Za-z_][\w.-]{0,63})\s+=\s+(\S.*)$/u;
const SPACED = /^(\S(?:.{0,62}?\S)?)\s{2,}(\S.*)$/u;

interface Line {
  indent: number;
  content: string;
}

const expandTabs = (line: string): string => {
  let out = "";
  for (const ch of line) {
    out += ch === "\t" ? " ".repeat(8 - (out.length % 8)) : ch;
  }
  return out;
};

function lineOf(raw: string): Line | null {
  const line = expandTabs(raw).trimEnd();
  const content = line.trimStart();
  return content === ""
    ? null
    : { indent: line.length - content.length, content };
}

/** A value as its figures: split where the text has two or more spaces, a percentage picked out. */
export function valueOf(text: string): ReportValue {
  let percent: ReportValue["percent"] = null;
  const figures: string[] = [];
  for (const part of text.trim().split(TWO_SPACES)) {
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

interface Pair {
  label: string;
  value: string | null;
}

/**
 * A line as a label and its value: "Label:  value", "name = value", or "name    value" (two or more
 * spaces between). "Label:" alone is a label with no value. Anything else is null.
 */
export function pairOf(content: string): Pair | null {
  const colon = COLON.exec(content);
  if (colon !== null) {
    const label = colon[1]?.trim() ?? "";
    if (
      label !== "" &&
      HAS_LETTER.test(label) &&
      !TWO_SPACES.test(label) &&
      !label.startsWith("/")
    ) {
      const value = colon[2]?.trim() ?? "";
      return { label, value: value === "" ? null : value };
    }
  }
  const equals = EQUALS.exec(content);
  if (equals !== null) {
    return { label: equals[1] ?? "", value: equals[2]?.trim() ?? "" };
  }
  const spaced = SPACED.exec(content);
  if (spaced !== null) {
    const label = spaced[1] ?? "";
    // Not "1201 alex   [0m 42s]" (a line of a list) nor "up for 2 days,  3 hrs" (a sentence).
    if (
      HAS_LETTER.test(label) &&
      !/^\d/u.test(label) &&
      !/[,;.]$/u.test(label)
    ) {
      return { label, value: spaced[2]?.trim() ?? "" };
    }
  }
  return null;
}

const isAllCaps = (content: string): boolean =>
  content.length <= 64 &&
  (content.match(/\p{Lu}/gu)?.length ?? 0) >= 3 &&
  !/\p{Ll}/u.test(content);

/**
 * The text as a report, or null when it does not read as one: it needs at least two headed
 * sections, at least four label and value rows, and label and value rows for at least three in four
 * of its rows (headings without a value and lines of rules left out).
 */
export function parseTextReport(text: string): TextReport | null {
  if (text.length > MAX_CHARS) {
    return null;
  }
  const raw = text.split(LINE_END);
  if (raw.length > MAX_LINES) {
    return null;
  }
  // null is a blank line; "rule" a line of dashes or equals signs.
  const lines: (Line | "rule" | null)[] = raw.map((r) => {
    const line = lineOf(r);
    return line !== null && RULE.test(line.content) ? "rule" : line;
  });
  const indents = lines.filter((l): l is Line => l !== null && l !== "rule");
  if (indents.length === 0) {
    return null;
  }
  const base = Math.min(...indents.map((l) => l.indent));
  const nextLine = (i: number): Line | "rule" | null => {
    for (let j = i + 1; j < lines.length; j++) {
      const l = lines[j];
      if (l !== null && l !== undefined) {
        return l;
      }
    }
    return null;
  };

  const sections: ReportSection[] = [];
  let current: ReportSection | null = null;
  let stack: number[] = [];
  /** 1 while the stack's first indent is the heading's, so the rows under it start at depth 0. */
  let offset = 0;
  let afterBreak = false;
  let pairs = 0;
  let texts = 0;

  const open = (
    title: string | null,
    value: ReportValue | null,
    indent: number,
  ): ReportSection => {
    const section: ReportSection = { title, value, rows: [] };
    sections.push(section);
    stack = title === null ? [] : [indent];
    offset = title === null ? 0 : 1;
    afterBreak = false;
    return section;
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line === null || line === undefined || line === "rule") {
      afterBreak = true;
      continue;
    }
    const { indent, content } = line;
    const top = indent <= base;
    const ruled = RULED_TITLE.exec(content);
    if (ruled !== null) {
      current = open(ruled[1] ?? content, null, indent);
      continue;
    }
    // A line underlined by a rule right under it: "Database information" over "----".
    if (lines[i + 1] === "rule") {
      current = open(content, null, indent);
      i += 1;
      continue;
    }
    const pair = pairOf(content);
    if (top) {
      const following = nextLine(i);
      const hasChildren =
        following !== null && following !== "rule" && following.indent > indent;
      if (pair !== null && pair.value === null) {
        current = open(pair.label, null, indent);
        continue;
      }
      if (pair === null && isAllCaps(content)) {
        current = open(content, null, indent);
        continue;
      }
      if (pair !== null && pair.value !== null && hasChildren) {
        current = open(pair.label, valueOf(pair.value), indent);
        pairs += 1;
        continue;
      }
    }
    // After a blank line or a rule, a line at the left edge starts a section of its own, unless it
    // is the first line under a heading.
    if (
      current === null ||
      (afterBreak &&
        top &&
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
    const depth = Math.min(MAX_DEPTH, stack.length - offset);
    stack.push(indent);
    if (pair === null) {
      current.rows.push({ kind: "text", depth, text: content });
      texts += 1;
    } else if (pair.value === null) {
      current.rows.push({ kind: "label", depth, label: pair.label });
    } else {
      current.rows.push({
        kind: "pair",
        depth,
        label: pair.label,
        value: valueOf(pair.value),
      });
      pairs += 1;
    }
  }

  // A heading with nothing under it says nothing ("Ban statistics:" right over "Banned Hosts:").
  const kept = sections.filter(
    (s) => s.rows.length > 0 || (s.title !== null && s.value !== null),
  );
  const headed = kept.filter((s) => s.title !== null).length;
  if (headed < 2 || pairs < 4 || pairs * 4 < (pairs + texts) * 3) {
    return null;
  }
  return { sections: kept };
}
