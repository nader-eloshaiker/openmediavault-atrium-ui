// SPDX-License-Identifier: GPL-3.0-or-later
import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  markSegmentCorners,
  placeThumb,
  segmentTrackInsetClass,
} from "./segment-thumb";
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
  it("stands on the item's box, flush with the track's edge, placed the first time without a slide", () => {
    vi.spyOn(window, "requestAnimationFrame").mockImplementation(() => 0);
    const fill = document.createElement("span");
    const item = withBox(document.createElement("span"), {
      left: 3,
      top: 3,
      width: 80,
      height: 28,
    });
    placeThumb(fill, item);
    expect(fill.style.insetInlineStart).toBe("3px");
    expect(fill.style.top).toBe("3px");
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
    expect(fill.style.insetInlineStart).toBe("120px");
    expect(fill.style.width).toBe("60px");
  });

  it("stands in shares of its layer, so a narrower track narrows it at once", () => {
    const layer = document.createElement("span");
    Object.defineProperties(layer, {
      clientWidth: { configurable: true, get: () => 200 },
      clientHeight: { configurable: true, get: () => 40 },
    });
    const fill = document.createElement("span");
    layer.append(fill);
    const item = withBox(document.createElement("span"), {
      left: 100,
      top: 4,
      width: 50,
      height: 32,
    });
    placeThumb(fill, item);
    expect(fill.style.insetInlineStart).toBe("50%");
    expect(fill.style.width).toBe("25%");
    expect(fill.style.top).toBe("10%");
    expect(fill.style.height).toBe("80%");
  });

  it("adds the offset of a positioned group between the item and the track (the rail's foot)", () => {
    const track = document.createElement("div");
    const layer = document.createElement("span");
    const fill = document.createElement("span");
    const group = withBox(document.createElement("ul"), {
      left: 0,
      top: 600,
      width: 72,
      height: 70,
    });
    const item = withBox(document.createElement("a"), {
      left: 0,
      top: 16,
      width: 72,
      height: 60,
    });
    layer.append(fill);
    group.append(item);
    track.append(layer, group);
    Object.defineProperty(layer, "offsetParent", { get: () => track });
    Object.defineProperty(item, "offsetParent", { get: () => group });
    Object.defineProperty(group, "offsetParent", { get: () => track });
    placeThumb(fill, item);
    expect(fill.style.top).toBe("616px");
  });

  it("hides when nothing is chosen", () => {
    const fill = document.createElement("span");
    placeThumb(fill, null);
    expect(fill.dataset.shown).toBe("false");
  });
});

describe("the segmented choice's track", () => {
  it("lets the chosen segment's fill meet its edge, with no gap", () => {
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
    expect(thumb).toHaveClass("bg-selected-fill", "ring-1", "shadow-selected");
    // The track does not clip, so a segment's focus ring is drawn outside it, as on a button.
    expect(group).not.toHaveClass("overflow-hidden");
    expect(screen.getByRole("radio", { name: "Read only" })).toHaveClass(
      "focus-visible:z-10",
    );
  });
});

describe("markSegmentCorners", () => {
  function box(
    el: HTMLElement,
    left: number,
    top: number,
    width: number,
    height: number,
  ) {
    Object.defineProperties(el, {
      offsetLeft: { value: left },
      offsetTop: { value: top },
      offsetWidth: { value: width },
      offsetHeight: { value: height },
    });
  }

  it("marks only the corners of the track an item touches, in a grid of two rows", () => {
    const track = document.createElement("div");
    track.style.padding = "1px";
    Object.defineProperties(track, {
      clientWidth: { value: 202 },
      clientHeight: { value: 82 },
    });
    document.body.append(track);
    const cells = Array.from({ length: 6 }, () =>
      document.createElement("span"),
    );
    // Two rows of three, 1px of room all round.
    cells.forEach((cell, i) =>
      box(
        cell,
        1 + (i % 3) * 67,
        1 + Math.floor(i / 3) * 40,
        i % 3 === 2 ? 66 : 67,
        40,
      ),
    );
    markSegmentCorners(track, cells);
    expect(cells.map((cell) => cell.dataset.segmentCorners)).toEqual([
      "tl",
      undefined,
      "tr",
      "bl",
      undefined,
      "br",
    ]);
    track.remove();
  });
});
