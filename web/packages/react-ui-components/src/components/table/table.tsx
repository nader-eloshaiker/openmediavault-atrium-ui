// SPDX-License-Identifier: GPL-3.0-or-later
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import * as React from "react";
import { cn } from "../../utils";
import { fitTable } from "./table-fit";

interface TableProps extends React.ComponentProps<"table"> {
  /** Loading: set while skeleton rows stand in for data, so assistive technology hears it is busy. */
  busy?: boolean;
  /** Announced while "busy", since the skeleton rows are hidden from assistive technology: "Loading disks…". */
  busyLabel?: string;
  /** Classes for the scrolling frame around the table. */
  frameClassName?: string;
  /**
   * Names the scrolling frame and makes it a focusable region, so a keyboard can scroll a wide table
   * sideways inside it: "Entries of All system messages (syslog)". Use it where columns can outgrow a
   * narrow screen.
   */
  frameLabel?: string;
}

/*
 * A table that does not fit stacks (owner, 2026-11-28: columns squeezed to a word's width help no one;
 * 2026-12-23: a table never cuts its columns off at the frame's edge). The frame measures the table
 * whenever it renders or either of them changes size ("fitTable", table-fit.ts) and chooses the first
 * layout that fits: the columns with each row's actions as buttons; the columns with the actions in
 * one menu per row ("RowActions"); or the stacked blocks. Under 40rem it always stacks. Stacked, the
 * frame carries "data-stacked" (the "stacked:" variant): the header goes and each row becomes a block,
 * its title cell at the top, an aside cell (a status) beside it, and every other cell a line under
 * them that says its column's word ("TableCell" "label") before its value. A line with no value is
 * left out. In a frame 40rem or wider the lines flow into columns, so a stacked row is never a thin
 * strip down the left of a wide card. The roles are set explicitly, since a table drawn as blocks
 * loses them in some browsers.
 */
/**
 * A data table (style guide 5.2) in its own horizontal scroll region, so a wide table never makes the
 * page scroll sideways (6, reflow). Name it with "aria-label" or a "<caption>". When its columns do not
 * fit, it stacks (above): give every cell its "label" and its "narrow" place.
 */
function Table({
  busy,
  busyLabel,
  frameClassName,
  frameLabel,
  className,
  ...props
}: TableProps) {
  const frameRef = React.useRef<HTMLDivElement>(null);
  // Every render: the rows may have changed. Before the paint, so a table that does not fit is never
  // seen cut off.
  React.useLayoutEffect(() => {
    if (frameRef.current) {
      fitTable(frameRef.current);
    }
  });
  // A change of the frame's width or of the table's size (a font arriving, a row growing). The fit
  // runs in the next frame, never inside the observer, so the observer never loops.
  React.useEffect(() => {
    const frame = frameRef.current;
    const table = frame?.querySelector(":scope > table");
    if (!frame || typeof ResizeObserver === "undefined") {
      return;
    }
    let raf = 0;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => fitTable(frame));
    });
    observer.observe(frame);
    if (table) {
      observer.observe(table);
    }
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
    };
  }, []);
  return (
    <div
      ref={frameRef}
      data-slot="table-frame"
      role={frameLabel === undefined ? undefined : "region"}
      aria-label={frameLabel}
      tabIndex={frameLabel === undefined ? undefined : 0}
      className={cn(
        // "relative" keeps absolutely placed text inside (a visually hidden label would otherwise
        // widen the page); "@container" lets a state row measure the visible width (TableStateRow).
        "@container relative w-full overflow-x-auto rounded-card surface-raised",
        frameClassName,
      )}
    >
      <span role="status" className="sr-only">
        {busy ? busyLabel : null}
      </span>
      <table
        data-slot="table"
        // The role is explicit: some browsers drop it when the table stacks as blocks.
        role="table"
        aria-busy={busy || undefined}
        className={cn(
          "w-full border-collapse text-base",
          "stacked:block",
          className,
        )}
        {...props}
      />
    </div>
  );
}

/** Header on "muted", short labels in sentence case, regular weight, secondary ink (5.2, style guide 10). */
function TableHeader({ className, ...props }: React.ComponentProps<"thead">) {
  return (
    <thead
      data-slot="table-header"
      // Stacked, every line says its column's word, so the header row goes, unless a column sorts:
      // then its sort buttons stay, in one row above the blocks.
      className={cn(
        "bg-muted",
        "stacked:hidden stacked:has-[th[aria-sort]]:block stacked:[&>tr]:flex! stacked:[&>tr]:flex-wrap stacked:[&>tr]:gap-x-5",
        className,
      )}
      {...props}
    />
  );
}

