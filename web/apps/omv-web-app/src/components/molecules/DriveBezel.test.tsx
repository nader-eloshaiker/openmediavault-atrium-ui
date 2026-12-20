// SPDX-License-Identifier: GPL-3.0-or-later
// The sign-in card's drive casing: decorative round the card, and its activity light blinks once for
// each key typed (a new element each time, so the blink plays again).
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DriveBezel } from "./DriveBezel.tsx";

describe("DriveBezel", () => {
  it("keeps the card readable and the casing out of the accessibility tree", () => {
    const { container } = render(
      <DriveBezel activity={0}>
        <p>card</p>
      </DriveBezel>,
    );
    expect(screen.getByText("card")).toBeVisible();
    const bezel = container.querySelector("[data-slot=sign-in-bezel]");
    const decorative = [...(bezel?.children ?? [])].filter(
      (el) => el.textContent !== "card",
    );
    expect(decorative.length).toBeGreaterThan(0);
    for (const el of decorative) {
      expect(el).toHaveAttribute("aria-hidden", "true");
    }
  });

  it("lights the activity light for each key, as a new blink", () => {
    const { container, rerender } = render(
      <DriveBezel activity={0}>card</DriveBezel>,
    );
    const led = () => container.querySelector("[data-slot=drive-led]");
    expect(led()).not.toHaveAttribute("data-active");
    rerender(<DriveBezel activity={1}>card</DriveBezel>);
    const first = led();
    expect(first).toHaveAttribute("data-active");
    rerender(<DriveBezel activity={2}>card</DriveBezel>);
    expect(led()).toHaveAttribute("data-active");
    expect(led()).not.toBe(first);
  });
});
