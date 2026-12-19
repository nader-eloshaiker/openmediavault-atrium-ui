// SPDX-License-Identifier: GPL-3.0-or-later
// One action as a settings row (redesign-users 3.6, 3.9; the shares page's "Remove or delete" rows):
// its icon with no tile (RowIcon), its title and one line of what it does, the reason it cannot be done now
// under the line when there is one, and its button at the end (under the words below 640px). Under a
// section heading that already has the icon and says the same words, the row leaves out its own icon
// and title (one icon per heading; no label that repeats the heading). The
// button is the caller's, so it keeps its own ref, its dialog and its unavailable state. The row
// opens nothing, so it has no hover. The row is as wide as its words and its button, so the button
// stands at the end of the words, never at the far edge of the column (owner, 2026-12-19: no
// negative space as a pattern).
import { RowIcon } from "@atrium-ui/react-ui-components";
import type { ReactElement, ReactNode } from "react";

export function ActionRow({
  icon,
  title,
  line,
  blocked = null,
  blockedId,
  action = null,
}: {
  /** One icon, lucide or the custom set, with no size of its own: the row sets it. */
  icon?: ReactElement;
  title?: ReactNode;
  line: ReactNode;
  /** Why the action cannot be done now; the button names it with aria-describedby. */
  blocked?: ReactNode;
  blockedId?: string;
  action?: ReactNode;
}) {
  const iconed = icon !== undefined;
  return (
    <div
      className={
        iconed
          ? "grid max-w-3xl grid-cols-[36px_minmax(0,1fr)] sm:w-fit items-start gap-x-3.5 gap-y-2 sm:grid-cols-[36px_minmax(0,1fr)_auto] sm:items-center"
          : "grid max-w-3xl grid-cols-[minmax(0,1fr)] sm:w-fit items-start gap-x-6 gap-y-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
      }
    >
      {iconed ? <RowIcon size="lg">{icon}</RowIcon> : null}
      <div className="flex min-w-0 flex-col gap-0.5">
        {title === undefined ? null : (
          <span className="font-semibold text-foreground [overflow-wrap:anywhere]">
            {title}
          </span>
        )}
        <div
          className={
            title === undefined
              ? "max-w-prose text-body text-foreground"
              : "max-w-prose text-sm text-muted-foreground"
          }
        >
          {line}
        </div>
        {blocked === null ? null : (
          <div id={blockedId} className="mt-1 text-sm text-foreground">
            {blocked}
          </div>
        )}
      </div>
      {action === null ? null : (
        <div className={iconed ? "col-start-2 sm:col-start-3" : undefined}>
          {action}
        </div>
      )}
    </div>
  );
}
