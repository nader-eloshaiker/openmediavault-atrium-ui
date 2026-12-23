// SPDX-License-Identifier: GPL-3.0-or-later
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
 * pressing it never opens the row.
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
          className="w-fit rounded-sm text-sm whitespace-nowrap text-link underline underline-offset-2 hover:no-underline"
        >
          {open ? fewerLabel : moreLabel(items.length - shown)}
        </RowControl>
      ) : null}
    </div>
  );
}

export { CellList };
export type { CellListProps };
