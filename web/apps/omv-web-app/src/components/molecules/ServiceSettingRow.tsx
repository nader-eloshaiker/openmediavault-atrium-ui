// SPDX-License-Identifier: GPL-3.0-or-later
// A settings row of a service page (docs/design/redesign-services.md 2.3; foundation 11): the label
// and its (i) on the left, the control on the right sized to its content (a port four digits wide, a
// workgroup fifteen characters). What the setting does waits behind the (i) and stays in the page for
// assistive technology; a warning that holds while the setting is on stays in view under the label.
// Rows stack with a rule between them; on a narrow page the control goes under the label.
//
// The control names itself: a field carries its own label for assistive technology (`labelFor`
// unset), a native control points here with `labelFor`.
//
// `column` lines the controls up on one left edge instead (a form with wide controls, such as a
// scheduled task's: the schedule grids and the command line). The label takes the first column,
// SETTING_COLUMNS wide, the control and its warning the second; a narrow page stacks them.
// SETTING_COLUMNS is exported for the form's other parts to stand on the same edge.
import { cn, Explain, ExplainText } from "@atrium-ui/react-ui-components";
import { useId, type ReactNode } from "react";
import { ServiceWarnLine } from "./ServiceWarnLine.tsx";

/** The two columns of a `column` row: the label, then the control from one left edge. */
export const SETTING_COLUMNS =
  "grid grid-cols-1 items-start gap-x-6 gap-y-2.5 sm:grid-cols-[12rem_minmax(0,1fr)]";

export function ServiceSettingRow({
  label,
  about,
  labelFor,
  warning,
  column = false,
  children,
}: {
  label: string;
  /** What it does, behind the (i). */
  about?: ReactNode;
  /** The id of a native control the label names. */
  labelFor?: string;
  /** Its consequence while it holds, in the warning shape. */
  warning?: ReactNode;
  /** The control in a second column from one left edge, under its warning. */
  column?: boolean;
  /** The control. */
  children: ReactNode;
}) {
  const labelId = useId();
  const labelClass = "font-medium text-foreground";
  // The (i) stays with the label's last word: the label keeps room for it at the end of its last
  // line, and the (i) sits in that room (placed where the text ends, out of the flow, so the line
  // never breaks between the two). The flex box keeps a one-line label centred on the control's
  // height.
  const name = (
    <span className="flex min-h-control items-center">
      <span className="relative">
        {labelFor === undefined ? (
          <span
            id={labelId}
            className={cn(labelClass, about !== undefined && "pe-7")}
          >
            {label}
          </span>
        ) : (
          <label
            id={labelId}
            htmlFor={labelFor}
            className={cn(labelClass, about !== undefined && "pe-7")}
          >
            {label}
          </label>
        )}
        {about === undefined ? null : (
          <Explain nameId={labelId} className="absolute -ms-6 -mt-0.5">
            {about}
          </Explain>
        )}
      </span>
    </span>
  );
  if (column) {
    return (
      <div
        className={`${SETTING_COLUMNS} border-t border-border py-3.5 first:border-t-0 first:pt-0`}
      >
        <div className="flex min-w-0 flex-col gap-line">
          {name}
          {about === undefined ? null : <ExplainText>{about}</ExplainText>}
        </div>
        <div className="flex min-h-control min-w-0 flex-col items-start justify-center gap-line">
          {children}
          {warning === undefined ? null : (
            <ServiceWarnLine>{warning}</ServiceWarnLine>
          )}
        </div>
      </div>
    );
  }
  return (
    <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2.5 border-t border-border py-3.5 first:border-t-0 first:pt-0">
      <div className="flex min-w-0 max-w-[34rem] flex-[1_1_16rem] flex-col gap-line">
        {name}
        {about === undefined ? null : <ExplainText>{about}</ExplainText>}
        {warning === undefined ? null : (
          <ServiceWarnLine>{warning}</ServiceWarnLine>
        )}
      </div>
      <div className="min-w-0 max-w-full flex-none">{children}</div>
    </div>
  );
}
