// SPDX-License-Identifier: GPL-3.0-or-later
import { Field as BaseField } from "@base-ui/react/field";
import { Input as BaseInput } from "@base-ui/react/input";
import { CircleAlert } from "lucide-react";
import * as React from "react";
import { cn } from "../../utils";
import { HelpContext, HelpOwnerContext } from "../help-margin/help-context";
import { HelpNote } from "../help-margin/help-margin";
import { useHelpOwner, withOwner } from "../help-margin/use-help-owner";
import {
  controlClass,
  type FieldWidth,
  fieldWidthClass,
} from "./control-class";

/*
 * A field's help is visible text with one home (owner, 2026-12-23: "too many (i)"). A hint is one of
 * three kinds (style guide 5.3). A **note** (what the setting does) is the field's note: in the help
 * margin beside the page, or under the label while "Show help" is pressed, and always in the control's
 * `aria-describedby`; the label's words are its heading in the margin. A **rule** (what the control
 * accepts) and a **must-see** item (a consequence, a value that changes as the reader types) are
 * always in view under the control. A field with no `FieldLabel` (a fieldset's legend names it) keeps
 * its hint in view.
 */
interface HintSlot {
  labelled: boolean;
  setLabelled: (labelled: boolean) => void;
  /** The label's plain words: the note's heading in the margin. */
  labelWords: string | undefined;
  setLabelWords: (words: string | undefined) => void;
}

const HintSlotContext = React.createContext<HintSlot | null>(null);

/**
 * One form field: label above, control, hint, error. On Base UI's Field, which links the label to the
 * control and the hint and error to it through `aria-describedby`; nothing here wires that by hand.
 * Pass `invalid` from the form library when the value has been checked and refused.
 */
function Field({
  className,
  children,
  onFocus,
  onPointerEnter,
  onPointerLeave,
  ...props
}: React.ComponentProps<typeof BaseField.Root>) {
  const [labelled, setLabelled] = React.useState(false);
  const [labelWords, setLabelWords] = React.useState<string | undefined>();
  const slot = React.useMemo(
    () => ({
      labelled,
      setLabelled,
      labelWords,
      setLabelWords,
    }),
    [labelled, labelWords],
  );
  // With notes, the field owns its note: focus in it, or the pointer resting on it, marks the note.
  const helped = React.use(HelpContext) !== null;
  const owner = useHelpOwner(true);
  return (
    <BaseField.Root
      data-slot="field"
      // Disabled, the field is a disabled group: its label and hint are part of an inactive control,
      // so their disabled ink is exempt from the contrast minimum (WCAG 1.4.3), and a checker knows.
      role={props.disabled ? "group" : undefined}
      aria-disabled={props.disabled || undefined}
      className={cn(
        "flex flex-col gap-1",
        // A note stands between the label and the control, where it is read before typing.
        helped &&
          "[&>[data-slot=field-label]]:order-[-2] [&>[data-slot=help-note]]:order-[-1]",
        className,
      )}
      onFocus={withOwner(owner.handlers.onFocus, onFocus)}
      onPointerEnter={withOwner(owner.handlers.onPointerEnter, onPointerEnter)}
      onPointerLeave={withOwner(owner.handlers.onPointerLeave, onPointerLeave)}
      {...props}
    >
      <HelpOwnerContext value={owner.context}>
        <HintSlotContext value={slot}>{children}</HintSlotContext>
      </HelpOwnerContext>
    </BaseField.Root>
  );
}

/** The label's own words, without the marks inside it ("Required"): the note's heading. */
function plainWords(children: React.ReactNode): string | undefined {
  const parts: readonly unknown[] = Array.isArray(children)
    ? children
    : [children];
  const words = parts
    .filter((part) => typeof part === "string" || typeof part === "number")
    .join("")
    .trim();
  return words === "" ? undefined : words;
}

/** The label, always visible, above the control. */
function FieldLabel({
  className,
  children,
  noteHeading,
  ...props
}: React.ComponentProps<typeof BaseField.Label> & {
  /**
   * The words of the label when it holds more than words (a checkbox): the heading of the field's
   * note in the help margin.
   */
  noteHeading?: string;
}) {
  const slot = React.use(HintSlotContext);
  const setLabelled = slot?.setLabelled;
  React.useLayoutEffect(() => {
    if (!setLabelled) {
      return;
    }
    setLabelled(true);
    return () => {
      setLabelled(false);
    };
  }, [setLabelled]);
  const name = noteHeading ?? plainWords(children);
  const setLabelWords = slot?.setLabelWords;
  React.useLayoutEffect(() => {
    setLabelWords?.(name);
  }, [setLabelWords, name]);
  return (
    <BaseField.Label
      data-slot="field-label"
      className={cn(
        "text-base font-medium text-foreground data-disabled:text-subtle-foreground",
        className,
      )}
      {...props}
    >
      {children}
    </BaseField.Label>
  );
}

