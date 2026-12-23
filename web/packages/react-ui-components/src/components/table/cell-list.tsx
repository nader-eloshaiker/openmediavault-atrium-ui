// SPDX-License-Identifier: GPL-3.0-or-later
import { ChevronDown } from "lucide-react";
import * as React from "react";
import { cn } from "../../utils";
import { RowControl } from "../row-link/row-link";

interface CellListProps {
  /** The lines, in reading order. Each is one item of the list. */
  items: readonly { key: string; content: React.ReactNode }[];
  /** How many lines show before the rest fold away. 2 by default. */
  shown?: number;
  /** The words of the button that shows the rest: "Show 4 more". */
  moreLabel: (hidden: number) => string;
  /** The words of the button that folds them again: "Show fewer". */
  fewerLabel: string;
  className?: string;
}

/**
 * A list in one table cell, kept to a few lines (owner, 2026-12-23: a disk with many partitions made
 * rows six lines tall). It shows the first `shown` lines and a button for the rest, which opens them
 * in place; the button says how many and states whether the rest is shown (`aria-expanded`). One line
 * more than `shown` is simply shown: a button would take its place. The button is a "RowControl", so
 * pressing it never opens the row. It is a disclosure, never link-styled: in a row that opens a page
 * the row's own link is the only link (style guide 5.2), so it has the plain button's secondary ink,
 * a neutral ground on hover, and a chevron that turns when the rest is shown.
 */
function CellList({
  items,
  shown = 2,
  moreLabel,
  fewerLabel,
  className,
}: CellListProps) {
  const [open, setOpen] = React.useState(false);
  const id = React.useId();
  const folds = items.length > shown + 1;
  const visible = folds && !open ? items.slice(0, shown) : items;
  return (
    <div
      data-slot="cell-list"
      className={cn("flex flex-col gap-0.5", className)}
    >
      <ul id={id} className="m-0 flex list-none flex-col gap-0.5 p-0">
        {visible.map((item) => (
          <li key={item.key}>{item.content}</li>
        ))}
      </ul>
      {folds ? (
        <RowControl
          render={<button type="button" />}
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen((was) => !was)}
          className={
            "-ms-1.5 inline-flex w-fit items-center gap-1 rounded-sm px-1.5 py-0.5 text-sm font-medium whitespace-nowrap " +
            "text-muted-foreground transition-colors hover:bg-muted-strong hover:text-foreground " +
            "focus-visible:outline-2 focus-visible:outline-focus-ring"
          }
        >
          {open ? fewerLabel : moreLabel(items.length - shown)}
          <ChevronDown
            aria-hidden="true"
            className="size-3.5 shrink-0 transition-transform duration-fast in-aria-expanded:rotate-180 motion-reduce:transition-none"
          />
        </RowControl>
      ) : null}
    </div>
  );
}

export { CellList };
export type { CellListProps };
