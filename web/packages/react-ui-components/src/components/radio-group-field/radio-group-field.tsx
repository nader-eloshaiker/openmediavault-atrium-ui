// SPDX-License-Identifier: GPL-3.0-or-later
import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";
import { CircleAlert } from "lucide-react";
import * as React from "react";
import { cn } from "../../utils";
import { OptionGroup, type OptionGroupProps } from "../field/option-group";
import { FitHeight } from "../fit-height/fit-height";

// Set by a group that is unavailable but stays focusable, so each option takes the disabled look.
const UnavailableContext = React.createContext(false);

interface RadioGroupFieldProps {
  /** The question the choice answers, always visible: "How to wipe". It names the group. */
  legend: React.ReactNode;
  /** What the choice means in plain words, below the legend. */
  hint?: React.ReactNode;
  /** The message for a refused choice; marks the group invalid. */
  error?: React.ReactNode;
  value: string;
  onValueChange: (value: string) => void;
  disabled?: boolean;
  /**
   * With `disabled`: the options stay in the tab order and say they are unavailable (`aria-disabled`)
   * instead of leaving it, so `disabledReason`, given as the group's description, is heard when the
   * group is reached (style guide 5.3). Nothing can be chosen. Like `Checkbox`'s prop.
   */
  focusableWhenDisabled?: boolean;
  /** Why the group is unavailable, shown under the hint while `disabled`: "Turn on NFS first." */
  disabledReason?: React.ReactNode;
  /** Ids of further lines that describe the group, such as a warning about the chosen option. */
  "aria-describedby"?: string;
  readOnly?: boolean;
  /** Identifies the group's value when a form is submitted. */
  name?: string;
  className?: string;
  /**
   * The `RadioOption`s, in reading order, or `RadioOptionGroup` sections of them. Either way the
   * group is one tab stop and the arrow keys move across every option.
   */
  children: React.ReactNode;
}

/**
 * One choice from a few (style guide 5.3: up to about seven; more goes in a Select), on Base UI's
 * RadioGroup: one tab stop for the whole group, the arrow keys move between options and choose. The
 * legend names the group; its hint and error are linked to it through `aria-describedby`. Each option
 * is a `RadioOption` with its own label and hint.
 */
