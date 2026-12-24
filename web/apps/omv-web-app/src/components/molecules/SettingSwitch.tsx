// SPDX-License-Identifier: GPL-3.0-or-later
// One settings row with a switch (foundation 11; redesign-shares 3.4, 3.5), on the library's
// `SettingRow`: its label on the left, the switch in the group's one control column on the right, and
// what turning it on or off would cost under the label, in the warning shape on the neutral surface (a
// choice, not a fault: nothing that can surprise is hidden). What it does is the row's note (style
// guide 5.3): in the help margin, or under the label while "Show help" is pressed; a line the reader
// must see (a status, what saving will do) is `hintKind="must-see"` and always in view. The switch is
// named by the label and described by the line and the warning, so a screen reader hears the
// consequence when it reaches the switch. A switch that cannot be used now stays in view with its
// reason as its line (`unavailable`). Changing it changes the page's draft; the save bar saves it.
//
// A switch only switches (owner, 2026-12-24): it never shows or hides other rows. A parent switch
// gives `dependentsReason` (the one line under it while it is off) and its dependents stand under it
// in `SettingDependents`, which disables them while it is off.
import {
  HelpNote,
  SettingLabel,
  SettingReason,
  SettingRow,
  Switch,
  useSettingDependents,
} from "@atrium-ui/react-ui-components";
import { TriangleAlert } from "lucide-react";
import { useId, type ReactNode, type Ref } from "react";

export function SettingSwitch({
  label,
  hint,
  hintKind = "note",
  warning,
  checked,
  onCheckedChange,
  unavailable,
  dependentsReason,
  switchRef,
  children,
}: {
  label: ReactNode;
  hint?: ReactNode;
  /** "note" (the default): what it does, the row's note. "must-see": a status, always in view. */
  hintKind?: "note" | "must-see";
  /** Its consequence, in the warning shape. */
  warning?: ReactNode;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  /** Why it cannot be changed now; shown in place of the line. */
  unavailable?: ReactNode;
  /**
   * A parent switch: why the rows under it cannot be changed while it is off ("Turn on Share over
   * SMB to change these."), shown while it is off.
   */
  dependentsReason?: ReactNode;
  switchRef?: Ref<HTMLElement>;
  /** More under the words: a field the setting holds, a link, a button. */
  children?: ReactNode;
}) {
  const id = useId();
  const lineId = `${id}-line`;
  const warnId = `${id}-warn`;
  const reasonId = `${id}-reason`;
  const { disabled: parentOff } = useSettingDependents();
  const line = unavailable ?? hint;
  // The reason it cannot be used, and a must-see line, stay in view; what it does is a note.
  const noted = unavailable === undefined && hintKind === "note";
  const reasonShown = dependentsReason !== undefined && !checked;
  const describedBy =
    [
      line === undefined ? null : lineId,
      warning ? warnId : null,
      reasonShown ? reasonId : null,
    ]
      .filter(Boolean)
      .join(" ") || undefined;
  return (
    <SettingRow
      control={
        <Switch
          id={id}
          ref={switchRef}
          aria-describedby={describedBy}
          checked={checked}
          disabled={unavailable !== undefined || parentOff}
          onCheckedChange={(next) => onCheckedChange(next)}
        />
      }
    >
      <SettingLabel htmlFor={id}>{label}</SettingLabel>
      {line === undefined ? null : noted ? (
        <HelpNote
          id={lineId}
          heading={typeof label === "string" ? label : undefined}
        >
          {line}
        </HelpNote>
      ) : (
        <div id={lineId} className="text-sm text-muted-foreground">
          {line}
        </div>
      )}
      {reasonShown ? (
        <SettingReason id={reasonId}>{dependentsReason}</SettingReason>
      ) : null}
      {warning ? (
        <p
          id={warnId}
          className="mt-1 flex items-start gap-1.5 text-sm font-medium text-warning-label"
        >
          <TriangleAlert
            aria-hidden="true"
            className="mt-0.5 size-4 shrink-0 text-warning-stroke"
          />
          <span className="min-w-0">{warning}</span>
        </p>
      ) : null}
      {children}
    </SettingRow>
  );
}