/** The required marker, in words (style guide 5.3): put it inside the label, e.g. "Required". */
function FieldRequired({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="field-required"
      className={cn("ms-1.5 font-regular text-muted-foreground", className)}
      {...props}
    />
  );
}

interface FieldWidthProps {
  /**
   * How wide the field is, by what it holds (owner decision 5): `name` for a name or a password,
   * `number` for a number with its unit beside it, `address` for an IPv4 address, `wide` for an
   * IPv6 or email address, `code` for a short code, date or time; `full` only for free text,
   * descriptions, paths and lists. A name's width when not given. Never wider than its column.
   */
  width?: FieldWidth;
}

/** A text input inside a Field, as wide as what it holds. */
function FieldControl({
  className,
  width,
  ...props
}: Omit<React.ComponentProps<typeof BaseField.Control>, "width"> &
  FieldWidthProps) {
  return (
    <BaseField.Control
      data-slot="field-control"
      data-width={width ?? "name"}
      className={cn(controlClass, fieldWidthClass({ width }), className)}
      {...props}
    />
  );
}

/** The kind of a field's hint (style guide 5.3). */
type FieldHintKind = "note" | "rule" | "must-see";

type FieldHintProps = React.ComponentProps<typeof BaseField.Description> & {
  /**
   * "note" (the default): what the setting does, why the reader would change it; the field's note, in
   * the help margin or under the label behind "Show help". "rule": what the control accepts (a format,
   * a range, a separator), at most one sentence. "must-see": a consequence, a warning, a value that
   * changes as the reader types. A rule and a must-see item are always in view under the control.
   */
  kind?: FieldHintKind;
};

/**
 * A field's help, in plain words, linked to the control through `aria-describedby`. A note becomes the
 * field's `HelpNote`, with the label's words as its heading; a rule or a must-see item stands under
 * the control, always in view.
 */
function FieldHint({
  className,
  kind = "note",
  children,
  ...props
}: FieldHintProps) {
  const slot = React.use(HintSlotContext);
  const helped = React.use(HelpContext) !== null;
  const content = children as React.ReactNode;
  if (kind === "note" && helped && slot !== null && slot.labelled) {
    return (
      <HelpNote heading={slot.labelWords} className={className} {...props}>
        {content}
      </HelpNote>
    );
  }
  return (
    <BaseField.Description
      data-slot="field-hint"
      data-kind={kind}
      className={cn(
        "text-sm text-muted-foreground data-disabled:text-subtle-foreground",
        className,
      )}
      {...props}
    >
      {children}
    </BaseField.Description>
  );
}

/** What the control accepts, always in view under it: `FieldHint kind="rule"`. */
function FieldRule(props: Omit<FieldHintProps, "kind">) {
  return <FieldHint kind="rule" {...props} />;
}

/**
 * How to fix the value, with an icon so the error is not colour alone. Shown whenever it is rendered
 * (the form library decides when); `match` is forwarded for Base UI's own validity checks.
 */
function FieldError({
  className,
  children,
  match = true,
  ...props
}: React.ComponentProps<typeof BaseField.Error>) {
  return (
    <BaseField.Error
      data-slot="field-error"
      match={match}
      className={cn(
        "flex items-start gap-1.5 text-sm text-critical-label",
        className,
      )}
      {...props}
    >
      <CircleAlert
        aria-hidden="true"
        className="mt-0.5 size-3.5 shrink-0 text-critical-stroke"
      />
      <span>{children}</span>
    </BaseField.Error>
  );
}

/** A text input outside a Field (a table search box). Give it an accessible name. */
function Input({
  className,
  width,
  ...props
}: Omit<React.ComponentProps<typeof BaseInput>, "width"> & FieldWidthProps) {
  return (
    <BaseInput
      data-slot="input"
      data-width={width ?? "name"}
      className={cn(controlClass, fieldWidthClass({ width }), className)}
      {...props}
    />
  );
}

/**
 * A form's column of questions, capped at a readable measure (640px, owner decision 5): fields
 * inside it are as wide as what they hold, and even free text never runs the page's width.
 */
function FormColumn({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="form-column"
      className={cn("flex w-full max-w-160 min-w-0 flex-col gap-5", className)}
      {...props}
    />
  );
}

export {
  Field,
  FieldControl,
  FieldError,
  FieldHint,
  FieldLabel,
  FieldRequired,
  FieldRule,
  FormColumn,
  Input,
};
export type { FieldHintKind, FieldHintProps, FieldWidth, FieldWidthProps };
