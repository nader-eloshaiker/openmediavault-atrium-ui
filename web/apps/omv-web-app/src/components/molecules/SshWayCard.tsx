// SPDX-License-Identifier: GPL-3.0-or-later
// A way of signing in over SSH as a card (docs/design/redesign-services.md 6): its glyph on a tile, its
// name and its switch, what it does as the card's note (style guide 5.3), then any line it must not hide (the keys
// hint with its Users link, the keys-only warning). Turned on, the name takes the selected ink. The
// switch is a change counted by the page's save bar, not a write.
import { HelpNote, HelpOwner, Switch } from "@atrium-ui/react-ui-components";
import { useId, type ReactNode } from "react";

export function SshWayCard({
  glyph,
  title,
  about,
  checked,
  onCheckedChange,
  children,
}: {
  /** A decorative icon, 20px. */
  glyph: ReactNode;
  /** "With a key". */
  title: string;
  /** What it does: the card's note. */
  about?: ReactNode;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  /** Lines under the name: a hint with its link, a warning. */
  children?: ReactNode;
}) {
  const id = useId();
  const nameId = `${id}-name`;
  const noteId = `${id}-note`;
  return (
    <HelpOwner
      data-on={checked || undefined}
      className="flex min-w-0 flex-col gap-line rounded-card border border-border bg-surface p-card data-on:border-selected-mark"
    >
      <div className="flex items-center gap-3">
        <span
          aria-hidden="true"
          className="grid size-9 flex-none place-items-center rounded-control bg-muted-strong text-muted-foreground"
        >
          {glyph}
        </span>
        <span className="min-w-0 flex-1">
          <label
            id={nameId}
            htmlFor={id}
            data-on={checked || undefined}
            className="font-semibold text-foreground data-on:text-selected-label"
          >
            {title}
          </label>
        </span>
        <Switch
          id={id}
          checked={checked}
          onCheckedChange={onCheckedChange}
          aria-describedby={about === undefined ? undefined : noteId}
        />
      </div>
      {about === undefined ? null : (
        <HelpNote id={noteId} heading={title}>
          {about}
        </HelpNote>
      )}
      {children}
    </HelpOwner>
  );
}
