// SPDX-License-Identifier: GPL-3.0-or-later
import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";
import { CircleAlert } from "lucide-react";
import * as React from "react";
import { cn } from "../../utils";
import {
  segmentItemClass,
  segmentThumbClass,
  segmentThumbLayerClass,
  segmentTrackEdgeClass,
  segmentTrackInsetClass,
  useSegmentThumb,
} from "../segmented-choice/segment-thumb";

interface DayChoiceOption {
  value: string;
  /** What the button shows: "Mon", "14". Rendered as given, as text. */
  label: string;
  /** The button's name when its label is short: the whole weekday name. */
  name?: string;
}

interface DayChoiceProps {
  /** The visible label over the grid: "On", "On day". */
  label: React.ReactNode;
  /** The chosen day's value; no button is checked when no option has it. */
  value: string;
  /** The days in order: seven weekdays, or the days of a month. */
  options: readonly DayChoiceOption[];
  onValueChange: (value: string) => void;
  /** A line under the grid, given as its description. */
  note?: React.ReactNode;
  /** The message for a refused day; marks the group invalid, under it with the critical icon. */
  error?: React.ReactNode;
  /**
   * Unavailable: the buttons stay focusable and say so (`aria-disabled`); nothing can be changed.
   */
  disabled?: boolean;
  className?: string;
}

/**
 * A choice of one day as a grid of buttons, seven to a row: the weekdays in one row, the days of a
 * month like a month's page with no month named. Where seven do not fit (under 17rem), five to a row. Radio semantics on Base UI's RadioGroup: one tab
 * stop, Left and Right step by a day, Up and Down by a row, Home and End go to the first and last.
 */
function DayChoice({
  label,
  value,
  options,
  onValueChange,
  note,
  error,
  disabled: unavailable = false,
  className,
}: DayChoiceProps) {
  const id = React.useId();
  const labelId = `${id}-label`;
  const noteId = `${id}-note`;
  const errorId = `${id}-error`;
  const itemsRef = React.useRef(new Map<string, HTMLElement>());
  const describedBy =
    [note ? noteId : null, error ? errorId : null].filter(Boolean).join(" ") ||
    undefined;

  const groupRef = React.useRef<HTMLDivElement>(null);
  const thumbRef = React.useRef<HTMLSpanElement>(null);
  // The chosen day is filled, flush with the track's edge, and the fill slides to the next choice,
  // across rows too, as on the segmented choice (owner, 2026-12-19).
  useSegmentThumb(groupRef, thumbRef, itemsRef, value, "grid");
  // The columns as laid out now: seven, or five in a narrow space. Seven where layout is not known.
  const columns = () => {
    const element = groupRef.current;
    const template = element
      ? String(getComputedStyle(element).gridTemplateColumns || "")
      : "";
    const count = template.split(" ").filter(Boolean).length;
    return template === "none" || count === 0 ? 7 : count;
  };

  const go = (index: number) => {
    const target = options[Math.max(0, Math.min(options.length - 1, index))];
    if (target === undefined) {
      return;
    }
    itemsRef.current.get(target.value)?.focus();
    if (!unavailable && target.value !== value) {
      onValueChange(target.value);
    }
  };

  // Up, Down, Home and End are the grid's own; Base UI's group only steps through the list. Taken in
  // the capture phase so the group never also moves, and kept from an enclosing radio group.
  const onKeyDownCapture = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const at = options.findIndex(
      (option) => itemsRef.current.get(option.value) === event.target,
    );
    if (at < 0 || event.altKey || event.ctrlKey || event.metaKey) {
      return;
    }
    const step: Record<string, number> = {
      ArrowUp: at - columns(),
      ArrowDown: at + columns(),
      Home: 0,
      End: options.length - 1,
    };
    const next = step[event.key];
    if (next === undefined) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    if (next >= 0 && next < options.length) {
      go(next);
    }
  };

  return (
    <div
      data-slot="day-choice"
      className={cn("@container flex w-full min-w-0 flex-col gap-1", className)}
      // Left and Right are the group's; they stop here so an enclosing When choice does not move too.
      onKeyDown={(event) => {
        if (event.key.startsWith("Arrow")) {
          event.stopPropagation();
        }
      }}
    >
      <p
        id={labelId}
        className={cn(
          "text-base font-medium text-foreground",
          unavailable && "text-muted-foreground",
        )}
      >
        {label}
      </p>
      <RadioGroup
        ref={groupRef}
        value={value}
        onValueChange={(next) => {
          if (typeof next === "string") {
            onValueChange(next);
          }
        }}
        readOnly={unavailable}
        aria-labelledby={labelId}
        aria-describedby={describedBy}
        aria-invalid={error ? true : undefined}
        {...(unavailable ? { "aria-disabled": true } : null)}
        data-unavailable={unavailable || undefined}
        onKeyDownCapture={onKeyDownCapture}
        className={cn(
          // Seven equal columns across the width it is given, up to 24rem. A day is never under 36px,
          // so seven need 17rem; in less (320px, a radio's indent) five, the working week over the weekend.
          // The days meet the track's edge with no gap, as the segments of a segmented choice do.
          "relative isolate grid w-full max-w-sm grid-cols-7 rounded-control bg-muted @max-[17rem]:grid-cols-5",
          segmentTrackInsetClass,
          segmentTrackEdgeClass,
          error && "before:border-critical-stroke",
          unavailable && "before:border-border",
        )}
      >
        <span aria-hidden="true" className={segmentThumbLayerClass}>
          <span
            ref={thumbRef}
            data-slot="day-choice-thumb"
            data-shown="false"
            className={segmentThumbClass}
          />
        </span>
        {options.map((option) => (
          <Radio.Root
            key={option.value}
            value={option.value}
            aria-label={option.name}
            {...(unavailable ? { "aria-disabled": true } : null)}
            ref={(element: HTMLElement | null) => {
              if (element) {
                itemsRef.current.set(option.value, element);
              } else {
                itemsRef.current.delete(option.value);
              }
            }}
            data-slot="day-choice-item"
            className={cn(
              segmentItemClass,
              "flex min-h-10.5 min-w-0 items-center justify-center text-base text-foreground tabular-nums select-none",
              "transition-[background-color,color] duration-base ease-standard hover:bg-muted-strong",
              // Checked is more than colour, as on the segmented choice: the fill under it (the
              // thumb), the words in the fill's ink and semibold, plus aria-checked.
              "data-checked:font-semibold data-checked:text-selected-fill-foreground data-checked:hover:bg-transparent",
              unavailable &&
                "cursor-not-allowed text-subtle-foreground hover:bg-transparent data-checked:text-muted-foreground",
            )}
          >
            {/* The bold copy, hidden, holds the width, so choosing a day never shifts its neighbours. */}
            <span className="inline-grid">
              <span
                aria-hidden="true"
                className="invisible col-start-1 row-start-1 font-semibold"
              >
                {option.label}
              </span>
              <span className="col-start-1 row-start-1">{option.label}</span>
            </span>
          </Radio.Root>
        ))}
      </RadioGroup>
      {note ? (
        <p id={noteId} className="text-sm text-muted-foreground">
          {note}
        </p>
      ) : null}
      {error ? (
        <p
          id={errorId}
          data-slot="day-choice-error"
          className="flex items-start gap-1.5 text-sm text-critical-label"
        >
          <CircleAlert
            aria-hidden="true"
            className="mt-0.5 size-3.5 shrink-0 text-critical-stroke"
          />
          <span>{error}</span>
        </p>
      ) : null}
    </div>
  );
}

export { DayChoice };
export type { DayChoiceOption, DayChoiceProps };
