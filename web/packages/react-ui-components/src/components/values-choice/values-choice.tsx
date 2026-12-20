// SPDX-License-Identifier: GPL-3.0-or-later
import { Toggle } from "@base-ui/react/toggle";
import { ToggleGroup } from "@base-ui/react/toggle-group";
import { CircleAlert } from "lucide-react";
import * as React from "react";
import { cn } from "../../utils";
import {
  segmentItemClass,
  segmentTrackEdgeClass,
  segmentTrackInsetClass,
  useSegmentCorners,
} from "../segmented-choice/segment-thumb";

interface ValuesChoiceOption {
  value: string;
  /** What the button shows: "Mon", "15", "Jan". Rendered as given, as text. */
  label: string;
  /** The button's name when its label is short: the whole weekday or month name. */
  name?: string;
}

/** How many buttons to a row where the space allows; fewer where it does not. */
type ValuesChoiceColumns = 6 | 7 | 10 | 12;

interface ValuesChoiceProps {
  /** The visible label over the grid: "At these minutes". It names the group. */
  label: React.ReactNode;
  /** The chosen values, in any order. */
  value: readonly string[];
  /** The values in order: the minutes of an hour, the hours of a day, the months of a year. */
  options: readonly ValuesChoiceOption[];
  /** Called with every chosen value, in the options' order. */
  onValueChange: (value: string[]) => void;
  columns?: ValuesChoiceColumns;
  /** A line under the grid, given as its description: "3 chosen". */
  note?: React.ReactNode;
  /** The message for a refused choice; marks the group invalid, under it with the critical icon. */
  error?: React.ReactNode;
  /** Unavailable: the buttons stay focusable and say so (`aria-disabled`); nothing can be changed. */
  disabled?: boolean;
  className?: string;
}

// The columns where the space allows, then fewer under the container widths a button stays 36px in.
// The grid is never wider than its buttons need (about 2.75rem each, 3.4rem for seven weekdays), so
// a minute "0" is not a 70px cell across a wide column (owner, 2026-12-19, no negative space).
const COLUMNS: Record<ValuesChoiceColumns, string> = {
  6: "max-w-[17rem] grid-cols-6 @max-[14rem]:grid-cols-4",
  7: "max-w-sm grid-cols-7 @max-[17rem]:grid-cols-5",
  10: "max-w-[29rem] grid-cols-10 @max-[24rem]:grid-cols-6",
  12: "max-w-[34rem] grid-cols-12 @max-[28rem]:grid-cols-6",
};

/**
 * A choice of several values as a grid of toggle buttons (the minutes of an hour, the weekdays), the
 * multiple-choice sibling of `DayChoice`, with its look. Each button is a toggle (`aria-pressed`) in
 * Base UI's ToggleGroup: one tab stop, Left and Right step by one, Up and Down by a row, Home and End
 * go to the first and last; Space or Enter chooses or clears the focused value.
 */