function TableBody({ className, ...props }: React.ComponentProps<"tbody">) {
  return (
    <tbody
      data-slot="table-body"
      // The role is explicit: some browsers drop it when the table stacks as blocks.
      role="rowgroup"
      className={cn("stacked:block", className)}
      {...props}
    />
  );
}

interface TableRowProps extends React.ComponentProps<"tr"> {
  /** The row is selected. The row also needs its checked checkbox: selection is never colour alone. */
  selected?: boolean;
  /** "touch": 44px, where the row is the main touch target on a narrow screen (style guide 4.2). */
  size?: "default" | "touch";
}

/**
 * Selected is the "selected" tint (3.10). No zebra stripes. Row height follows the density through
 * the cells' "py-cell-y" (foundation 5); a cell's padding is never overridden, so one disk stays apart
 * from the next (spacing rule, style guide 4.7).
 *
 * A row that opens something holds a "RowLink" in its title cell: the whole row is then the link's
 * target, fills on hover (at once, never swept) and shows the chevron at its end, with room kept
 * for it after the last cell. Any other control in the row goes in a "RowControl". A row with no
 * "RowLink" opens nothing and has no hover at all (owner, 2026-12-07).
 */
function TableRow({
  selected,
  size = "default",
  className,
  ...props
}: TableRowProps) {
  return (
    <tr
      data-slot="table-row"
      // The role is explicit: some browsers drop it when the table stacks as blocks.
      role="row"
      data-row=""
      data-selected={selected || undefined}
      data-size={size}
      className={cn(
        "border-t border-border first:border-t-0 transition-colors duration-fast ease-standard data-selected:bg-selected",
        // A row that opens something keeps room for its chevron after the last cell (src/rows.css), a
        // clear step from a button in that cell.
        "unstacked:has-[[data-slot=row-link]]:[&>:last-child]:pe-[calc(var(--density-cell-x)+2rem)]",
        "stacked:has-[[data-slot=row-link]]:pe-[calc(var(--density-cell-x)+1.5rem)]",
        "data-[size=touch]:*:h-11",
        // Stacked: the title and its aside on the first line, every other cell a line under them,
        // the row's own padding around the whole block.
        "stacked:grid stacked:grid-cols-[minmax(0,1fr)_auto] stacked:gap-x-4 stacked:gap-y-line stacked:px-cell-x stacked:py-cell-y stacked:data-[size=touch]:*:h-auto",
        // Stacked in a frame 40rem or wider: the lines flow into columns of at least 15rem, the title
        // over all of them but the last, where its aside stands (over all of them with no aside).
        "@min-[40rem]:stacked:grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] @min-[40rem]:stacked:gap-x-8",
        "@min-[40rem]:stacked:[&:not(:has(>[data-narrow=aside]))>[data-narrow=title]]:col-[1/-1]",
        className,
      )}
      {...props}
    />
  );
}

type SortDirection = "ascending" | "descending";

interface TableHeadProps extends React.ComponentProps<"th"> {
  /** Right-aligns a numeric column. */
  numeric?: boolean;
  /**
   * Makes the column sortable: "none" when sortable but not the sort column, or the direction. The
   * header becomes a button, and "aria-sort" states the direction to assistive technology.
   */
  sort?: SortDirection | "none";
  /** Called when the sort button is pressed; the caller decides the next direction. */
  onSort?: () => void;
}

function TableHead({
  numeric,
  sort,
  onSort,
  className,
  children,
  ...props
}: TableHeadProps) {
  const sortable = sort !== undefined;
  const Arrow =
    sort === "ascending"
      ? ArrowUp
      : sort === "descending"
        ? ArrowDown
        : ArrowUpDown;
  return (
    <th
      data-slot="table-head"
      // The role is explicit: some browsers drop it when the table stacks as blocks.
      role="columnheader"
      scope="col"
      aria-sort={sortable ? sort : undefined}
      className={cn(
        "px-cell-x py-head-y text-start align-middle text-sm font-normal whitespace-nowrap text-muted-foreground",
        numeric && "text-end",
        // Stacked, only a sortable column's button stays (TableHeader).
        "stacked:p-0 stacked:not-[[aria-sort]]:hidden",
        className,
      )}
      {...props}
    >
      {sortable ? (
        <button
          type="button"
          onClick={onSort}
          className={cn(
            "-mx-1 inline-flex min-h-6 items-center gap-1 rounded-sm px-1 transition-colors duration-fast hover:text-foreground",
            numeric && "flex-row-reverse",
          )}
        >
          {children}
          <Arrow
            aria-hidden="true"
            className={cn(
              "size-3.5",
              sort === "none" && "text-subtle-foreground",
            )}
          />
        </button>
      ) : (
        children
      )}
    </th>
  );
}

/** Where a cell goes when its table stacks ("Table"). */
type TableCellNarrow = "title" | "aside" | "line" | "hidden";

