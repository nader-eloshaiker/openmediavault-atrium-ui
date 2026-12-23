// SPDX-License-Identifier: GPL-3.0-or-later
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { RowActions } from "./row-actions";

const actions = (replace = vi.fn(), offline = vi.fn()) => [
  {
    id: "replace",
    label: "Replace…",
    name: "Replace sdb in tank",
    onSelect: replace,
  },
  { id: "offline", label: "Take offline…", onSelect: offline },
];

describe("RowActions", () => {
  it("offers each action as a button named for its object, the opener given back", async () => {
    const user = userEvent.setup();
    const replace = vi.fn();
    render(
      <RowActions actions={actions(replace)} menuLabel="Actions for sdb" />,
    );
    const button = screen.getByRole("button", { name: "Replace sdb in tank" });
    await user.click(button);
    expect(replace).toHaveBeenCalledWith(button);
    expect(
      screen.getByRole("button", { name: "Take offline…" }),
    ).toBeInTheDocument();
  });

  it("offers the same actions, in the same words, in one menu", async () => {
    const user = userEvent.setup();
    const offline = vi.fn();
    render(
      <RowActions
        actions={actions(vi.fn(), offline)}
        menuLabel="Actions for sdb"
      />,
    );
    const trigger = screen.getByRole("button", { name: "Actions for sdb" });
    await user.click(trigger);
    const items = await screen.findAllByRole("menuitem");
    expect(items.map((item) => item.textContent)).toEqual([
      "Replace…",
      "Take offline…",
    ]);
    expect(items[0]).toHaveAccessibleName("Replace sdb in tank");
    await user.click(screen.getByRole("menuitem", { name: "Take offline…" }));
    expect(offline).toHaveBeenCalledWith(trigger);
  });

  it("shows the buttons or the menu by the table's choice, and is pressable above the row's link", () => {
    const { container } = render(
      <RowActions actions={actions()} menuLabel="Actions for sdb" />,
    );
    expect(container.querySelector('[data-slot="row-control"]')).not.toBeNull();
    expect(container.querySelector('[data-part="buttons"]')).toHaveClass(
      "flex-nowrap",
      "[[data-row-actions=menu]_&]:hidden",
    );
    expect(container.querySelector('[data-part="menu"]')).toHaveClass(
      "hidden",
      "[[data-row-actions=menu]_&]:inline-flex",
    );
  });

  it("draws nothing with no action", () => {
    const { container } = render(<RowActions actions={[]} menuLabel="x" />);
    expect(container).toBeEmptyDOMElement();
  });
});
