// SPDX-License-Identifier: GPL-3.0-or-later
import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { placeThumb, segmentTrackInsetClass } from "./segment-thumb";
import { SegmentedChoice } from "./segmented-choice";

/** jsdom lays nothing out: give an element the offset box a browser would. */
function withBox(
  element: HTMLElement,
  box: { left: number; top: number; width: number; height: number },
) {
  Object.defineProperties(element, {
    offsetLeft: { configurable: true, get: () => box.left },
    offsetTop: { configurable: true, get: () => box.top },
    offsetWidth: { configurable: true, get: () => box.width },
    offsetHeight: { configurable: true, get: () => box.height },
  });
  return element;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("placeThumb", () => {
  it("stands on the item's box, inside the track's gap, placed the first time without a slide", () => {
    vi.spyOn(window, "requestAnimationFrame").mockImplementation(() => 0);
    const fill = document.createElement("span");
    const item = withBox(document.createElement("span"), {
      left: 3,
      top: 3,
      width: 80,
      height: 28,
    });
    placeThumb(fill, item);
    expect(fill.style.translate).toBe("3px 3px");
    expect(fill.style.width).toBe("80px");
    expect(fill.style.height).toBe("28px");
    expect(fill.dataset.shown).toBe("true");
    // The first placing does not slide; the next frame turns sliding on.
    expect(fill.dataset.moved).not.toBe("true");
  });

  it("slides from the box it stood on before, when told where that was", () => {
    const fill = document.createElement("span");
    const item = withBox(document.createElement("span"), {
      left: 120,
      top: 3,
      width: 60,
      height: 28,
    });
    placeThumb(fill, item, { start: 3, top: 3, width: 80, height: 28 });
    expect(fill.dataset.moved).toBe("true");
    expect(fill.style.translate).toBe("120px 3px");
    expect(fill.style.width).toBe("60px");
  });

  it("hides when nothing is chosen", () => {
    const fill = document.createElement("span");
    placeThumb(fill, null);
    expect(fill.dataset.shown).toBe("false");
  });
});

describe("the segmented choice's track", () => {
  it("holds the chosen segment's fill inside its edge, with nested corners", () => {
    render(
      <SegmentedChoice
        aria-label="Access"
        options={[
          { value: "rw", label: "Read and write" },
          { value: "ro", label: "Read only" },
        ]}
        value="ro"
        onValueChange={() => undefined}
      />,
    );
    const group = screen.getByRole("radiogroup", { name: "Access" });
    expect(group).toHaveClass(segmentTrackInsetClass);
    const thumb = group.querySelector('[data-slot="segmented-choice-thumb"]');
    expect(thumb).toHaveClass("rounded-control-thumb", "bg-selected-fill");
    expect(screen.getByRole("radio", { name: "Read only" })).toHaveClass(
      "rounded-control-thumb",
    );
  });
});
