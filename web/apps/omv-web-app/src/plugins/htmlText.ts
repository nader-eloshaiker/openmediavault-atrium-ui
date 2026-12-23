// SPDX-License-Identifier: GPL-3.0-or-later
// The text of an HTML value from a plugin's backend (an `html` column, plugin contracts, section 3):
// its tags dropped, a line for each break, the words of a link kept and its address dropped (UI-3)
// (a link whose words only say "link" goes whole),
// and its character references read. The result is only ever shown as text (UI-2): nothing here
// parses markup into a document (no DOMParser, no innerHTML; the Content Security Policy enforces
// Trusted Types), it only takes characters out. Pure.
import { textOfValue } from "./template.ts";

/** Elements whose content is never words: dropped with it. */
const DROPPED = /<(script|style|template|noscript)\b[^>]*>[\s\S]*?<\/\1\s*>/giu;
const COMMENT = /<!--[\s\S]*?(?:-->|$)/gu;
/** A tag that ends a line: a break, or the start or end of a block. */
const LINE_TAG =
  /<\/?(?:br|p|div|li|ul|ol|tr|table|h[1-6]|pre|blockquote|hr)\b[^>]*>/giu;
/**
 * A link whose words only say that it is a link ("link", "open", "here"): without its address
 * (UI-3) the words promise something that is not there, so they go with it. A link with its own
 * words (a port, a name) keeps them.
 */
const BARE_LINK =
  /<a\b[^>]*>\s*(?:link|open|here|click here|go|visit)\s*<\/a\s*>/giu;
/** Any other tag (an element name after `<`); a lone `<` stays the character it is. */
const TAG = /<\/?[A-Za-z][^>]*>?/gu;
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
  const text = decode(
    raw
      .replace(DROPPED, "")
      .replace(COMMENT, "")
      .replace(BARE_LINK, "")
      .replace(LINE_TAG, "\n")
      .replace(TAG, "")
      // A `<` that could still open a tag now is malformed markup (text carries it as `&lt;`,
      // read below), so it goes: no piece of a tag survives the steps above in any order. A lone
      // `<` before a space or a digit is text and stays.
      .replace(/<(?=[A-Za-z/!?])/gu, ""),
  );
  return text
    .split(/\r?\n/u)
    .map((line) => line.replace(/[\s\u00a0]+/gu, " ").trim())
    .filter((line) => line !== "");
}
