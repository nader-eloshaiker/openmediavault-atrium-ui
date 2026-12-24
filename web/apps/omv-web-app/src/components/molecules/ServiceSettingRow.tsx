// SPDX-License-Identifier: GPL-3.0-or-later
// A settings row (docs/design/redesign-services.md 2.3; foundation 11): the label in a first column,
// SETTING_COLUMNS wide, and the control beside it from one left edge, so every control of a form
// stands on the same line and close to its label, whatever the page's width. A warning that holds
// while the setting is on stays in view under the control. Rows stack with a rule between them. On a
// phone (below 640px) a small control (a switch, a port) stays at the end of its label's line and a
// wide one goes under the label. A form of these rows is capped at SETTING_FORM, so its rules are not
// wider than its content.
//
// The control names itself: a field carries its own label for assistive technology (`labelFor`
// unset), a native control points here with `labelFor`.
//
// SETTING_COLUMNS is exported for a form's other parts (the schedule grids of a scheduled task) to
// stand on the same edge.
//
// What the setting does is the row's note (style guide 5.3): in the help margin beside the page, or
// under the label while "Show help" is pressed. The row is a `Field`, so the note describes the row's
// control through `aria-describedby`, and focus or the pointer resting on the row marks its note. What
// the control accepts is a rule under the control (`FieldRule`), always in view.
//
// A switch only switches (owner, 2026-12-24). Rows that depend on a switch stand directly under its
// row in `SettingDependents` and stay in view: while the switch is off their words take the disabled
// ink and their controls are disabled (each control takes `disabled` from the page), and the switch's
// row says why in one line under the switch (`reason`). Only the label steps in; every control keeps
// the one column edge, and every rule spans the form.
import {
  cn,
  Field,
  FitHeight,
  HelpNote,
  SettingReason,
  useSettingDependents,
} from "@atrium-ui/react-ui-components";
import type { ReactNode } from "react";
import { ServiceWarnLine } from "./ServiceWarnLine.tsx";

/** The two columns of a row: the label, then the control from one left edge. */
export const SETTING_COLUMNS =
  "grid grid-cols-1 items-start gap-x-6 gap-y-2.5 sm:grid-cols-[12rem_minmax(0,1fr)]";

/**
 * A settings row's box: SETTING_COLUMNS from 640px; below that the label and the control share a
 * line while both fit, and the control wraps under the label when it does not. The label's box takes
 * SETTING_LABEL, the control's SETTING_CONTROL.
 */
export const SETTING_ROW =
  "flex flex-wrap items-start justify-between gap-x-6 gap-y-2.5 border-t border-border py-3.5 first:border-t-0 first:pt-0 sm:grid sm:grid-cols-[12rem_minmax(0,1fr)] sm:justify-normal";
/** A SETTING_ROW in two parts, for a row whose height glides: its frame (the rule, the padding)... */
const ROW_FRAME = "border-t border-border py-3.5 first:border-t-0 first:pt-0";
/** ...and the layout of what is in it. */
const ROW_LAYOUT =
  "flex flex-wrap items-start justify-between gap-x-6 gap-y-2.5 sm:grid sm:grid-cols-[12rem_minmax(0,1fr)] sm:justify-normal";
/** The label's box in a SETTING_ROW. */
export const SETTING_LABEL = "min-w-0 flex-[1_1_16rem]";
/**
 * The control's box in a SETTING_ROW: as wide as its control, never wider than the page (a phone),
 * and the whole line for a control that fills its column (`w-full`, a command line).
 */
export const SETTING_CONTROL =
  "max-w-full min-w-0 flex-none *:max-w-full has-[>.w-full]:grow";

/** The column a form of settings rows stands in: no wider than its labels and controls need. */
export const SETTING_FORM = "flex max-w-3xl flex-col";

export function ServiceSettingRow({
  label,
  about,
  labelFor,
  warning,
  reason,
  children,
}: {
  label: string;
  /** What it does: the row's note. */
  about?: ReactNode;
  /** The id of a native control the label names. */
  labelFor?: string;
  /** Its consequence while it holds, in the warning shape. */
  warning?: ReactNode;
  /**
   * A parent switch while it is off: why the rows under it cannot be changed. Its own line, like the
   * warning, so the switch keeps its place at the end of the label's line on a phone.
   */
  reason?: ReactNode;
  /** The control. */
  children: ReactNode;
}) {
  const { dependent, disabled } = useSettingDependents();
  const labelClass = cn(
    "font-medium",
    disabled ? "text-subtle-foreground" : "text-foreground",
  );
  // The warning comes and goes with the setting: the row's height glides and the warning fades in.
  return (
    <Field
      // Disabled, the row is a disabled group: its words are part of an inactive control (1.4.3).
      role={disabled ? "group" : undefined}
      aria-disabled={disabled || undefined}
      className={cn(ROW_FRAME, "gap-0")}
    >
      <FitHeight contentClassName={ROW_LAYOUT}>
        <div
          data-depth={dependent ? "dependent" : undefined}
          className={cn(
            SETTING_LABEL,
            "flex flex-col gap-line",
            dependent && "ps-6",
          )}
        >
          <span className="flex min-h-control items-center">
            {labelFor === undefined ? (
              <span className={labelClass}>{label}</span>
            ) : (
              <label htmlFor={labelFor} className={labelClass}>
                {label}
              </label>
            )}
          </span>
          {about === undefined ? null : (
            <HelpNote heading={label}>{about}</HelpNote>
          )}
        </div>
        <div
          className={`${SETTING_CONTROL} flex min-h-control flex-col items-start justify-center gap-line`}
        >
          {children}
        </div>
        {/* Its own line under the label and the control on a phone, under the control from 640px. */}
        {reason === undefined || reason === null ? null : (
          <div className="min-w-0 basis-full sm:col-start-2 sm:-mt-1.5">
            <SettingReason>{reason}</SettingReason>
          </div>
        )}
        {warning === undefined ? null : (
          <div className="min-w-0 basis-full sm:col-start-2 sm:-mt-1.5">
            <ServiceWarnLine>{warning}</ServiceWarnLine>
          </div>
        )}
      </FitHeight>
    </Field>
  );
}
