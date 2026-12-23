// SPDX-License-Identifier: GPL-3.0-or-later
// The text of an HTML value from a plugin's backend (an `html` column, plugin contracts, section 3):
// its tags dropped, a line for each break, the words of a link kept and its address dropped (UI-3)
// (a link whose words only say "link" goes whole),
// and its character references read. The result is only ever shown as text (UI-2): nothing here
// parses markup into a document (no DOMParser, no innerHTML; the Content Security Policy enforces
// Trusted Types), it only takes characters out. Pure.
import { textOfValue } from "./template.ts";

/** Elements whose content is never words: dropped with it. */
const DROPPED = new Set(["script", "style", "template", "noscript"]);
/** Tags that end a line: a break, or the start or end of a block. */
const LINE_TAGS = new Set([
  "br",
  "p",
  "div",
  "li",
  "ul",
  "ol",
  "tr",
  "table",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "pre",
  "blockquote",
  "hr",
]);
/**
 * A link whose words only say that it is a link ("link", "open", "here"): without its address
 * (UI-3) the words promise something that is not there, so they go with it. A link with its own
 * words (a port, a name) keeps them.
 */
const BARE_LINK_WORDS = /^\s*(?:link|open|here|click here|go|visit)\s*$/iu;
/** What may follow a `<` that is text, not markup. */
const LONE_BEFORE = /^[\s\d=]$/u;
/** The name of a tag that starts at the scanner's place: `<name` or `</name`. */
const TAG_START = /<(\/?)([A-Za-z][A-Za-z0-9-]*)/uy;

/** Where the tag that starts at `from` ends: after its `>`, or at the end of the value. */
function afterTag(raw: string, from: number): number {
  const close = raw.indexOf(">", from);
  return close < 0 ? raw.length : close + 1;
}

/** Where the element named `name` closes after `from`: after its end tag, or the end of the value. */
function afterEndTag(
  raw: string,
  lower: string,
  name: string,
  from: number,
): number {
  const end = lower.indexOf(`</${name}`, from);
  return end < 0 ? raw.length : afterTag(raw, end);
}

/**
 * The value's text with its markup taken out, in one pass from start to end: each tag is read
 * once and nothing is put back, so no piece of a tag can join another piece into a new tag.
 */
function withoutMarkup(raw: string): string {
  const lower = raw.toLowerCase();
  const out: string[] = [];
  let at = 0;
  while (at < raw.length) {
    const ch = raw.charAt(at);
    if (ch !== "<") {
      out.push(ch);
      at += 1;
      continue;
    }
    if (raw.startsWith("<!--", at)) {
      const end = raw.indexOf("-->", at + 4);
      at = end < 0 ? raw.length : end + 3;
      continue;
    }
    TAG_START.lastIndex = at;
    const tag = TAG_START.exec(raw);
    if (tag === null) {
      const next = raw.charAt(at + 1);
      if (LONE_BEFORE.test(next)) {
        // A lone `<` before a space, a digit or `=` is text ("1 < 2").
        out.push(ch);
        at += 1;
      } else if (next === "/" || next === "!" || next === "?") {
        // Malformed markup: it goes up to its `>`.
        at = afterTag(raw, at);
      } else {
        // Any other `<` could join what follows into a tag once markup is taken out: it goes.
        at += 1;
      }
      continue;
    }
    const closing = tag[1] === "/";
    const name = (tag[2] ?? "").toLowerCase();
    const after = afterTag(raw, at);
    if (!closing && DROPPED.has(name)) {
      at = afterEndTag(raw, lower, name, after);
      continue;
    }
    if (!closing && name === "a") {
      const end = lower.indexOf("</a", after);
      if (end >= 0 && BARE_LINK_WORDS.test(raw.slice(after, end))) {
        at = afterTag(raw, end);
        continue;
      }
    }
    if (LINE_TAGS.has(name)) {
      out.push("\n");
    }
    at = after;
  }
  return out.join("");
}

const REFERENCE = /&(?:#(\d{1,7})|#[xX]([0-9A-Fa-f]{1,6})|([A-Za-z]{2,8}));/gu;

const NAMED: Readonly<Record<string, string>> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: "\u00a0",
  ndash: "\u2013",
  mdash: "\u2014",
  hellip: "\u2026",
  copy: "\u00a9",
  reg: "\u00ae",
  deg: "\u00b0",
  middot: "\u00b7",
  rarr: "\u2192",
  larr: "\u2190",
};

/** A code point that may stand in text: not a surrogate, a control character or out of range. */
const printable = (cp: number): boolean =>
  cp > 0 &&
  cp <= 0x10ffff &&
  !(cp >= 0xd800 && cp <= 0xdfff) &&
  !(cp < 0x20 && cp !== 0x09 && cp !== 0x0a) &&
  !(cp >= 0x7f && cp < 0xa0);

function decode(text: string): string {
  return text.replace(
    REFERENCE,
    (whole, dec?: string, hex?: string, name?: string) => {
      if (name !== undefined) {
        return NAMED[name] ?? whole;
      }
      const cp = Number.parseInt(dec ?? hex ?? "", dec === undefined ? 16 : 10);
      return printable(cp) ? String.fromCodePoint(cp) : "";
    },
  );
}

/**
 * The lines of words an HTML value holds, each trimmed, empty ones left out. A value that is not
 * text is read as text first.
 */
export function htmlLines(value: unknown): string[] {
  const raw = textOfValue(value);
  if (raw === "") {
    return [];
  }
  const text = decode(withoutMarkup(raw));
  return text
    .split(/\r?\n/u)
    .map((line) => line.replace(/[\s\u00a0]+/gu, " ").trim())
    .filter((line) => line !== "");
}
