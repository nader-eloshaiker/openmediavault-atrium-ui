// SPDX-License-Identifier: GPL-3.0-or-later
import { cva, type VariantProps } from "class-variance-authority";

// The look shared by text inputs and select triggers. The edge is the control token, which clears 3:1
// on every ground; a refused value also takes the critical stroke, beside its message (style guide 5.3).
// The height follows the density (`h-control`: 32px, 28px compact). A field is recessed, not raised,
// so it takes no resting shadow; hover darkens its edge toward the ink.
export const controlClass =
  "h-control w-full min-w-0 rounded-control border border-input bg-surface px-3 text-base text-foreground " +
  "transition-[border-color,background-color] duration-fast ease-standard hover:not-data-disabled:border-muted-foreground " +
  "placeholder:text-subtle-foreground data-invalid:border-critical-stroke aria-invalid:border-critical-stroke " +
  "data-disabled:cursor-not-allowed data-disabled:border-border data-disabled:bg-muted data-disabled:text-subtle-foreground";

// Fields are sized to what they hold (owner, 2026-11-25: no long input for a short string). Each
// step is the width of its content in `ch` of the control's own font, plus its padding and edge
// (1.625rem), so the step reads as "this many characters". Never wider than its column, so on a
// narrow screen a field grows to the column and stops there. Only free text takes the column, and a
// form's column is itself capped at a readable measure (`FormColumn`, 640px). A field that names no
// width is a name's width, never the column: empty space beside a short value is a defect (owner,
// 2026-12-19, "don't make negative space a pattern").
//   code     10ch  a short code, a date or a time in its format: a VLAN ID, an MTU, 03:00, 2026-11-25
//   number    8ch  a number with its unit beside it: a port, a count, a percentage, a size
//   address  16ch  an IPv4 address or a netmask (255.255.255.255)
//   name     24ch  names, user names, passwords, a workgroup, a host name
//   wide     40ch  an IPv6 address, an email address, a domain or a web address
//   full           the column: descriptions, paths, comments, lists
export const fieldWidthClass = cva("max-w-full", {
  variants: {
    width: {
      code: "w-[calc(10ch+1.625rem)]",
      number: "w-[calc(8ch+1.625rem)]",
      address: "w-[calc(16ch+1.625rem)]",
      name: "w-[calc(24ch+1.625rem)]",
      wide: "w-[calc(40ch+1.625rem)]",
      full: "w-full",
    },
  },
  defaultVariants: { width: "name" },
});

/** How wide a field is, by what it holds. */
export type FieldWidth = NonNullable<
  VariantProps<typeof fieldWidthClass>["width"]
>;

// The steps in characters, narrowest first; `full` past the last.
const WIDTH_STEPS: readonly (readonly [FieldWidth, number])[] = [
  ["number", 8],
  ["code", 10],
  ["address", 16],
  ["name", 24],
  ["wide", 40],
];

/**
 * The narrowest step that holds a value of `characters` characters: a select's longest option, a
 * name the reader must type. `extra` is what the control adds beside the text, in characters: a
 * select's chevron and its gap take about 3.
 */
export function fieldWidthFor(characters: number, extra = 0): FieldWidth {
  const need = Math.max(0, characters) + Math.max(0, extra);
  return WIDTH_STEPS.find(([, fits]) => need <= fits)?.[0] ?? "full";
}

/**
 * About how many `ch` a label takes in the interface's proportional face: a digit or a capital is
 * about one `ch` (the width of "0"), a small letter less, a space or a mark about half. Mono text is
 * one `ch` a character: count its length instead.
 */
export function textWidthInCh(text: string): number {
  let width = 0;
  for (const char of text) {
    if (/[0-9A-Z]/u.test(char)) {
      width += 1;
    } else if (/[\s.,:;'’()/|-]/u.test(char)) {
      width += 0.5;
    } else {
      width += 0.8;
    }
  }
  return width;
}

/**
 * The narrowest step for a select whose options read these words: the longest, the chevron and its
 * gap (3.5ch with a little slack, so a value is never cut short).
 */
export function selectWidthFor(labels: readonly string[]): FieldWidth {
  return fieldWidthFor(
    labels.reduce(
      (longest, label) => Math.max(longest, textWidthInCh(label)),
      0,
    ),
    3.5,
  );
}
