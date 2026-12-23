// SPDX-License-Identifier: GPL-3.0-or-later
// Which layout a table takes in its frame (owner, 2026-12-23: real data showed tables cut off at the
// frame's edge, row buttons over the chevron, and columns squeezed to a word). The frame tries, in
// order: the columns with each row's actions as buttons; the columns with each row's actions in one
// menu ("RowActions"); the stacked blocks. A table whose frame is narrower than 40rem always stacks.
//
// The table is measured at its narrowest (its min-content width: each column as narrow as its
// longest unbreakable word and its own minimum width allow), with the frame's attributes set for the
// layout being tried. All of it runs in one task, so nothing between the tries is ever painted.

/** The frame's width under which a table always stacks, in rem. */
const STACK_UNDER_REM = 40;

/**
 * Room a stacked table needs beyond its columns before it goes back to them, in pixels, so a page
 * scroll bar that comes and goes with the stacked rows cannot make the table flip each frame.
 */
const UNSTACK_SLACK = 16;

function remInPixels(element: Element): number {
  const size = Number.parseFloat(
    getComputedStyle(element.ownerDocument.documentElement).fontSize,
  );
  return Number.isFinite(size) && size > 0 ? size : 16;
}

/** The table's narrowest width as the frame's attributes stand now. */
function narrowest(table: HTMLElement): number {
  table.style.width = "min-content";
  const width = table.getBoundingClientRect().width;
  table.style.width = "";
  return width;
}

export type TableLayout = "columns" | "menus" | "stacked";

/**
 * Chooses the table's layout and marks its frame: `data-stacked` while stacked, `data-row-actions=
 * "menu"` while each row's actions are one menu. Returns the layout, or null when the frame is not on
 * screen (no width): it keeps what it had until it is shown and measured again.
 */
export function fitTable(frame: HTMLElement): TableLayout | null {
  const table = frame.querySelector<HTMLElement>(":scope > table");
  const width = frame.clientWidth;
  if (table === null || width === 0) {
    return null;
  }
  const wasStacked = frame.hasAttribute("data-stacked");
  const choose = (layout: TableLayout): TableLayout => {
    frame.toggleAttribute("data-stacked", layout === "stacked");
    // Stacked, the actions are a line of buttons under the row's other lines: there is room again.
    if (layout === "menus") {
      frame.setAttribute("data-row-actions", "menu");
    } else {
      frame.removeAttribute("data-row-actions");
    }
    return layout;
  };
  if (width < STACK_UNDER_REM * remInPixels(frame)) {
    return choose("stacked");
  }
  const room = width - (wasStacked ? UNSTACK_SLACK : 0) + 0.5;
  frame.setAttribute("data-measuring", "");
  try {
    choose("columns");
    if (narrowest(table) <= room) {
      return "columns";
    }
    if (table.querySelector('[data-slot="row-actions"]') !== null) {
      choose("menus");
      if (narrowest(table) <= room) {
        return "menus";
      }
    }
    return choose("stacked");
  } finally {
    frame.removeAttribute("data-measuring");
  }
}
