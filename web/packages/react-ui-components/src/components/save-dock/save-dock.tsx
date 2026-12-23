// SPDX-License-Identifier: GPL-3.0-or-later
import type * as React from "react";
import { cn } from "../../utils";

interface SaveDockProps extends React.ComponentProps<"div"> {
  /** The last save was refused or failed: the dock's edge takes the critical stroke. */
  refused?: boolean;
}

/**
 * Where a page's unsaved changes wait to be saved: the count, what changed, Cancel and the save
 * button (owner, 2026-12-20: the bar "gets lost with the content of the page as you scroll").
 *
 * Two parts, so it never reads as one more card of the page:
 *   - the tray: a band of the page ground along the foot of the view, with a hairline on top. The
 *     page scrolls under it and is hidden there, so no field or label shows round the dock.
 *   - the dock: in the theme opposite to the page's (`data-theme="inverse"`): a dark panel on the
 *     light page, a light panel on the dark page, with the control edge and the floating shadow. So
 *     it stands apart from everything on the page in both themes (owner, 2026-12-20: always dark
 *     was "awesome in light mode but useless in dark mode").
 *
 * It arrives once on the settle curve. The props go to the dock, which carries the region's name.
 */
function SaveDock({
  refused = false,
  className,
  children,
  ...props
}: SaveDockProps) {
  return (
    <div
      data-slot="save-dock-tray"
      className="sticky bottom-0 z-10 -mx-2 animate-slot-in border-t border-border bg-page px-2 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]"
    >
      <div
        data-slot="save-dock"
        data-refused={refused || undefined}
        {...props}
        data-theme="inverse"
        className={cn(
          "flex flex-col gap-3 rounded-card border bg-surface px-4 py-3 text-foreground shadow-floating",
          refused ? "border-critical-stroke" : "border-border-control",
          className,
        )}
      >
        {children}
      </div>
    </div>
  );
}

export { SaveDock };
export type { SaveDockProps };
