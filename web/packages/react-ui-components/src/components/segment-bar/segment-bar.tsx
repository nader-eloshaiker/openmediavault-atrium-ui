// SPDX-License-Identifier: GPL-3.0-or-later
import { Meter } from "@base-ui/react/meter";
import { cva } from "class-variance-authority";
import * as React from "react";
import { cn } from "../../utils";
import type { CapacityThreshold } from "../capacity-meter/capacity-meter";
import { StatusLabel } from "../status/status";

/**
 * The four sizes a bar is drawn at: a row of a map or list, a table cell, a narrow table column, a
 * page of its own.
 */
type SegmentBarSizeName = "row" | "cell" | "narrow" | "page";

/**
 * Each size is one fixed width, so the same value and the same mark sit at the same place on every
 * row of a list or table: `row` 198px, `cell` 148px, `narrow` 60px, `page` 636px. Narrower columns
 * scale the bar down.
 */
const SEGMENT_BAR_WIDTHS: Readonly<Record<SegmentBarSizeName, number>> = {
  row: 198,
  cell: 148,
  narrow: 60,
  page: 636,
};

/** The smallest fill drawn for a value above 0, so 1 % still shows. */
const MIN_FILL_PX = 4;

interface SegmentBarProps extends Omit<
  React.ComponentProps<"div">,
  "children" | "aria-label"
> {
  /** The meter's accessible name: "Data drive: space used". */
  "aria-label": string;
  /** How much of the whole is used, in percent (FileSystemMgmt.getList `percentage`). Clamped to 0 to 100. */
  value: number;
  /**
   * The warning level, in percent (FileSystemMgmt.getList `usagewarnthreshold`), drawn as a thin
   * tick across the track at its exact value. Leave it out (or pass null) when none is set; OMV's 0
   * means "never warn".
   */
  mark?: number | null;
  /**
   * The mark's value, formatted by the caller: "85 %" in a row, "Warning at 85 %" on a page. Written
   * above the tick in a row and on a page; a cell or a narrow column has no room, so there it is the
   * tick's tooltip, and the meter's words (`valueText`) carry it for everyone.
   */
  markLabel?: React.ReactNode;
  /**
   * Set when the mark is crossed: the status label beside the figures and, only then, the used part
   * past the mark (the whole used part when no mark is set) in the status stroke (style guide 5.6). A
   * cell or a narrow column has no room for the label: the table row it sits in shows it, beside the
   * row's name.
   */
  threshold?: CapacityThreshold;
  /** The meter's text alternative, the whole reading in words: "62 % used, 1.4 TiB free of 3.6 TiB." */
  valueText: string;
  /**
   * The figures, formatted by the caller, always shown (style guide 5.6). Beside the bar in a cell
   * and under it in a row: "62 %, 1.4 TiB free"; a `<strong>` inside is set in the body ink. Beside
   * the headline on a page: "1.4 TiB free of 3.6 TiB".
   */
  figures: React.ReactNode;
  /** The page size's headline above the bar: "62 % used". Ignored at the other sizes. */
  headline?: React.ReactNode;
  /** The page size's line under the bar: where the warning level is, for one. */
  note?: React.ReactNode;
  /**
   * One continuous bar at every size, each size one fixed width.
   * `row`: a row of a map or a list, 198px wide, the figures under it.
   * `cell`: a table cell, 148px wide, the figures beside it, under it when the column is narrow.
   * `narrow`: under a name in a narrow table column, 60px wide, the figures beside it.
   * `page`: the file system's own page, 636px wide under a headline.
   */
  size?: SegmentBarSizeName;
}

const rootClass = cva("flex min-w-0", {
  variants: {
    size: {
      row: "flex-col items-start gap-1.5",
      cell: "flex-row flex-wrap items-center gap-x-2.5 gap-y-1",
      narrow: "flex-row flex-wrap items-center gap-x-2 gap-y-1",
      page: "flex-col items-start gap-2",
    },
  },
  defaultVariants: { size: "row" },
});