interface TableCellProps extends React.ComponentProps<"td"> {
  /** Right-aligned, tabular figures (5.2). */
  numeric?: boolean;
  /** Identifiers: device paths, UUIDs, addresses (4.1). */
  mono?: boolean;
  /**
   * One line in the columns: a value that reads wrong broken (a device name, a size, a state). The
   * table stacks before it squeezes it ("Table"). A numeric cell never wraps either.
   */
  nowrap?: boolean;
  /**
   * The column's word, said before the value when the table stacks: the same word as its header.
   * Leave it out for a line that reads on its own (a row's actions).
   */
  label?: React.ReactNode;
  /**
   * Where the cell goes when the table stacks: "title" (the row's name, at the top), "aside" (a
   * status, beside the title), "line" (the default: a line under them, after its "label") or "hidden"
   * (said elsewhere in the row, or of no use on a narrow screen).
   */
  narrow?: TableCellNarrow;
}

/**
 * A cell. A second line inside it (a block under the first: a disk's serial under its model) sits a
 * line step under the first, so the lines of one cell read as one thing (style guide 4.7).
 */
function TableCell({
  numeric,
  mono,
  nowrap,
  label,
  narrow = "line",
  className,
  children,
  ...props
}: TableCellProps) {
  const labelled = narrow === "line" && label !== undefined && label !== null;
  return (
    <td
      data-slot="table-cell"
      data-narrow={narrow}
      // The role is explicit: some browsers drop it when the table stacks as blocks.
      role="cell"
      className={cn(
        "px-cell-x py-cell-y align-middle [&>*+*]:mt-line [&>[data-slot=table-cell-value]>*+*]:mt-line",
        numeric && "text-end tabular-nums unstacked:whitespace-nowrap",
        nowrap && "unstacked:whitespace-nowrap",
        mono && "font-mono text-sm",
        // Stacked: the row holds the padding; a line with no value, or an empty cell, is left out.
        "stacked:block stacked:p-0 stacked:text-start stacked:has-[>[data-slot=table-cell-value]:empty]:hidden stacked:empty:hidden",
        narrow === "title" &&
          "stacked:col-start-1 stacked:row-start-1 stacked:mb-[calc(var(--space-pair)-var(--space-line))] @min-[40rem]:stacked:col-[1/-2]",
        narrow === "aside" &&
          "stacked:col-start-2 stacked:row-start-1 stacked:justify-self-end @min-[40rem]:stacked:col-[-2/-1]",
        narrow === "line" && "stacked:col-span-2",
        // In columns (TableRow): a labelled line takes one column, a line of its own (actions) the row.
        narrow === "line" &&
          (labelled
            ? "@min-[40rem]:stacked:col-span-1"
            : "@min-[40rem]:stacked:col-[1/-1]"),
        // The label sits on the value's first baseline. A value that starts with a drawing (a pool's
        // disks, a meter, an icon before its words) has no baseline of its own, and a box's synthetic
        // one is its bottom edge, so there the label aligns with the value's top instead.
        labelled &&
          "stacked:grid stacked:grid-cols-[minmax(0,7.5rem)_minmax(0,1fr)] stacked:items-baseline stacked:gap-x-3",
        labelled &&
          "stacked:has-[>[data-slot=table-cell-value]_:is(svg,img):first-child]:items-start",
        narrow === "hidden" && "stacked:hidden",
        className,
      )}
      {...props}
    >
      {labelled ? (
        <span
          data-slot="table-cell-label"
          className={cn(
            // The sans face even in a mono cell: the word is the column's, not the value's. Stacked,
            // it sits on the value's first baseline, or level with the top of a drawing.
            "hidden font-sans text-sm text-muted-foreground",
            "stacked:block",
          )}
        >
          {label}
        </span>
      ) : null}
      {labelled ? (
        <span
          data-slot="table-cell-value"
          // Wide, the cell's own content; stacked, one block in the value column, where a long value
          // with no space (an image name, a path) breaks at the column's edge rather than run past it.
          className="contents stacked:block stacked:min-w-0 stacked:[overflow-wrap:anywhere]"
        >
          {children}
        </span>
      ) : (
        children
      )}
    </td>
  );
}

/**
 * Content as wide as the frame's visible part counts for nothing while the frame measures the table
 * ("fitTable"): it is the frame's width, not the columns'.
 */
const SPANNING = "[[data-measuring]_&]:w-0!";

/** A row that spans the table, for the empty, filtered-empty and error states (5.9). */
function TableStateRow({
  colSpan,
  children,
}: {
  colSpan: number;
  children: React.ReactNode;
}) {
  return (
    <tr data-slot="table-state-row" className={"stacked:block"}>
      <td colSpan={colSpan} className={"stacked:block"}>
        {/* As wide as the frame's visible part, and held there while the table scrolls sideways,
            so an empty or error state is never centred off-screen on a wide table. */}
        <div className={cn("sticky start-0 w-[100cqw]", SPANNING)}>
          {children}
        </div>
      </td>
    </tr>
  );
}

