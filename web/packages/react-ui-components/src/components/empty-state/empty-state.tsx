// SPDX-License-Identifier: GPL-3.0-or-later
import { CircleAlert } from "lucide-react";
import type * as React from "react";
import { cn } from "../../utils";
import { ServerMessage } from "../text/server-message";

/*
 * The drawings stand for what is missing, as a dashed outline in the tertiary ink with no plate
 * (visual foundation 9; the services pages first drew them, redesign-services 2.2). Decorative: the
 * words say it. Each is drawn on a 96 by 80 box so the words beside them start at one place.
 */
const GHOST =
  "fill-none stroke-tertiary-foreground stroke-[1.5] [stroke-dasharray:4_4] [stroke-linecap:round] [stroke-linejoin:round]";

const DRAWINGS = {
  // An empty list: three rows with nothing in them.
  list: (
    <>
      <rect x={12} y={14} width={72} height={14} rx={4} className={GHOST} />
      <rect x={12} y={33} width={72} height={14} rx={4} className={GHOST} />
      <rect x={12} y={52} width={72} height={14} rx={4} className={GHOST} />
    </>
  ),
  // A shared folder that is not there yet.
  folder: (
    <path
      d="M14 18H38L45 25H82a4 4 0 0 1 4 4V62a4 4 0 0 1-4 4H14a4 4 0 0 1-4-4V22a4 4 0 0 1 4-4Z"
      className={GHOST}
    />
  ),
  // A user that is not there yet.
  person: (
    <>
      <circle cx={48} cy={30} r={13} className={GHOST} />
      <path d="M24 70a24 24 0 0 1 48 0" className={GHOST} />
    </>
  ),
  // A search that found nothing.
  search: (
    <>
      <circle cx={42} cy={36} r={20} className={GHOST} />
      <path d="M57 51 74 68" className={GHOST} />
    </>
  ),
} as const;

type EmptyDrawing = keyof typeof DRAWINGS;

interface EmptyStateProps extends Omit<React.ComponentProps<"div">, "title"> {
  /**
   * `empty`: nothing here yet, with the action that creates it. `filtered`: a filter hides everything,
   * with the action that clears it. `error`: the list could not be read, with a retry. "No disks found"
   * and "could not read disks" are different states and look different (style guide 5.9): the empty
   * and filtered states draw what is missing as a dashed outline beside their words; the error state
   * has no drawing, its alert icon before its words, a retry and the server's message.
   */
  variant?: "empty" | "filtered" | "error";
  /** A short heading. For `error`, says what could not be read: "Could not read the disks". */
  title?: React.ReactNode;
  /** One plain sentence: what belongs here, or what went wrong and what to do. */
  children: React.ReactNode;
  /** For `error`: the backend's own words, shown second and labelled as from the server (UI-9). */
  serverMessage?: { label: React.ReactNode; text: string };
  /** One control: create, clear the filter, or try again. */
  action?: React.ReactNode;
  /**
   * What is missing, drawn as a dashed outline: a list (the default), a shared folder, a user, or a
   * search (the default for `filtered`). Not drawn for `error`.
   */
  drawing?: EmptyDrawing;
  /** The icon of the thing that belongs here, drawn faint in place of the outline: a file system. */
  icon?: React.ReactElement;
}

/**
 * What a list or a section shows when it has nothing to show, or could not be read: one design
 * everywhere. Never a void with words centred in it: the drawing of what is missing stands at the
 * start of the line and the words beside it, then the one action. Neutral in every variant: a read
 * that failed is not a monitored thing in a failed state, so it takes no status red (2.1).
 */
function EmptyState({
  variant = "empty",
  title,
  children,
  serverMessage,
  action,
  drawing,
  icon,
  className,
  ...props
}: EmptyStateProps) {
  const error = variant === "error";
  const words = (
    <div className="flex min-w-0 max-w-prose flex-col items-start gap-pair">
      {title ? (
        <p className="text-body font-medium text-foreground">{title}</p>
      ) : null}
      <p
        className={cn(
          "text-body",
          title
            ? error
              ? "text-foreground"
              : "text-muted-foreground"
            : "font-medium text-foreground",
        )}
      >
        {children}
      </p>
      {serverMessage ? (
        <ServerMessage label={serverMessage.label} className="w-full">
          {serverMessage.text}
        </ServerMessage>
      ) : null}
      {action ? <div className="mt-line">{action}</div> : null}
    </div>
  );
  // Inside a table's state row, the state keeps the cells' padding off the frame's edge.
  const inTable =
    "in-data-[slot=table-state-row]:px-cell-x in-data-[slot=table-state-row]:py-8";
  if (error) {
    return (
      <div
        data-slot="empty-state"
        data-variant={variant}
        role="alert"
        className={cn("flex items-start gap-3", inTable, className)}
        {...props}
      >
        <CircleAlert
          aria-hidden="true"
          className="mt-0.5 size-5 shrink-0 text-foreground"
        />
        {words}
      </div>
    );
  }
  const shown = drawing ?? (variant === "filtered" ? "search" : "list");
  return (
    <div
      data-slot="empty-state"
      data-variant={variant}
      className={cn(
        "flex flex-wrap items-center gap-x-6 gap-y-3",
        inTable,
        className,
      )}
      {...props}
    >
      {icon ? (
        <span
          aria-hidden="true"
          data-slot="empty-state-drawing"
          className="grid h-20 w-24 flex-none place-items-center text-tertiary-foreground [&>svg]:size-12 [&>svg]:[stroke-width:1.25]"
        >
          {icon}
        </span>
      ) : (
        <svg
          aria-hidden="true"
          data-slot="empty-state-drawing"
          viewBox="0 0 96 80"
          width={96}
          height={80}
          className="block flex-none"
        >
          {DRAWINGS[shown]}
        </svg>
      )}
      {words}
    </div>
  );
}

export { EmptyState };
export type { EmptyDrawing, EmptyStateProps };
