// SPDX-License-Identifier: GPL-3.0-or-later
import * as React from "react";

// The fill under the chosen item of a segmented choice, a day choice, a values choice, a row of
// page tabs or the quick filters. The fill meets the track's edge: no gap between it and the border
// (owner, 2026-12-20: "I really want there to be no gap", for all group selectors; this replaces
// the inset of 2026-12-19). It has no corners of its own (`rounded-none`): the layer clips it to
// the track's rounded edge, so at the two ends it follows the border. It is placed on the chosen
// item's box and slides to the next one on the standard curve (foundation 7.2), across rows too in
// a grid; placed at once the first time and when the layout changes. Unavailable (the group's
// `data-disabled`, or `data-unavailable` for a group that stays focusable), it stays filled with
// the neutral raised ground and no Racing blue, so the chosen one still reads as chosen but nothing
// looks lit (owner, 2026-12-24). Reduced motion: every duration is 0, so it
// simply moves. The track must be positioned (`relative`): the thumb is placed from each item's
// offset box, which starts inside the track's edge, as the layer does.
//
// The edge is not a CSS border: the track draws it under the fill (`segmentTrackEdgeClass`, a
// `::before` ring) and keeps 1px of room for it (`segmentTrackInsetClass`). The fill reaches 1px
// past its item (`ring-1` in the fill's colour), so where it sits it covers the edge: the chosen item
// is one solid shape with no grey line over it (owner, 2026-12-20).
//
// The track does not clip, so an item's focus ring is drawn outside it, as on a button (owner,
// 2026-12-20). An item that touches a corner of the track takes that corner's rounding
// (`markSegmentCorners`, `data-segment-corners`), so its hover or pressed fill follows the border
// as the chosen fill does.
//
// The layer the thumb moves in: the track's padding box. It does not clip, so the chosen item's glow
// reaches past the track's edge (owner, 2026-12-20); the thumb takes the corners of the item it
// stands on (`placeThumb`), so its fill still follows the track's rounded border. The items' focus
// rings are drawn by the items, above this layer, so they stay whole.
export const segmentThumbLayerClass =
  "pointer-events-none absolute inset-0 z-0";

/** The track's 1px of room for its edge, which the chosen item's fill covers. */
export const segmentTrackInsetClass = "p-px";

/**
 * The track's edge, drawn under the fill as a `::before` ring (the control edge, 3:1 on every ground).
 * A state recolours it with `before:border-*` (`aria-invalid:before:border-critical-stroke`).
 */
export const segmentTrackEdgeClass =
  "before:pointer-events-none before:absolute before:inset-0 before:rounded-control before:border before:border-input";

// The edge is drawn inside the fill (ring-inset): the items stand above the layer, so a hovered
// neighbour's background would cover an edge drawn outside it.
export const segmentThumbClass =
  "absolute start-0 top-0 bg-selected-fill ring-1 ring-selected-edge ring-inset shadow-selected " +
  "data-[shown=false]:opacity-0 data-[moved=true]:transition-[inset-inline-start,top,width,height,background-color,border-radius] data-[moved=true]:duration-base data-[moved=true]:ease-standard " +
  "in-data-disabled:bg-muted-strong in-data-disabled:ring-border in-data-disabled:shadow-none in-data-unavailable:bg-muted-strong in-data-unavailable:ring-border in-data-unavailable:shadow-none";

/** Classes for an item of a group selector: above the layer, and its focus ring above its neighbours. */
export const segmentItemClass = "relative z-[1] focus-visible:z-10";

/**
 * Marks each item with the track corners it touches (`data-segment-corners`: `tl`, `tr`, `bl`, `br`),
 * so the stylesheet rounds just those corners to the track's. Read from the layout, so it holds in
 * a row, a stack and a grid of any number of rows. The items' offset parent must be the track.
 */
