// SPDX-License-Identifier: GPL-3.0-or-later
import type * as React from "react";
import { useEntrance } from "./use-entrance";

/*
 * A page's entrance (owner, 2026-12-29; visual foundation 7.2): when a page opens, its blocks come in
 * one after another, from transparent, a little soft and lower, to sharp and in place. The motion is
 * css-ui-style `src/page-enter.css`, keyed on `data-entering`; this file decides when a container
 * wears it. `Page` uses it for its header and sections; `Entrance` is the same for any other
 * container of blocks (the dashboard).
 *
 * An event, so it plays once per opening: the attribute is set when the container mounts, or when
 * `opening` changes, and removed when the entrance is over. A refetch, a poll or a re-render sets
 * nothing, so data that arrives later simply shows, and a figure that changes never moves the block it
 * is in. Under reduced motion (the system's, the "Animations" preference or a reduced scope) it is
 * never set.
 */

interface EntranceProps extends React.ComponentProps<"div"> {
  /**
   * What was opened. A new value plays the entrance again: give the page's path when one component
   * stays mounted across several pages. Left out, it plays once, when the container mounts.
   */
  opening?: React.Key | null;
}

/**
 * A container whose direct children enter one after another when it opens, the eighth and after
 * together. For blocks outside a `Page` (the dashboard); a `Page` does this itself. Lay the children
 * out with `className`, as with any `div`.
 */
function Entrance({ opening, ...props }: EntranceProps) {
  const entering = useEntrance(opening);
  return (
    <div
      data-slot="entrance"
      data-entering={entering ? "" : undefined}
      {...props}
    />
  );
}

export { Entrance };
export type { EntranceProps };
