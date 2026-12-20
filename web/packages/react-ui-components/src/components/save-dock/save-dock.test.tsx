// SPDX-License-Identifier: GPL-3.0-or-later
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SaveDock } from "./save-dock";

describe("SaveDock", () => {
  it("names the dock as a region and draws it in the rail's material, over a tray of the page ground", () => {
    render(
      <SaveDock role="region" aria-label="Changes not saved">
        1 change not saved
      </SaveDock>,
    );
    const dock = screen.getByRole("region", { name: "Changes not saved" });
    expect(dock).toHaveAttribute("data-theme", "inverse");
    expect(dock).toHaveClass("bg-surface", "border-border-control");
    const tray = dock.parentElement;
    expect(tray).toHaveAttribute("data-slot", "save-dock-tray");
    expect(tray).toHaveClass("sticky", "bottom-0", "bg-page", "border-t");
  });

  it("takes the critical edge after a refused save", () => {
    render(
      <SaveDock refused aria-label="Changes not saved" role="region">
        Refused
      </SaveDock>,
    );
    const dock = screen.getByRole("region", { name: "Changes not saved" });
    expect(dock).toHaveClass("border-critical-stroke");
    expect(dock).toHaveAttribute("data-refused");
  });

  it("keeps a caller's own slot name", () => {
    render(
      <SaveDock data-slot="network-save-bar" role="region" aria-label="Save">
        x
      </SaveDock>,
    );
    expect(screen.getByRole("region", { name: "Save" })).toHaveAttribute(
      "data-slot",
      "network-save-bar",
    );
  });
});