// Room above the bar for the mark's value, when it is written; room for the tick's reach always.
const barClass = cva("relative block max-w-full flex-none", {
  variants: {
    size: { row: "py-1", cell: "py-1", narrow: "py-1", page: "py-1.5" },
    marked: { true: "", false: "" },
  },
  compoundVariants: [
    { size: "row", marked: true, className: "pt-5" },
    { size: "page", marked: true, className: "pt-7" },
  ],
});

// Filled, never outlined (style guide 5.6), as the capacity meter: one rounded track in the
// `usage-empty` slate and one fill in the usage blue.
const trackClass = cva("relative block w-full rounded-full bg-usage-empty", {
  variants: {
    size: { row: "h-2", cell: "h-2", narrow: "h-1.5", page: "h-3" },
  },
});

// The fill glides to a new reading; nothing moves on load, and reduced motion lands it at once (the
// glide duration is 0 there).
const fillClass = cva(
  "absolute inset-y-0 start-0 block rounded-full transition-[width] duration-glide ease-standard",
  {
    variants: {
      tone: {
        usage: "bg-usage",
        warning: "bg-warning-stroke",
        critical: "bg-critical-stroke",
      },
    },
    defaultVariants: { tone: "usage" },
  },
);

// The used part past a crossed mark: the status stroke, square where it meets the blue.
const overClass = cva(
  "absolute inset-y-0 block rounded-e-full transition-[width] duration-glide ease-standard",
  {
    variants: {
      tone: {
        warning: "bg-warning-stroke",
        critical: "bg-critical-stroke",
      },
    },
  },
);

// The warning level: a thin tick in the body ink across the track, reaching past it a little.
const tickClass = cva(
  "absolute block w-0.5 -translate-x-1/2 rounded-full bg-foreground rtl:translate-x-1/2",
  {
    variants: {
      size: {
        row: "-inset-y-1",
        cell: "-inset-y-1",
        narrow: "-inset-y-1",
        page: "-inset-y-1.5",
      },
    },
  },
);

const markClass = cva(
  "absolute top-0 -translate-x-1/2 whitespace-nowrap text-muted-foreground tabular-nums rtl:translate-x-1/2",
  {
    variants: {
      size: {
        row: "text-xs leading-4",
        cell: "text-xs leading-4",
        narrow: "text-xs leading-4",
        page: "text-caption leading-5",
      },
    },
  },
);

const figuresClass = cva(
  "text-muted-foreground tabular-nums [&_strong]:font-semibold [&_strong]:text-foreground",
  {
    variants: {
      size: {
        row: "text-xs leading-4",
        cell: "text-caption whitespace-nowrap",
        narrow: "text-caption whitespace-nowrap",
        page: "text-body",
      },
    },
  },
);

const percent = (n: number) => `${String(Math.round(n * 100) / 100)}%`;

/**
 * The status label. It fades in over the base duration only when a new reading brings it; when the
 * page opens with it, it is simply there (style guide 10, rule 19).
 */
function ThresholdWord({
  threshold,
  arrived,
}: {
  threshold: CapacityThreshold;
  arrived: boolean;
}) {
  return (
    <span
      data-slot="segment-bar-threshold"
      className={cn("inline-flex", arrived && "animate-fade-in")}
    >
      <StatusLabel status={threshold.status}>{threshold.label}</StatusLabel>
    </span>
  );
}

/**
 * Space used, read at a glance (owner, 2026-12-23: the twenty segments of 2026-11-27 had no meaning
 * to the reader): one rounded track and one fill in the usage blue, as the capacity meter draws it,
 * with the warning level as a thin tick across the track. Each size has one fixed width, so the same
 * value and the same mark sit at the same place on every row of a list or table. A value above 0
 * always shows a few pixels of fill. A `meter` with its value, range, name and text alternative, on
 * Base UI's Meter; the figures are always written beside it. Only with a status word does the used
 * part past the mark take the status colour. A new reading glides the fill; nothing moves on load.
 */