interface TableGroupRowProps {
  /** The number of columns the heading spans: all of them. */
  colSpan: number;
  /** The group's words, e.g. "Mirror, 2 disks". */
  heading: React.ReactNode;
  /** A second line under the heading, e.g. the group's protection sentence. */
  description?: React.ReactNode;
  /** The header cell's id, for cells that name it with "headers". */
  id?: string;
  /** Classes for the row. */
  className?: string;
}

/**
 * A heading row inside a table body, spanning its columns, for rows that belong together (a pool's
 * disk groups). Put each group in its own "TableBody" with this row first: the heading is a row-group
 * header ("scope="rowgroup""), so assistive technology reads every row of the body with its group.
 */
function TableGroupRow({
  colSpan,
  heading,
  description,
  id,
  className,
}: TableGroupRowProps) {
  return (
    <tr
      data-slot="table-group-row"
      className={cn(
        // A line between groups, none under the header: the first body's group row opens the table.
        "border-t border-border [tbody:first-of-type>&]:border-t-0",
        "stacked:block stacked:*:block",
        className,
      )}
    >
      <th
        scope="rowgroup"
        colSpan={colSpan}
        id={id}
        className="p-0 text-start align-bottom font-regular"
      >
        {/* As TableStateRow's content: as wide as the frame's visible part and held there while the
            table scrolls sideways, so the heading wraps in view instead of running off a wide table. */}
        <div
          className={cn(
            "sticky start-0 flex w-[100cqw] flex-col gap-0.5 px-cell-x pt-3 pb-1.5",
            SPANNING,
          )}
        >
          <span className="text-base font-semibold text-foreground [overflow-wrap:anywhere]">
            {heading}
          </span>
          {description ? (
            <span className="text-sm text-muted-foreground [overflow-wrap:anywhere]">
              {description}
            </span>
          ) : null}
        </div>
      </th>
    </tr>
  );
}

/** Placeholder rows of the real height while the first page loads (5.2). Hidden from assistive tech. */
function TableSkeletonRows({
  rows = 5,
  columns,
}: {
  rows?: number;
  columns: number;
}) {
  return (
    <>
      {Array.from({ length: rows }, (_, row) => (
        <tr
          key={`skeleton-${String(row)}`}
          data-slot="table-skeleton-row"
          aria-hidden="true"
          className={cn(
            "border-t border-border first:border-t-0",
            "stacked:flex stacked:flex-col stacked:gap-y-line stacked:px-cell-x stacked:py-cell-y",
          )}
        >
          {Array.from({ length: columns }, (_, column) => (
            <td
              key={`skeleton-${String(column)}`}
              className={cn(
                "px-cell-x py-cell-y",
                "stacked:block stacked:p-0",
                // Stacked, three lines stand for a row.
                column > 2 && "stacked:hidden",
              )}
            >
              <div
                className={cn(
                  "h-[1lh] rounded-sm bg-muted-strong bg-clip-content py-[calc((1lh-0.75rem)/2)]",
                  column === 0 ? "w-2/3" : "w-1/2",
                )}
              />
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}

/**
 * The bar above a table: search, filters, and the actions that apply to the selection. Put
 * destructive actions apart, at the end, with `className="ms-auto"` on their group (5.2). It belongs
 * to its table alone: put the two in a `PairStack`, a pair step apart (style guide 4.7).
 */
function TableToolbar({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="table-toolbar"
      role="toolbar"
      className={cn("flex flex-wrap items-center gap-2", className)}
      {...props}
    />
  );
}

/**
 * When a table that is not live was last read, so a stale table never looks current (5.2). It sits
 * with its table in a `PairStack` (style guide 4.7). The words
 * and the time come from the caller ("Last refreshed 12:04"); `action` is a refresh control.
 */
function TableLastRefreshed({
  action,
  className,
  children,
  ...props
}: React.ComponentProps<"div"> & { action?: React.ReactNode }) {
  return (
    <div
      data-slot="table-last-refreshed"
      className={cn(
        "flex items-center gap-2 text-xs text-muted-foreground tabular-nums",
        className,
      )}
      {...props}
    >
      <span>{children}</span>
      {action}
    </div>
  );
}

export {
  Table,
  TableBody,
  TableCell,
  TableGroupRow,
  TableHead,
  TableHeader,
  TableLastRefreshed,
  TableRow,
  TableSkeletonRows,
  TableStateRow,
  TableToolbar,
};
export type {
  SortDirection,
  TableCellNarrow,
  TableCellProps,
  TableGroupRowProps,
  TableHeadProps,
  TableProps,
  TableRowProps,
};
