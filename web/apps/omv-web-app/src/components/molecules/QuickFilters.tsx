// SPDX-License-Identifier: GPL-3.0-or-later
// A list's quick filters (rethink 4.6; redesign-shares 2): the few states people filter by, as words
// with their counts. A radio group with one tab stop: the arrow keys move and choose, Home and End go
// to the ends. Drawn as a segmented choice (owner, 2026-12-19): one track, the chosen filter filled,
// flush with the track's edge (owner, 2026-12-20: no gap), and the fill slides from the last
// choice to the new one (at once under reduced motion). The chosen one is also semibold and `aria-checked`, so it is
// never colour alone; the count is plain text after the word, never a badge, and a filter for a
// problem keeps its status icon before the word while it counts any.
//
// The filters stay one row. Where they do not fit (a phone), the row scrolls sideways and the last
// filter is cut at the edge, so it is plain there is more; it never wraps to leave one filter alone
// on a second line. The chosen filter is kept in view (focus does it for the keyboard; a click or a
// reset scrolls it in). The focus ring is drawn outside the filter, as on a button: the scroller
// keeps 4px of room for it.
import {
  placeThumb,
  segmentItemClass,
  segmentThumbClass,
  segmentThumbLayerClass,
  segmentTrackEdgeClass,
  segmentTrackInsetClass,
  StatusIcon,
  useSegmentCorners,
} from "@atrium-ui/react-ui-components";
import { useLayoutEffect, useRef, type KeyboardEvent } from "react";
import { filterKeyTarget } from "../../shell/filterKeyTarget.ts";

export interface QuickFilterOption<V extends string> {
  value: V;
  label: string;
  count: number;
  /** A filter for a problem state: its status icon before the word, while its count is not 0. */
  status?: "critical" | "warning";
}

export function QuickFilters<V extends string>({
  label,
  value,
  options,
  onChange,
}: {
  /** The group's accessible name: "Show". */
  label: string;
  value: V;
  options: readonly QuickFilterOption<V>[];
  onChange: (value: V) => void;
}) {
  const buttonsRef = useRef<(HTMLButtonElement | null)[]>([]);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const thumbRef = useRef<HTMLSpanElement>(null);
  const chosenIndex = options.findIndex((option) => option.value === value);
  // A filter at an end of the row takes the track's rounding there, so its hover follows the border.
  useSegmentCorners(trackRef, () =>
    buttonsRef.current.filter((button) => button !== null),
  );

  // The fill follows the chosen filter, and the row scrolls to show it.
  useLayoutEffect(() => {
    const fill = thumbRef.current;
    const item = buttonsRef.current[chosenIndex];
    if (fill) {
      placeThumb(fill, item);
    }
    const scroller = scrollerRef.current;
    if (item && scroller && scroller.scrollWidth > scroller.clientWidth) {
      const left = item.offsetLeft;
      const right = left + item.offsetWidth;
      if (left < scroller.scrollLeft) {
        scroller.scrollLeft = left;
      } else if (right > scroller.scrollLeft + scroller.clientWidth) {
        scroller.scrollLeft = right - scroller.clientWidth;
      }
    }
  }, [chosenIndex, options]);

  // A new width (a font arriving, a count growing) moves the chosen filter: the fill follows.
  useLayoutEffect(() => {
    const track = trackRef.current;
    if (typeof ResizeObserver === "undefined" || !track) {
      return undefined;
    }
    const observer = new ResizeObserver(() => {
      const fill = thumbRef.current;
      if (fill) {
        placeThumb(fill, buttonsRef.current[chosenIndex]);
      }
    });
    observer.observe(track);
    return () => observer.disconnect();
  }, [chosenIndex]);

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const rtl = event.currentTarget.closest("[dir=rtl]") !== null;
    const target = filterKeyTarget(event.key, i, options.length, rtl);
    const option = target === null ? undefined : options[target];
    if (target === null || option === undefined) {
      return;
    }
    event.preventDefault();
    onChange(option.value);
    buttonsRef.current[target]?.focus();
  };
  return (
    // The scroller keeps 4px of room all round, so a filter's focus ring, drawn outside it as on a
    // button, is not cut where the row scrolls. The track inside it carries the ground and edge.
    <div
      ref={scrollerRef}
      data-slot="quick-filters"
      className="-m-1 max-w-[calc(100%+0.5rem)] flex-none overflow-x-auto overscroll-x-contain p-1 [scrollbar-width:none]"
    >
      <div
        ref={trackRef}
        role="radiogroup"
        aria-label={label}
        className={`relative isolate flex w-max items-stretch rounded-control bg-muted ${segmentTrackInsetClass} ${segmentTrackEdgeClass}`}
      >
        <span aria-hidden="true" className={segmentThumbLayerClass}>
          <span
            ref={thumbRef}
            data-slot="quick-filters-thumb"
            data-shown="false"
            className={segmentThumbClass}
          />
        </span>
        {options.map((option, i) => {
          const chosen = option.value === value;
          return (
            <button
              key={option.value}
              ref={(el) => {
                buttonsRef.current[i] = el;
              }}
              type="button"
              role="radio"
              aria-checked={chosen}
              tabIndex={chosen ? 0 : -1}
              onClick={() => onChange(option.value)}
              onKeyDown={(event) => onKeyDown(event, i)}
              className={
                `${segmentItemClass} inline-flex min-h-7.5 flex-none cursor-pointer items-center gap-1.5 px-2.5 text-sm whitespace-nowrap transition-[background-color,color] duration-base ease-standard ` +
                (chosen
                  ? "font-semibold text-selected-fill-foreground"
                  : "text-muted-foreground hover:bg-muted-strong hover:text-foreground")
              }
            >
              {option.status !== undefined && option.count > 0 ? (
                <StatusIcon status={option.status} className="size-4" />
              ) : null}
              {/* A semibold copy of the words, as an invisible line of no height, holds the width, so
                  choosing never shifts the row. A pseudo-element, so it is no part of the text. */}
              <span
                data-label={option.label}
                className="flex flex-col after:invisible after:h-0 after:overflow-hidden after:font-semibold after:content-[attr(data-label)]"
              >
                {option.label}
              </span>
              <span
                className={
                  "font-regular tabular-nums " +
                  (chosen
                    ? "text-selected-fill-foreground"
                    : "text-muted-foreground")
                }
              >
                {option.count}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
