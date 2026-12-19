// SPDX-License-Identifier: GPL-3.0-or-later
import * as React from "react";

// The fill under the chosen item of a segmented choice, a day choice or a row of page tabs. The track
// holds its items with a small even gap all round (`segmentTrackInsetClass`, 3px; owner, 2026-12-19:
// "the selection should have a gap between it and the container border", replacing the edge-to-edge
// rule of 2026-12-16), and the fill's corners nest inside the track's (`rounded-control-thumb`). It
// is placed on the chosen item's box and slides to the next one on the standard curve (foundation
// 7.2), across rows too in a grid; placed at once the first time and when the layout changes.
// Unavailable (the group's `data-disabled`, or `data-unavailable` for a group that stays focusable),
// it stays filled, in the disabled ink, so the chosen one still reads as chosen. Reduced motion:
// every duration is 0, so it simply moves. The track must be positioned (`relative`): the thumb is
// placed from each item's offset box, which starts inside the track's edge, as the layer does.
// The layer the thumb moves in: the track's padding box, clipped. Between a resize and the next
// placing the thumb can stand where the chosen item was; clipped, it never widens the page. The
// items' focus rings are drawn by the items, outside this layer, so they stay whole.
export const segmentThumbLayerClass =
  "pointer-events-none absolute inset-0 z-0 overflow-hidden rounded-control-inner";

/** The track's even inset: the gap between its edge and the chosen item's fill. */
export const segmentTrackInsetClass = "p-0.75";

export const segmentThumbClass =
  "absolute start-0 top-0 rounded-control-thumb bg-selected-fill " +
  "data-[shown=false]:opacity-0 data-[moved=true]:transition-[translate,width,height,background-color] data-[moved=true]:duration-base data-[moved=true]:ease-standard " +
  "in-data-disabled:bg-subtle-foreground in-data-unavailable:bg-subtle-foreground";

/** Where a thumb stands: its box inside the track, in the track's own direction. */
interface ThumbBox {
  start: number;
  top: number;
  width: number;
  height: number;
}

/** The chosen item's box, measured from the track's starting edge (the right one in RTL). */
export function thumbBoxOf(item: HTMLElement): ThumbBox {
  const rtl = getComputedStyle(item).direction === "rtl";
  const start = rtl
    ? (item.offsetParent?.clientWidth ?? 0) - item.offsetLeft - item.offsetWidth
    : item.offsetLeft;
  return {
    start,
    top: item.offsetTop,
    width: item.offsetWidth,
    height: item.offsetHeight,
  };
}

function setBox(fill: HTMLElement, box: ThumbBox) {
  const rtl = getComputedStyle(fill).direction === "rtl";
  fill.style.width = `${String(box.width)}px`;
  fill.style.height = `${String(box.height)}px`;
  fill.style.translate = `${String(rtl ? -box.start : box.start)}px ${String(box.top)}px`;
}

/**
 * Puts the fill on `item`, or hides it when nothing is chosen. The first placing is without a slide
 * unless `from` says where the fill stood before (a bar drawn again on another page): it then
 * starts there and slides. From the next frame on, every move slides.
 */
export function placeThumb(
  fill: HTMLElement,
  item: HTMLElement | null | undefined,
  from?: ThumbBox,
) {
  if (!item) {
    fill.dataset.shown = "false";
    fill.dataset.moved = "false";
    return;
  }
  const box = thumbBoxOf(item);
  if (fill.dataset.moved !== "true" && from !== undefined) {
    setBox(fill, from);
    fill.dataset.shown = "true";
    // Read the layout, so the start box is drawn before the move that slides away from it.
    void fill.offsetWidth;
    fill.dataset.moved = "true";
  }
  setBox(fill, box);
  fill.dataset.shown = "true";
  if (fill.dataset.moved !== "true") {
    // Placed without a slide; from the next frame on, it slides.
    requestAnimationFrame(() => {
      fill.dataset.moved = "true";
    });
  }
}

/** Keeps the fill on the chosen segment: on a new choice, a new layout, and any resize. */
export function useSegmentThumb(
  track: React.RefObject<HTMLDivElement | null>,
  thumb: React.RefObject<HTMLSpanElement | null>,
  items: React.RefObject<Map<string, HTMLElement>>,
  value: string | null,
  layout: string,
) {
  const lastLayoutRef = React.useRef(layout);
  const place = React.useCallback(() => {
    const fill = thumb.current;
    if (!fill) {
      return;
    }
    placeThumb(fill, value === null ? undefined : items.current.get(value));
  }, [thumb, items, value]);

  React.useLayoutEffect(() => {
    if (lastLayoutRef.current !== layout && thumb.current) {
      lastLayoutRef.current = layout;
      thumb.current.dataset.moved = "false";
    }
    place();
  }, [place, layout, thumb]);

  React.useLayoutEffect(() => {
    const inner = track.current;
    if (typeof ResizeObserver === "undefined" || !inner) {
      return undefined;
    }
    const observer = new ResizeObserver(() => place());
    observer.observe(inner);
    return () => observer.disconnect();
  }, [track, place]);
}

export type { ThumbBox };
