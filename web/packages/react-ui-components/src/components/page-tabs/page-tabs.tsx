// SPDX-License-Identifier: GPL-3.0-or-later
import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import * as React from "react";
import { cn } from "../../utils";
import {
  placeThumb,
  segmentThumbClass,
  segmentThumbLayerClass,
  segmentTrackInsetClass,
  type ThumbBox,
  thumbBoxOf,
} from "../segmented-choice/segment-thumb";

/**
 * Where each bar's fill last stood, by the bar's name, and when. A view that is its own route draws
 * its bar again, so the new bar starts its fill where the old one left it and slides to the new tab.
 * Kept in memory for a moment only (never stored): a bar opened later from elsewhere just shows.
 */
const lastPlaced = new Map<string, { box: ThumbBox; at: number }>();
const SLIDE_WINDOW_MS = 1000;

/** Brings the current tab into the bar's view when the bar scrolls sideways (a phone). */
function keepInView(scroller: HTMLElement, item: HTMLElement) {
  if (scroller.scrollWidth <= scroller.clientWidth) {
    return;
  }
  const margin = 12;
  const box = thumbBoxOf(item);
  const rtl = getComputedStyle(scroller).direction === "rtl";
  // From the starting edge, whatever the direction (scrollLeft is 0 or negative in RTL).
  const shown = rtl ? -scroller.scrollLeft : scroller.scrollLeft;
  let next = shown;
  if (box.start - margin < shown) {
    next = Math.max(0, box.start - margin);
  } else if (box.start + box.width + margin > shown + scroller.clientWidth) {
    next = box.start + box.width + margin - scroller.clientWidth;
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

/**
 * Sub-navigation between the views of one page, each its own address (the Services page's SMB/CIFS,
 * NFS and SSH). Links, not ARIA tabs: each view is a route, so the browser's back button, a new tab
 * and a bookmark all work, and the current one says so with `aria-current="page"`.
 *
 * Drawn as a segmented choice (owner, 2026-12-19): one track, the current tab filled and held inside
 * the track's edge with a small gap, the fill sliding from the old tab to the new one (at once under
 * reduced motion). Where the tabs do not fit (a phone) the row scrolls sideways and keeps the
 * current tab in view; it never wraps.
 */
function PageTabs({
  className,
  children,
  ...props
}: React.ComponentProps<"nav"> & { "aria-label": string }) {
  const name = props["aria-label"];
  const scrollerRef = React.useRef<HTMLDivElement>(null);
  const trackRef = React.useRef<HTMLUListElement>(null);
  const thumbRef = React.useRef<HTMLSpanElement>(null);
  const currentRef = React.useRef<HTMLElement | null>(null);

  const place = React.useCallback(
    (from?: ThumbBox) => {
      const fill = thumbRef.current;
      const track = trackRef.current;
      if (!fill || !track) {
        return;
      }
      const item = track.querySelector<HTMLElement>(
        '[data-slot="page-tab"] > [aria-current="page"]',
      );
      placeThumb(fill, item, from);
      if (item) {
        lastPlaced.set(name, { box: thumbBoxOf(item), at: Date.now() });
      }
      if (item && item !== currentRef.current && scrollerRef.current) {
        keepInView(scrollerRef.current, item);
      }
      currentRef.current = item;
    },
    [name],
  );

  // On the first drawing, slide from where this bar's fill stood a moment ago, if it did.
  React.useLayoutEffect(() => {
    const last = lastPlaced.get(name);
    place(
      last !== undefined && Date.now() - last.at < SLIDE_WINDOW_MS
        ? last.box
        : undefined,
    );
    return () => {
      const item = currentRef.current;
      if (item?.isConnected) {
        lastPlaced.set(name, { box: thumbBoxOf(item), at: Date.now() });
      } else {
        const kept = lastPlaced.get(name);
        if (kept) {
          lastPlaced.set(name, { ...kept, at: Date.now() });
        }
      }
    };
  }, [name, place]);

  // Every drawing after: the current tab may have changed.
  React.useLayoutEffect(() => {
    place();
  });

  React.useLayoutEffect(() => {
    const track = trackRef.current;
    if (typeof ResizeObserver === "undefined" || !track) {
      return undefined;
    }
    const observer = new ResizeObserver(() => place());
    observer.observe(track);
    return () => observer.disconnect();
  }, [place]);

  return (
    <nav
      data-slot="page-tabs"
      className={cn("flex min-w-0", className)}
      {...props}
    >
      <div
        ref={scrollerRef}
        data-slot="page-tabs-track"
        className="max-w-full overflow-x-auto overscroll-x-contain rounded-control border border-input bg-muted [scrollbar-width:none]"
      >
        <ul
          ref={trackRef}
          className={cn("relative isolate flex w-max", segmentTrackInsetClass)}
        >
          <span aria-hidden="true" className={segmentThumbLayerClass}>
            <span
              ref={thumbRef}
              data-slot="page-tabs-thumb"
              data-shown="false"
              className={segmentThumbClass}
            />
          </span>
          {children}
        </ul>
      </div>
    </nav>
  );
}

interface PageTabProps extends useRender.ComponentProps<"a"> {
  /** This view is the one shown: filled (the sliding thumb), in the fill's ink, semibold. */
  current?: boolean;
}

// A segment of the bar: the small control height of the density inside the track's gap, the label
// in the secondary ink until it is the current one, which takes the fill's ink and semibold over the
// thumb. Hover is the neutral step. The focus ring is drawn inside the tab, since the track scrolls
// and would clip one drawn outside.
const tabClass =
  "relative z-[1] flex min-h-control-sm items-center rounded-control-thumb px-3.5 py-0.5 text-base whitespace-nowrap text-muted-foreground " +
  "transition-[background-color,color] duration-base ease-standard hover:bg-muted-strong hover:text-foreground " +
  "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus-ring " +
  "aria-[current=page]:font-semibold aria-[current=page]:text-selected-fill-foreground aria-[current=page]:hover:bg-transparent aria-[current=page]:hover:text-selected-fill-foreground";

/** One view. Renders an `<a>`; pass `render` to use the router's link. */
function PageTab({
  current = false,
  render,
  className,
  children,
  ...props
}: PageTabProps) {
  const element = useRender({
    defaultTagName: "a",
    render,
    props: mergeProps<"a">(
      {
        "aria-current": current ? "page" : undefined,
        className: cn(tabClass, className),
        // The label twice in one cell: the semibold copy, hidden, holds the width, so the current
        // tab never shifts its neighbours.
        children: (
          <span className="inline-grid">
            <span
              aria-hidden="true"
              className="invisible col-start-1 row-start-1 font-semibold"
            >
              {children}
            </span>
            <span className="col-start-1 row-start-1">{children}</span>
          </span>
        ),
      },
      props,
    ),
  });
  return (
    <li data-slot="page-tab" className="flex">
      {element}
    </li>
  );
}

export { PageTab, PageTabs };
export type { PageTabProps };
