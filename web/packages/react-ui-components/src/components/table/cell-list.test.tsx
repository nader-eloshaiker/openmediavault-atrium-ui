// SPDX-License-Identifier: GPL-3.0-or-later
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { CellList } from "./cell-list";

const lines = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    key: String(i),
    content: `Partition ${String(i + 1)}`,
  }));

const labels = {
  moreLabel: (count: number) => `Show ${String(count)} more`,
  fewerLabel: "Show fewer",
};

describe("CellList", () => {
  it("shows the first two lines and a button for the rest, which opens them in place", async () => {
    // owner, 2026-12-23: a disk with six partitions made its row six lines tall.
    const user = userEvent.setup();
    render(<CellList items={lines(6)} {...labels} />);
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    const more = screen.getByRole("button", { name: "Show 4 more" });
    expect(more).toHaveAttribute("aria-expanded", "false");
    expect(more.closest('[data-slot="row-control"]')).not.toBeNull();
    await user.click(more);
    expect(screen.getAllByRole("listitem")).toHaveLength(6);
    const fewer = screen.getByRole("button", { name: "Show fewer" });
    expect(fewer).toHaveAttribute("aria-expanded", "true");
    await user.click(fewer);
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
  });

  it("draws its button as a disclosure, never as a link (one row, one destination)", () => {
    // owner, 2026-12-23: in a row that opens a page, nothing else may look like a link.
    render(<CellList items={lines(6)} {...labels} />);
    const more = screen.getByRole("button", { name: "Show 4 more" });
    const classes = (more.getAttribute("class") ?? "").split(/\s+/u);
    expect(classes).not.toContain("underline");
    expect(classes).not.toContain("text-link");
    expect(classes).toContain("text-muted-foreground");
    expect(more.querySelector("svg[aria-hidden=true]")).not.toBeNull();
  });

  it("shows one line more than it keeps, rather than a button in its place", () => {
    render(<CellList items={lines(3)} {...labels} />);
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
    expect(screen.queryByRole("button")).toBeNull();
  });
});
