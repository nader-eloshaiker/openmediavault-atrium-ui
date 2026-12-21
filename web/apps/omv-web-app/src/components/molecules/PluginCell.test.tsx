// SPDX-License-Identifier: GPL-3.0-or-later
// A plugin table's shapeShifter cell: the row's value names its own kind, as OMV's cell does, and
// every kind is drawn as text, markup included (UI-2).
import type { PluginIndexColumn } from "@atrium-ui/react-api-omv/generated";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import "../../services/i18n/index.ts";
import { PluginCell } from "./PluginCell.tsx";

const column: PluginIndexColumn = {
  prop: "value",
  name: "Value",
  cell: "shapeShifter",
};
const cell = (value: unknown) =>
  render(<PluginCell column={column} row={{ value }} />);

describe("a shapeShifter cell", () => {
  it("draws a bar with the row's own words", () => {
    cell({ type: "progressBar", value: 42, text: "3.4 GiB of 8 GiB" });
    const bar = screen.getByRole("progressbar", { name: "Value" });
    expect(bar).toHaveAttribute("aria-valuenow", "42");
    expect(bar).toHaveAttribute("aria-valuetext", "3.4 GiB of 8 GiB");
  });

  it("puts a dash for an empty placeholder and words for a value not there", () => {
    const { unmount } = cell({ type: "placeholder", value: "" });
    expect(screen.getByText("-")).toBeVisible();
    unmount();
    cell({ type: "notAvailable", value: null });
    expect(screen.getByText("Not available")).toBeVisible();
  });

  it("shows markup as the characters it is, never as markup", () => {
    const { container } = cell({
      type: "html",
      value: "<b>bold</b><img src=x onerror=alert(1)>",
    });
    expect(container.querySelector("b, img")).toBeNull();
    expect(container.textContent).toBe(
      "<b>bold</b><img src=x onerror=alert(1)>",
    );
  });

  it("draws an unknown kind, or a plain value, as text", () => {
    const { unmount } = cell({ type: "sparkle", value: "seven" });
    expect(screen.getByText("seven")).toBeVisible();
    unmount();
    cell("plain words");
    expect(screen.getByText("plain words")).toBeVisible();
  });

  it("says on or off for a check, in words", () => {
    cell({ type: "checkIcon", value: true });
    expect(screen.getByText("On")).toBeVisible();
  });
});