function SegmentBar({
  value,
  mark = null,
  markLabel,
  threshold,
  valueText,
  figures,
  headline,
  note,
  size = "row",
  className,
  "aria-label": ariaLabel,
  ...props
}: SegmentBarProps) {
  const used = Math.min(100, Math.max(0, value));
  const level = mark === null ? null : Math.min(100, Math.max(0, mark));
  const width = SEGMENT_BAR_WIDTHS[size];
  // A cell and a narrow column have no room for the mark's value: the tick alone, with its tooltip.
  const showMark =
    markLabel !== undefined &&
    level !== null &&
    (size === "row" || size === "page");
  const tone = threshold?.status ?? "usage";
  const crossed = threshold !== undefined;
  // Past a crossed mark, the part beyond it in the status stroke; with no mark, the whole fill.
  const over =
    crossed && level !== null && used > level
      ? { from: level, to: used, tone: threshold.status }
      : null;
  const [initialStatus] = React.useState(threshold?.status);
  const statusWord = threshold ? (
    <ThresholdWord
      threshold={threshold}
      arrived={threshold.status !== initialStatus}
    />
  ) : null;
  const tickTitle =
    typeof markLabel === "string" || typeof markLabel === "number"
      ? String(markLabel)
      : undefined;

  const bar = (
    <Meter.Root
      value={used}
      min={0}
      max={100}
      getAriaValueText={() => valueText}
      aria-label={ariaLabel}
      // Base UI appends a hidden "x" span for a meter with no text of its own; this one renders its
      // own children so the accessibility tree carries only the name, the value and the words.
      render={(meterProps) => (
        <span
          {...meterProps}
          data-slot="segment-bar-segments"
          className={barClass({ size, marked: showMark })}
          // One fixed width per size, scaled down only where the column is narrower.
          style={{ width: `${String(width)}px` }}
        >
          {showMark && level !== null ? (
            <span
              aria-hidden="true"
              data-slot="segment-bar-mark"
              className={markClass({ size })}
              style={{ insetInlineStart: percent(level) }}
            >
              {markLabel}
            </span>
          ) : null}
          <span
            aria-hidden="true"
            data-slot="segment-bar-track"
            className={trackClass({ size })}
          >
            {used > 0 ? (
              <span
                data-part="used"
                className={fillClass({
                  tone: crossed && level === null ? tone : "usage",
                })}
                style={{
                  width: `max(${percent(used)}, ${String(MIN_FILL_PX)}px)`,
                }}
              />
            ) : null}
            {over === null ? null : (
              <span
                data-part="over"
                className={overClass({ tone: over.tone })}
                style={{
                  insetInlineStart: percent(over.from),
                  width: percent(over.to - over.from),
                }}
              />
            )}
            {level === null ? null : (
              <span
                data-part="mark"
                title={tickTitle}
                className={tickClass({ size })}
                style={{ insetInlineStart: percent(level) }}
              />
            )}
          </span>
        </span>
      )}
    />
  );

  if (size === "page") {
    return (
      <div
        data-slot="segment-bar"
        data-size={size}
        className={cn(rootClass({ size }), className)}
        {...props}
      >
        <p className="m-0 mb-1 flex flex-wrap items-baseline gap-x-3.5 gap-y-1">
          {headline === undefined ? null : (
            <span className="text-figure font-semibold text-foreground tabular-nums">
              {headline}
            </span>
          )}
          <span className={figuresClass({ size })}>{figures}</span>
          {statusWord}
        </p>
        {bar}
        {note === undefined ? null : (
          <p className="m-0 text-caption text-muted-foreground">{note}</p>
        )}
      </div>
    );
  }
  return (
    <div
      data-slot="segment-bar"
      data-size={size}
      className={cn(rootClass({ size }), className)}
      {...props}
    >
      {bar}
      <span className={figuresClass({ size })}>{figures}</span>
      {size === "row" ? statusWord : null}
    </div>
  );
}

export { SegmentBar };
export type { SegmentBarProps, SegmentBarSizeName };
