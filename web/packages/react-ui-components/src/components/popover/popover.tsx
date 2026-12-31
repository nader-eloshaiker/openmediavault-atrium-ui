// SPDX-License-Identifier: GPL-3.0-or-later
import { Popover as BasePopover } from "@base-ui/react/popover";
import type * as React from "react";
import { cn } from "../../utils";
import { floatingListClass } from "../menu/item-class";

/**
 * A small panel that opens from a control and holds a few words and actions about it, on Base UI's
 * Popover: focus moves into it, Escape and a press outside close it, and focus goes back to the
 * control. Not a menu (a list of actions on one object) and not a dialog (it never blocks the page).
 */
const Popover = BasePopover.Root;

/** The control that opens the panel. Pass `render` to use a component of your own. */
const PopoverTrigger = BasePopover.Trigger;

/** The panel's heading, which names it for assistive technology. */
function PopoverTitle({
  className,
  ...props
}: React.ComponentProps<typeof BasePopover.Title>) {
  return (
    <BasePopover.Title
      data-slot="popover-title"
      className={cn("text-base font-semibold text-foreground", className)}
      {...props}
    />
  );
}

/** The open panel, on the popover surface, under the control and aligned to its end by default. */
function PopoverContent({
  className,
  align = "end",
  children,
  ...props
}: React.ComponentProps<typeof BasePopover.Popup> & {
  align?: "start" | "center" | "end";
}) {
  return (
    <BasePopover.Portal>
      <BasePopover.Positioner
        sideOffset={6}
        align={align}
        className="z-50 outline-hidden"
      >
        <BasePopover.Popup
          data-slot="popover-content"
          className={cn(
            floatingListClass,
            "flex w-[min(22rem,calc(100vw-1rem))] flex-col gap-3 p-4",
            className,
          )}
          {...props}
        >
          {children}
        </BasePopover.Popup>
      </BasePopover.Positioner>
    </BasePopover.Portal>
  );
}

export { Popover, PopoverContent, PopoverTitle, PopoverTrigger };
