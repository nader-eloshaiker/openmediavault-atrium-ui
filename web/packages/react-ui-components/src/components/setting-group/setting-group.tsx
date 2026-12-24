// SPDX-License-Identifier: GPL-3.0-or-later
import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";
import { cn } from "../../utils";
import { FitHeight } from "../fit-height/fit-height";
import { HelpOwner } from "../help-margin/help-margin";
import {
  SettingDependentsContext,
  useSettingDependents,
} from "./setting-group-context";

// ---------------------------------------------------------------------------------------------------
// The group

const groupClass = cva(
  // The group draws every divider between its rows, so each one runs its full width: a row never
  // draws its own rule, and nothing in the group can be wider or narrower than the rest.
  "flex w-full min-w-0 flex-col divide-y divide-border",
  {
    variants: {
      measure: {
        // A list of switches: the switch stays near its words (owner, 2026-12-19: no empty middle).
        compact: "max-w-md",
        // A list whose rows hold a field or a long consequence under the words.
        wide: "max-w-xl",
        // As wide as the column it stands in.
        full: "",
      },
    },
    defaultVariants: { measure: "compact" },
  },
);

interface SettingGroupProps
  extends React.ComponentProps<"div">, VariantProps<typeof groupClass> {}

/**
 * A column of settings rows (style guide 5.3, owner 2026-12-24: "one right edge, one divider"). Its
 * direct children are `SettingRow`s, and only the group draws the rule between them, so every rule
 * starts and ends at the same x. Every row's control stands in one column at the group's inline end,
 * so every switch of the group shares one right edge, whether its row is a parent or a dependent.
 * `measure` caps the width; `compact` (the default) keeps a switch near its words.
 */
function SettingGroup({ measure, className, ...props }: SettingGroupProps) {
  return (
    <div
      data-slot="setting-group"
      className={cn(groupClass({ measure }), className)}
      {...props}
    />
  );
}

// ---------------------------------------------------------------------------------------------------
// Dependents

/**
 * The rows that depend on the row above them (a parent switch). It draws nothing of its own, so its
 * rows stay direct rows of the group, under the same rules and on the same control column: the
 * dependence shows by their place under the parent and an inset of their words only. While the
 * parent is off they stay in view and are disabled (owner, 2026-12-24: "a switch only switches"); the
 * one line that says why stands under the parent (`SettingReason`), not under each row. No row is
 * shown or hidden by the parent, so turning it on or off changes no row's place or height.
 */
function SettingDependents({
  disabled = false,
  children,
}: {
  disabled?: boolean;
  children: React.ReactNode;
}) {
  const value = React.useMemo(() => ({ disabled }), [disabled]);
  return (
    <SettingDependentsContext value={value}>
      {children}
    </SettingDependentsContext>
  );
}

// ---------------------------------------------------------------------------------------------------
// A row

const wordsClass = cva("min-w-0", {
  variants: {
    depth: {
      top: "",
      // The words step in; the control column does not move.
      dependent: "ps-6",
    },
  },
  defaultVariants: { depth: "top" },
});

interface SettingRowProps extends Omit<
  React.ComponentProps<"div">,
  "children"
> {
  /** The words: the label, its line, a warning, and a field or a button the setting holds. */
  children: React.ReactNode;
  /**
   * The control at the row's inline end: a switch, a small button. Leave it out for a row of words
   * only (a fact, an action that needs the whole width); it still stands between the group's rules.
   */
  control?: React.ReactNode;
  /** `dependent` under a parent switch; taken from `SettingDependents` when left out. */
  depth?: "top" | "dependent";
  /** The words in the secondary ink; taken from `SettingDependents` when left out. */
  disabled?: boolean;
  /** Classes for the words' box. */
  wordsClassName?: string;
}

/**
 * One settings row: its words at the start, its control at the inline end in a column of its own,
 * so the controls of a group share one edge. The words' height glides when a line under them comes
 * or goes. The row owns its note in the help margin (`HelpNote` inside the words).
 */
function SettingRow({
  children,
  control,
  depth: depthProp,
  disabled: disabledProp,
  wordsClassName,
  className,
  ...props
}: SettingRowProps) {
  const dependents = useSettingDependents();
  const depth = depthProp ?? (dependents.dependent ? "dependent" : "top");
  const disabled = disabledProp ?? dependents.disabled;
  const hasControl = control !== undefined && control !== null;
  return (
    <HelpOwner
      data-slot="setting-row"
      data-depth={depth}
      data-disabled={disabled || undefined}
      // Disabled, the row is a disabled group: assistive technology hears its parts as unavailable,
      // and a checker knows its words are part of an inactive control (exempt from 1.4.3).
      role={disabled ? "group" : undefined}
      aria-disabled={disabled || undefined}
      className={cn(
        "grid min-w-0 items-start gap-x-6 py-3.5 first:pt-0",
        hasControl ? "grid-cols-[minmax(0,1fr)_auto]" : "grid-cols-1",
        // A disabled row reads as unavailable (owner, 2026-12-24): every word of it in the disabled
        // ink, which WCAG exempts from the contrast minimum for an inactive control.
        "data-disabled:[&_[data-setting-words]_*]:text-subtle-foreground data-disabled:[&_[data-setting-words]]:text-subtle-foreground",
        className,
      )}
      {...props}
    >
      <FitHeight
        data-setting-words=""
        className={cn(wordsClass({ depth }), wordsClassName)}
        contentClassName="flex flex-col gap-0.5"
      >
        {children}
      </FitHeight>
      {hasControl ? (
        <div
          data-slot="setting-control"
          className="flex min-h-6 items-start justify-end"
        >
          {control}
        </div>
      ) : null}
    </HelpOwner>
  );
}

/** A row's label, for a native control or a switch given by id. */
function SettingLabel({ className, ...props }: React.ComponentProps<"label">) {
  return (
    <label
      data-slot="setting-label"
      className={cn("font-medium text-foreground", className)}
      {...props}
    />
  );
}

/**
 * Under a parent switch while it is off: why its dependents cannot be changed ("Turn on Share over
 * SMB to change these."). One line for all of them, never one per row. It comes and goes with the
 * parent, as a must-see line does; the dependents themselves stay where they are.
 */
function SettingReason({ className, ...props }: React.ComponentProps<"p">) {
  return (
    <p
      data-slot="setting-reason"
      className={cn("text-sm text-muted-foreground", className)}
      {...props}
    />
  );
}

export {
  SettingDependents,
  SettingGroup,
  SettingLabel,
  SettingReason,
  SettingRow,
};
export type { SettingGroupProps, SettingRowProps };
