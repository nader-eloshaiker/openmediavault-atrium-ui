// SPDX-License-Identifier: GPL-3.0-or-later
// One settings row (foundation 11; redesign-shares 3.4, 3.5): its label on the left, the switch on the
// right, and what turning it on or off would cost under the label, in the warning shape on the neutral
// surface (a choice, not a fault: nothing that can surprise is hidden). What it does is the row's note
// (style guide 5.3): in the help margin, or under the label while "Show help" is pressed; a line the
// reader must see (a status, what saving will do) is `hintKind="must-see"` and always in view. The
// switch is named by the label and described by the line and the warning, so a screen reader hears
// the consequence when it reaches the switch. A switch that cannot be used now stays focusable with its
// reason as its line (`unavailable`). Changing it changes the page's draft; the save bar saves it.
import {
  cn,
  FitHeight,
  HelpNote,
  HelpOwner,
  Switch,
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
  switchRef,
  className,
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
  switchRef?: Ref<HTMLElement>;
  /**
   * Caps the row's width where it stands alone, so its switch stays near its words instead of at the
   * far end of a wide column (owner, 2026-12-19: no negative space).
   */
  className?: string;
  /** More under the words: a field the setting opens, a link. */
  children?: ReactNode;
}) {
  const id = useId();
  const lineId = `${id}-line`;
  const warnId = `${id}-warn`;
  const line = unavailable ?? hint;
  // The reason it cannot be used, and a must-see line, stay in view; what it does is a note.
  const noted = unavailable === undefined && hintKind === "note";
  const describedBy =
    [line === undefined ? null : lineId, warning ? warnId : null]
      .filter(Boolean)
      .join(" ") || undefined;
  return (
    <HelpOwner
      className={cn(
        // Capped so the switch stands near its words, and the switches of a list share one edge.
        "flex max-w-md items-start justify-between gap-4 border-t border-border py-3.5 first:border-t-0 first:pt-0",
        className,
      )}
    >
      <FitHeight
        className="max-w-prose"
        contentClassName="flex flex-col gap-0.5"
      >
        <label htmlFor={id} className="font-medium text-foreground">
          {label}
        </label>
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
      </FitHeight>
      <Switch
        id={id}
        ref={switchRef}
        aria-describedby={describedBy}
        checked={checked}
        disabled={unavailable !== undefined}
        onCheckedChange={(next) => onCheckedChange(next)}
      />
    </HelpOwner>
  );
}
