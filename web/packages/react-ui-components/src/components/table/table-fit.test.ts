// SPDX-License-Identifier: GPL-3.0-or-later
// Which layout a table takes in its frame (owner, 2026-12-23): the columns, the columns with each
// row's actions in a menu, or the stacked blocks; never columns cut off at the frame's edge.
import { describe, expect, it } from "vitest";
import { fitTable } from "./table-fit";

/**
 * A frame and its table whose narrowest width depends on the frame's marks, as the browser lays it
 * out: `columns` with the actions as buttons, `menus` with each row's actions in one menu.
 */
function frameOf({
  width,
  columns,
  menus,
  actions = true,
}: {
  width: number;
  columns: number;
  menus: number;
  actions?: boolean;
}) {
  const frame = document.createElement("div");
  const table = document.createElement("table");
  frame.append(table);
  if (actions) {
    const cell = document.createElement("span");
    cell.dataset.slot = "row-actions";
    table.append(cell);
  }
  Object.defineProperty(frame, "clientWidth", { value: width });
  table.getBoundingClientRect = () =>
    ({
      width:
        table.style.width === "min-content"
          ? frame.getAttribute("data-row-actions") === "menu"
            ? menus
            : columns
          : width,
    }) as DOMRect;
  document.body.append(frame);
  return frame;
}

describe("fitTable", () => {
  it("keeps the columns, with the actions as buttons, when they fit", () => {
    const frame = frameOf({ width: 1000, columns: 900, menus: 800 });
    expect(fitTable(frame)).toBe("columns");
    expect(frame).not.toHaveAttribute("data-stacked");
    expect(frame).not.toHaveAttribute("data-row-actions");
  });

  it("puts each row's actions in a menu before it stacks", () => {
    const frame = frameOf({ width: 1000, columns: 1100, menus: 950 });
    expect(fitTable(frame)).toBe("menus");
    expect(frame).toHaveAttribute("data-row-actions", "menu");
    expect(frame).not.toHaveAttribute("data-stacked");
  });

  it("stacks when even the menus do not fit, with the actions as buttons again", () => {
    const frame = frameOf({ width: 1000, columns: 1300, menus: 1200 });
    expect(fitTable(frame)).toBe("stacked");
    expect(frame).toHaveAttribute("data-stacked");
    expect(frame).not.toHaveAttribute("data-row-actions");
  });

  it("stacks a table with no actions as soon as its columns do not fit", () => {
    const frame = frameOf({
      width: 1000,
      columns: 1001,
      menus: 0,
      actions: false,
    });
    expect(fitTable(frame)).toBe("stacked");
  });

  it("always stacks in a frame narrower than 40rem", () => {
    const frame = frameOf({ width: 600, columns: 300, menus: 300 });
    expect(fitTable(frame)).toBe("stacked");
  });

  it("goes back to the columns only with some room to spare, so it cannot flip each frame", () => {
    const frame = frameOf({
      width: 1000,
      columns: 990,
      menus: 990,
      actions: false,
    });
    frame.setAttribute("data-stacked", "");
    expect(fitTable(frame)).toBe("stacked");
    const roomy = frameOf({
      width: 1000,
      columns: 980,
      menus: 980,
      actions: false,
    });
    roomy.setAttribute("data-stacked", "");
    expect(fitTable(roomy)).toBe("columns");
  });

  it("leaves a frame that is not on screen as it was, and never leaves the measuring mark", () => {
    const frame = frameOf({ width: 0, columns: 900, menus: 800 });
    frame.setAttribute("data-stacked", "");
    expect(fitTable(frame)).toBeNull();
    expect(frame).toHaveAttribute("data-stacked");
    const shown = frameOf({ width: 1000, columns: 1100, menus: 950 });
    fitTable(shown);
    expect(shown).not.toHaveAttribute("data-measuring");
    expect(shown.querySelector("table")?.style.width).toBe("");
  });
});
