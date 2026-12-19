// SPDX-License-Identifier: GPL-3.0-or-later
import * as React from "react";

// The fill under the chosen segment of a segmented choice or a day choice (owner, 2026-12-16: filled,
// edge to edge, sliding). It is placed on the chosen segment's box and slides to the next one on the
// standard curve (foundation 7.2), across rows too in a grid; placed at once the first time and when
// the layout changes. Unavailable (the group's `data-disabled`, or `data-unavailable` for a group that
// stays focusable), it stays filled, in the disabled ink, so the chosen one still reads as chosen.
// Reduced motion: every duration is 0, so it simply moves. The track must be positioned (`relative`):
// the thumb is placed from each segment's offset box.
// The layer the thumb moves in: the track's padding box, clipped. Between a resize and the next
// placing the thumb can stand where the chosen segment was; clipped, it never widens the page. The
// segments' focus rings are drawn by the segments, outside this layer, so they stay whole.
export const segmentThumbLayerClass =
  "pointer-events-none absolute inset-0 z-0 overflow-hidden rounded-control-inner";

export const segmentThumbClass =
  "absolute start-0 top-0 rounded-control-inner bg-selected-fill " +
  "data-[shown=false]:opacity-0 data-[moved=true]:transition-[translate,width,height,background-color] data-[moved=true]:duration-base data-[moved=true]:ease-standard " +
  "in-data-disabled:bg-subtle-foreground in-data-unavailable:bg-subtle-foreground";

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
    const item = value === null ? undefined : items.current.get(value);
    if (!item) {
      fill.dataset.shown = "false";
      fill.dataset.moved = "false";
      return;
    }
    const rtl = getComputedStyle(item).direction === "rtl";
    const start = rtl
      ? (item.offsetParent?.clientWidth ?? 0) -
        item.offsetLeft -
        item.offsetWidth
      : item.offsetLeft;
    fill.style.width = `${String(item.offsetWidth)}px`;
    fill.style.height = `${String(item.offsetHeight)}px`;
    fill.style.translate = `${String(rtl ? -start : start)}px ${String(item.offsetTop)}px`;
    fill.dataset.shown = "true";
    if (fill.dataset.moved !== "true") {
      // Placed without a slide; from the next frame on, it slides.
      requestAnimationFrame(() => {
        fill.dataset.moved = "true";
      });
    }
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