function ValuesChoice({
  label,
  value,
  options,
  onValueChange,
  columns = 7,
  note,
  error,
  disabled: unavailable = false,
  className,
}: ValuesChoiceProps) {
  const id = React.useId();
  const labelId = `${id}-label`;
  const noteId = `${id}-note`;
  const errorId = `${id}-error`;
  const itemsRef = React.useRef(new Map<string, HTMLElement>());
  const groupRef = React.useRef<HTMLDivElement>(null);
  // A value at a corner of the track takes that corner's rounding, so its fill follows the border.
  useSegmentCorners(groupRef, () => itemsRef.current.values());
  const describedBy =
    [note ? noteId : null, error ? errorId : null].filter(Boolean).join(" ") ||
    undefined;

  // The columns as laid out now; the given count where layout is not known.
  const laidOut = () => {
    const element = groupRef.current;
    const template = element
      ? String(getComputedStyle(element).gridTemplateColumns || "")
      : "";
    const count = template.split(" ").filter(Boolean).length;
    return template === "none" || count === 0 ? columns : count;
  };

  // Up, Down, Home and End are the grid's own; the group only steps through the list. Taken in the
  // capture phase so the group never also moves.
  const onKeyDownCapture = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const at = options.findIndex(
      (option) => itemsRef.current.get(option.value) === event.target,
    );
    if (at < 0 || event.altKey || event.ctrlKey || event.metaKey) {
      return;
    }
    const step: Record<string, number> = {
      ArrowUp: at - laidOut(),
      ArrowDown: at + laidOut(),
      Home: 0,
      End: options.length - 1,
    };
    const next = step[event.key];
    if (next === undefined) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    const target = options[next];
    if (target !== undefined) {
      itemsRef.current.get(target.value)?.focus();
    }
  };

  const order = (chosen: readonly string[]) =>
    options.map((o) => o.value).filter((v) => chosen.includes(v));

  return (
    <div
      data-slot="values-choice"
      className={cn("@container flex w-full min-w-0 flex-col gap-1", className)}
      // Arrow keys stop here, so an enclosing choice does not move too.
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
      <ToggleGroup
        ref={groupRef}
        multiple
        value={[...value]}
        onValueChange={(next) => {
          if (!unavailable) {
            onValueChange(order(next));
          }
        }}
        aria-labelledby={labelId}
        aria-describedby={describedBy}
        aria-invalid={error ? true : undefined}
        {...(unavailable ? { "aria-disabled": true } : null)}
        onKeyDownCapture={onKeyDownCapture}
        className={cn(
          // The values meet the track's edge with no gap, as the segments of a segmented choice do
          // (owner, 2026-12-20); a 3px gap of the track between them (less the 1px each fill reaches past its value) keeps two chosen
          // neighbours apart. Several can be chosen, so each fills itself: there is no sliding fill.
          "relative isolate grid w-full gap-0.75 rounded-control bg-muted",
          segmentTrackInsetClass,
          segmentTrackEdgeClass,
          COLUMNS[columns],
          error && "before:border-critical-stroke",
          unavailable && "before:border-border",
        )}
      >
        {options.map((option) => (
          <Toggle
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
            data-slot="values-choice-item"
            className={cn(
              segmentItemClass,
              "flex min-h-10.5 min-w-0 items-center justify-center text-sm text-foreground tabular-nums select-none",
              "transition-[background-color,color,box-shadow] duration-base ease-standard hover:bg-muted-strong",
              // Pressed is more than colour, as on DayChoice: filled, the words in the fill's ink and
              // semibold, plus aria-pressed.
              "data-pressed:bg-selected-fill data-pressed:ring-1 data-pressed:ring-selected-edge data-pressed:ring-inset data-pressed:shadow-selected data-pressed:font-semibold data-pressed:text-selected-fill-foreground data-pressed:hover:bg-selected-fill",
              unavailable &&
                "cursor-not-allowed text-subtle-foreground hover:bg-transparent data-pressed:bg-subtle-foreground data-pressed:ring-subtle-foreground data-pressed:shadow-none data-pressed:text-surface data-pressed:hover:bg-subtle-foreground",
            )}
          >
            {/* The bold copy, hidden, holds the width, so choosing a value never shifts its neighbours. */}
            <span className="inline-grid">
              <span
                aria-hidden="true"
                className="invisible col-start-1 row-start-1 font-semibold"
              >
                {option.label}
              </span>
              <span className="col-start-1 row-start-1">{option.label}</span>
            </span>
          </Toggle>
        ))}
      </ToggleGroup>
      {note ? (
        <p id={noteId} className="text-sm text-muted-foreground">
          {note}
        </p>
      ) : null}
      {error ? (
        <p
          id={errorId}
          data-slot="values-choice-error"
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

export { ValuesChoice };
export type { ValuesChoiceColumns, ValuesChoiceOption, ValuesChoiceProps };
