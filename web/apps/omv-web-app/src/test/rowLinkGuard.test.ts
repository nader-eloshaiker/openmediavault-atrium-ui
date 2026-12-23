// SPDX-License-Identifier: GPL-3.0-or-later
// The one-destination guard (style guide 5.2): it finds a second link or link-styled text in a row
// that opens a page, and leaves alone a row's actions and rows that open nothing. The rows are built
// outside the document, so the guard that runs after each test does not see these on purpose.
import { describe, expect, it } from "vitest";
import { rowLinkOffences } from "./rowLinkGuard.ts";

type Child = Node | string;

/** An element with its attributes and children, built with the DOM's own calls. */
function h(
  tag: string,
  attributes: Readonly<Record<string, string>>,
  ...children: Child[]
): HTMLElement {
  const el = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) {
    el.setAttribute(name, value);
  }
  for (const child of children) {
    el.append(child);
  }
  return el;
}

/** One table row that opens /dev/sda, with these cells after its own. */
function openingRow(...cells: Child[]): HTMLElement {
  const own = h(
    "a",
    { "data-slot": "row-link", href: "/ui/storage/disks/sda" },
    "/dev/sda",
  );
  return h("div", {}, h("div", { "data-row": "" }, own, ...cells));
}

describe("rowLinkOffences", () => {
  it("names a second link in a row that opens a page", () => {
    const root = openingRow(
      h("a", { href: "/ui/storage/zfs/pools/tank" }, "tank"),
    );
    expect(rowLinkOffences(root)).toEqual([
      'a link "tank" in the row "/dev/sda"',
    ]);
  });

  it("names link-styled text that is not a link", () => {
    const root = openingRow(
      h("button", { class: "text-link underline" }, "Show 2 more"),
    );
    expect(rowLinkOffences(root)).toEqual([
      'link-styled text "Show 2 more" in the row "/dev/sda"',
    ]);
  });

  it("allows the row's actions, drawn as buttons even when they go somewhere", () => {
    const root = openingRow(
      h(
        "a",
        { "data-slot": "button", href: "/ui/storage/filesystems/add" },
        "Add storage",
      ),
      h("button", {}, "Mount…"),
    );
    expect(rowLinkOffences(root)).toEqual([]);
  });

  it("allows links in a row that opens nothing", () => {
    const root = h(
      "div",
      {},
      h(
        "div",
        { "data-row": "" },
        "Bay 1",
        h(
          "a",
          { class: "text-link underline", href: "/ui/storage/disks/sda" },
          "/dev/sda",
        ),
      ),
    );
    expect(rowLinkOffences(root)).toEqual([]);
  });
});
