// SPDX-License-Identifier: GPL-3.0-or-later
import { Ellipsis } from "lucide-react";
import * as React from "react";
import { cn } from "../../utils";
import { Button, IconButton } from "../button/button";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "../menu/menu";
import { RowControl } from "../row-link/row-link";

/** One thing a row's object can do. */
interface RowAction {
  /** Unique in the row. */
  id: string;
  /** The words on its button and in the menu: "Replace…". */
  label: React.ReactNode;
  /**
   * The accessible name, when the words alone do not say which object it acts on: "Replace sdb in
   * tank". It starts with the words shown (WCAG 2.5.3).
   */
  name?: string;
  /**
   * Called when it is chosen, with the control that stays on screen: the button, or the menu's
   * trigger once the menu has closed. A dialog it opens gives the focus back to that control.
   */
  onSelect: (opener: HTMLButtonElement) => void;
}

interface RowActionsProps {
  actions: readonly RowAction[];
  /** The menu's accessible name, used when the actions are one menu: "Actions for sdb". */
  menuLabel: string;
  className?: string;
}

/**
 * The actions of one table row (owner, 2026-12-23): neutral buttons on one line while the table's
 * columns have room; one menu ("…") with the same actions in the same words when they do not ("Table"
 * measures and chooses); a line of buttons again when the table stacks. Never more than one line in
 * the columns, so the buttons never reach the row's chevron. Put it in the row's last cell. It is a
 * "RowControl": pressing it never opens the row.
 */
function RowActions({ actions, menuLabel, className }: RowActionsProps) {
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  if (actions.length === 0) {
    return null;
  }
  return (
    <RowControl render={<span />} className={cn("inline-flex", className)}>
      <span data-slot="row-actions" className="contents">
        <span
          data-part="buttons"
          className="flex flex-nowrap gap-2 stacked:flex-wrap stacked:pt-2 [[data-row-actions=menu]_&]:hidden"
        >
          {actions.map((action) => (
            <Button
              key={action.id}
              variant="neutral"
              size="sm"
              aria-label={action.name}
              onClick={(event) => action.onSelect(event.currentTarget)}
            >
              {action.label}
            </Button>
          ))}
        </span>
        <span
          data-part="menu"
          className="hidden [[data-row-actions=menu]_&]:inline-flex"
        >
          <Menu>
            <MenuTrigger
              ref={triggerRef}
              render={
                <IconButton
                  label={menuLabel}
                  icon={<Ellipsis />}
                  variant="neutral"
                  size="icon-sm"
                />
              }
            />
            <MenuContent align="end">
              {actions.map((action) => (
                <MenuItem
                  key={action.id}
                  aria-label={action.name}
                  onClick={() => {
                    if (triggerRef.current) {
                      action.onSelect(triggerRef.current);
                    }
                  }}
                >
                  {action.label}
                </MenuItem>
              ))}
            </MenuContent>
          </Menu>
        </span>
      </span>
    </RowControl>
  );
}

export { RowActions };
export type { RowAction, RowActionsProps };