export function markSegmentCorners(
  track: HTMLElement,
  items: Iterable<HTMLElement>,
) {
  const style = getComputedStyle(track);
  const top = Number.parseFloat(style.paddingTop) || 0;
  const left = Number.parseFloat(style.paddingLeft) || 0;
  const bottom =
    track.clientHeight - (Number.parseFloat(style.paddingBottom) || 0);
  const right =
    track.clientWidth - (Number.parseFloat(style.paddingRight) || 0);
  for (const item of items) {
    const atTop = item.offsetTop <= top + 0.5;
    const atBottom = item.offsetTop + item.offsetHeight >= bottom - 0.5;
    const atLeft = item.offsetLeft <= left + 0.5;
    const atRight = item.offsetLeft + item.offsetWidth >= right - 0.5;
    const corners = [
      atTop && atLeft ? "tl" : "",
      atTop && atRight ? "tr" : "",
      atBottom && atLeft ? "bl" : "",
      atBottom && atRight ? "br" : "",
    ].filter(Boolean);
    if (corners.length > 0) {
      item.dataset.segmentCorners = corners.join(" ");
    } else {
      delete item.dataset.segmentCorners;
    }
  }
}

/** Keeps the corner marks right on every layout change of the track. */
export function useSegmentCorners(
  track: React.RefObject<HTMLElement | null>,
  items: () => Iterable<HTMLElement>,
) {
  const itemsRef = React.useRef(items);
  React.useLayoutEffect(() => {
    itemsRef.current = items;
    const element = track.current;
    if (element) {
      markSegmentCorners(element, itemsRef.current());
    }
  });
  React.useLayoutEffect(() => {
    const element = track.current;
    if (typeof ResizeObserver === "undefined" || !element) {
      return undefined;
    }
    const observer = new ResizeObserver(() =>
      markSegmentCorners(element, itemsRef.current()),
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [track]);
}

/** Where a thumb stands: its box inside the track, in the track's own direction. */
interface ThumbBox {
  start: number;
  top: number;
  width: number;
  height: number;
}

/**
 * The chosen item's box, measured from the track's starting edge (the right one in RTL). `track` is
 * the element the thumb's layer is placed in; an item inside a positioned group of its own (the
 * rail's foot) adds that group's offset, so the thumb lands on the item and not at the group's top.
 */
export function thumbBoxOf(
  item: HTMLElement,
  track?: Element | null,
): ThumbBox {
  let left = item.offsetLeft;
  let top = item.offsetTop;
  let parent = item.offsetParent;
  while (
    track &&
    parent instanceof HTMLElement &&
    parent !== track &&
    track.contains(parent)
  ) {
    left += parent.offsetLeft;
    top += parent.offsetTop;
    parent = parent.offsetParent;
  }
  const rtl = getComputedStyle(item).direction === "rtl";
  const start = rtl
    ? (parent?.clientWidth ?? 0) - left - item.offsetWidth
    : left;
  return {
    start,
    top,
    width: item.offsetWidth,
    height: item.offsetHeight,
  };
}

/**
 * Where the item touches the track's edge, the fill reaches over the track's 1px of room for its edge
 * (segmentTrackInsetClass), so the fill's own edge stands on the track's: one line, 1px on every side,
 * not the track's grey line with the fill's line inside it. Toward a neighbour it stays in the item.
 */
function reachTrackEdge(fill: HTMLElement, box: ThumbBox): ThumbBox {
  const layer = fill.parentElement;
  const across = layer?.clientWidth ?? 0;
  const down = layer?.clientHeight ?? 0;
  if (across <= 0 || down <= 0) {
    return box;
  }
  const room = 1.5;
  let { start, top, width, height } = box;
  if (start > 0 && start <= room) {
    width += start;
    start = 0;
  }
  if (top > 0 && top <= room) {
    height += top;
    top = 0;
  }
  const endGap = across - (start + width);
  if (endGap > 0 && endGap <= room) {
    width += endGap;
  }
  const bottomGap = down - (top + height);
  if (bottomGap > 0 && bottomGap <= room) {
    height += bottomGap;
  }
  return { start, top, width, height };
}

/**
 * Writes the box as shares of the layer the fill stands in, not as pixels. When the track narrows
 * (a window made smaller), the fill narrows with it at once, in the same layout, so it never stands
 * outside the track: nothing clips it (its glow shows past the edge), and a fill left at its old
 * pixel place would make the page scroll sideways until the resize was seen. Pixels only when the
 * layer has no size yet.
 */
function setBox(fill: HTMLElement, box: ThumbBox) {
  const layer = fill.parentElement;
  const across = layer?.clientWidth ?? 0;
  const down = layer?.clientHeight ?? 0;
  const share = (value: number, of: number) =>
    of > 0 ? `${String((value / of) * 100)}%` : `${String(value)}px`;
  fill.style.insetInlineStart = share(box.start, across);
  fill.style.top = share(box.top, down);
  fill.style.width = share(box.width, across);
  fill.style.height = share(box.height, down);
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
  const box = reachTrackEdge(
    fill,
    thumbBoxOf(item, fill.parentElement?.offsetParent),
  );
  // The corners of the item it stands on (markSegmentCorners): rounded where the item touches a
  // corner of the track, square elsewhere, so the fill follows the border with no clip.
  const corners =
    item.dataset.segmentCorners ??
    item.querySelector<HTMLElement>("[data-segment-corners]")?.dataset
      .segmentCorners;
  if (corners) {
    fill.dataset.segmentCorners = corners;
  } else {
    delete fill.dataset.segmentCorners;
  }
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

interface SegmentThumbOptions {
  /**
   * Round the items and the fill where they touch a corner of the track (`markSegmentCorners`).
   * Default `true`, for a group selector inside a bordered track. `false` where every item has its
   * own shape that must hold at the ends too: the rail's discs are circles at the top and the foot
   * as everywhere else (owner, 2026-12-29: the current disc must match the hover's round shape).
   */
  corners?: boolean;
}

/** Keeps the fill on the chosen segment: on a new choice, a new layout, and any resize. */
export function useSegmentThumb(
  track: React.RefObject<HTMLDivElement | null>,
  thumb: React.RefObject<HTMLSpanElement | null>,
  items: React.RefObject<Map<string, HTMLElement>>,
  value: string | null,
  layout: string,
  { corners = true }: SegmentThumbOptions = {},
) {
  useSegmentCorners(track, () => (corners ? items.current.values() : []));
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

/**
 * Brings the current item of a bar that scrolls sideways (a phone) into view: the page tabs, the
 * section bar.
 */
export function keepInView(
  scroller: HTMLElement,
  item: HTMLElement,
  /** Room at the start that an item pinned there covers (the section bar's home). */
  startInset = 0,
  /**
   * Where the row may come to rest: the scroll positions at which an item starts just after the
   * pinned one, so no cut-off piece of a word stands beside it. The nearest one that still shows the
   * item is taken.
   */
  stops: readonly number[] = [],
) {
  if (scroller.scrollWidth <= scroller.clientWidth) {
    return;
  }
  const margin = 12;
  const before = margin + startInset;
  const box = thumbBoxOf(item);
  const rtl = getComputedStyle(scroller).direction === "rtl";
  // From the starting edge, whatever the direction (scrollLeft is 0 or negative in RTL).
  const shown = rtl ? -scroller.scrollLeft : scroller.scrollLeft;
  let next = shown;
  if (box.start - before < shown) {
    next = Math.max(0, box.start - before);
  } else if (box.start + box.width + margin > shown + scroller.clientWidth) {
    next = box.start + box.width + margin - scroller.clientWidth;
  }
  if (next !== shown && stops.length > 0) {
    const fits = (stop: number) =>
      stop <= box.start - startInset &&
      stop + scroller.clientWidth >= box.start + box.width;
    const ahead = next > shown;
    const chosen = stops
      .filter(fits)
      .filter((stop) => (ahead ? stop >= next : stop <= next))
      .sort((a, b) => (ahead ? a - b : b - a))[0];
    if (chosen !== undefined) {
      next = Math.max(0, chosen);
    }
  }
  if (next !== shown) {
    const reduced = window.matchMedia?.(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    scroller.scrollTo({
      left: rtl ? -next : next,
      behavior: reduced ? "auto" : "smooth",
    });
  }
}

export type { ThumbBox };