function RadioGroupField({
  legend,
  hint,
  error,
  value,
  onValueChange,
  disabled,
  focusableWhenDisabled = false,
  disabledReason,
  "aria-describedby": describedByProp,
  readOnly,
  name,
  className,
  children,
}: RadioGroupFieldProps) {
  const id = React.useId();
  const legendId = `${id}-legend`;
  const hintId = `${id}-hint`;
  const reasonId = `${id}-reason`;
  const errorId = `${id}-error`;
  // Base UI's disabled group leaves the tab order; a read-only one stays and refuses every change.
  const unavailable = disabled === true && focusableWhenDisabled;
  const showReason = disabled === true && disabledReason !== undefined;
  const describedBy =
    [
      hint ? hintId : null,
      showReason ? reasonId : null,
      error ? errorId : null,
      describedByProp ?? null,
    ]
      .filter(Boolean)
      .join(" ") || undefined;
  return (
    <div
      data-slot="radio-group-field"
      className={cn("flex flex-col gap-1", className)}
    >
      <div
        id={legendId}
        className={cn(
          "text-base font-medium text-foreground",
          disabled && "text-muted-foreground",
        )}
      >
        {legend}
      </div>
      {hint ? (
        <p id={hintId} className="text-sm text-muted-foreground">
          {hint}
        </p>
      ) : null}
      {showReason ? (
        <p
          id={reasonId}
          data-slot="radio-group-reason"
          className="text-sm text-muted-foreground"
        >
          {disabledReason}
        </p>
      ) : null}
      <RadioGroup
        value={value}
        onValueChange={(next) => onValueChange(String(next))}
        disabled={unavailable ? false : disabled}
        readOnly={unavailable || readOnly}
        // Only when set here: an undefined value would hide Base UI's own state.
        {...(unavailable ? { "aria-disabled": true } : null)}
        data-unavailable={unavailable || undefined}
        name={name}
        aria-labelledby={legendId}
        aria-describedby={describedBy}
        aria-invalid={error ? true : undefined}
        // The options read down as one list of rows, a hairline apart, as `ChoiceCards` does: one
        // radio look in every form (filled rows, the chosen one on the selection ground). The rows are
        // as wide as the widest choice, not the column, and long hints wrap at a readable measure.
        className="mt-1 flex w-fit max-w-full min-w-[min(100%,16rem)] flex-col border-y border-border sm:max-w-xl"
      >
        <UnavailableContext value={unavailable}>{children}</UnavailableContext>
      </RadioGroup>
      {error ? (
        <p
          id={errorId}
          data-slot="radio-group-error"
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

interface RadioOptionProps {
  value: string;
  /** The choice, as a statement: "Quick wipe (recommended)". */
  label: React.ReactNode;
  /**
   * What choosing it means, below the label. When the option is disabled, say why here: a disabled
   * control always gives its reason (style guide 5.3).
   */
  hint?: React.ReactNode;
  disabled?: boolean;
  /** Content under the option, indented to its label: the fields this choice needs. */
  children?: React.ReactNode;
  /**
   * Classes for the option's block: `mt-1` sets a choice apart after a 16px gap (the group's own gap
   * is 12px), as a risky choice is (phase 5 services design 0.4).
   */
  className?: string;
}

/**
 * One option of a `RadioGroupField`, as a row of the list: the round button, its label beside it and
 * its hint under the label, the chosen row on the selection ground (Racing blue, never the accent), as a
 * `ChoiceCard` looks. The row's words are the button's label, so the whole row chooses it; the
 * fields the choice needs sit in the row under them.
 */
function RadioOption({
  value,
  label,
  hint,
  disabled,
  children,
  className,
}: RadioOptionProps) {
  const id = React.useId();
  const labelId = `${id}-label`;
  const hintId = `${id}-hint`;
  const unavailable = React.use(UnavailableContext);
  const off = disabled === true || unavailable;
  return (
    <div
      data-slot="radio-option"
      className={cn(
        "flex flex-col border-t border-border px-2.5 py-3 first:border-t-0 compact:py-2",
        "transition-colors duration-fast ease-standard",
        // The chosen row: only its own button counts, not a control in the fields under it.
        "has-[>label_[data-slot=radio-control][data-checked]]:bg-selected",
        off
          ? "text-muted-foreground"
          : "hover:bg-muted has-[>label_[data-slot=radio-control][data-checked]]:hover:bg-selected has-[>label_[data-slot=radio-control][data-disabled]]:hover:bg-transparent",
        // The row draws the focus ring of its button, inside its own edge.
        "has-[>label_[data-slot=radio-control]:focus-visible]:outline-2 has-[>label_[data-slot=radio-control]:focus-visible]:-outline-offset-2 has-[>label_[data-slot=radio-control]:focus-visible]:outline-focus-ring",
        className,
      )}
    >
      <label
        className={cn(
          "group/radio grid grid-cols-[1.125rem_minmax(0,1fr)] items-start gap-x-3 text-base text-foreground",
          off ? "cursor-not-allowed text-muted-foreground" : "cursor-pointer",
          // A group that is turned off as a whole: its rows read as unavailable too.
          "has-[[data-slot=radio-control][data-disabled]]:cursor-not-allowed has-[[data-slot=radio-control][data-disabled]]:text-muted-foreground",
        )}
      >
        {/* The circle sits on the first line of a wrapping label. */}
        <span className="flex h-[1lh] items-center">
          <Radio.Root
            data-slot="radio-control"
            value={value}
            disabled={disabled}
            aria-labelledby={labelId}
            aria-describedby={hint ? hintId : undefined}
            {...(unavailable ? { "aria-disabled": true } : null)}
            className={cn(
              "relative inline-flex size-4.5 shrink-0 rounded-full border-[1.5px] border-input bg-surface outline-hidden",
              "transition-[border-color,box-shadow] duration-fast ease-standard",
              "data-checked:border-selected-mark data-checked:shadow-selected-mark",
              // Unavailable: a dashed outline, as an unavailable card's, still seen on any ground.
              "data-disabled:cursor-not-allowed data-disabled:border-dashed data-disabled:border-subtle-foreground data-disabled:bg-transparent data-disabled:shadow-none",
              "data-readonly:cursor-default",
              unavailable &&
                "cursor-not-allowed border-dashed border-subtle-foreground bg-transparent data-checked:border-subtle-foreground data-checked:shadow-none data-readonly:cursor-not-allowed",
            )}
          >
            <Radio.Indicator
              keepMounted
              className={cn(
                "absolute inset-[3px] rounded-full bg-selected-mark transition-[scale] duration-fast ease-settle data-unchecked:scale-0 data-disabled:bg-subtle-foreground",
                unavailable && "bg-subtle-foreground",
              )}
            />
          </Radio.Root>
        </span>
        <span className="flex min-w-0 flex-col gap-0.5">
          <span
            id={labelId}
            className={cn(
              "font-semibold [overflow-wrap:anywhere]",
              !off &&
                "group-has-[[data-slot=radio-control][data-checked]:not([data-disabled])]/radio:text-selected-label",
            )}
          >
            {label}
          </span>
          {hint ? (
            <span id={hintId} className="text-sm text-muted-foreground">
              {hint}
            </span>
          ) : null}
        </span>
      </label>
      {/* What the option shows when chosen opens in height and fades in. */}
      <FitHeight>
        {children ? (
          <div data-slot="radio-option-content" className="mt-3 ps-7.5">
            {children}
          </div>
        ) : null}
      </FitHeight>
    </div>
  );
}

type RadioOptionGroupProps = OptionGroupProps;

/**
 * A headed section of a `RadioGroupField` ("Empty disks", "Erase and reuse"): a `group` inside the
 * `radiogroup`, named by its visible heading and described by the line under it. It only labels:
 * the whole field stays one tab stop and the arrow keys run on from the last option of one section
 * to the first of the next. Leave out a section that has no options rather than render it empty.
 */
function RadioOptionGroup(props: RadioOptionGroupProps) {
  return <OptionGroup dataSlot="radio-option-group" {...props} />;
}

export { RadioGroupField, RadioOption, RadioOptionGroup };
export type { RadioGroupFieldProps, RadioOptionGroupProps, RadioOptionProps };
