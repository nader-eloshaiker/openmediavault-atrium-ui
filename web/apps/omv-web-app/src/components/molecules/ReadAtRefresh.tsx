// SPDX-License-Identifier: GPL-3.0-or-later
// When a page last read what it shows, and the text button that reads it again: one line, one look on
// every page ("Read at 05:11:47 PM." then Refresh). The time is the read's own (`dataUpdatedAt`), so
// a background read moves it too. Not a live region by default: a page that announces its own
// Refresh says so once, through its announcer, and a poll must not be heard.
import { Button, cn } from "@atrium-ui/react-ui-components";
import type { Ref } from "react";
import { useTranslation } from "react-i18next";
import { useFormat } from "../../format/useFormat.ts";

export function ReadAtRefresh({
  at,
  refreshing,
  onRefresh,
  buttonRef,
  live = false,
  className,
}: {
  /** When the data shown was read, in milliseconds; nothing is shown before the first read. */
  at: number;
  refreshing: boolean;
  onRefresh: () => void;
  /** The Refresh button, for a page that returns focus to it. */
  buttonRef?: Ref<HTMLButtonElement>;
  /** Announce the new time when it changes (a page with no announcer of its own). */
  live?: boolean;
  className?: string;
}) {
  const { t } = useTranslation();
  const format = useFormat();
  if (at <= 0) {
    return null;
  }
  return (
    <p
      data-slot="read-at-refresh"
      className={cn(
        "flex items-center gap-2 text-sm whitespace-nowrap text-muted-foreground tabular-nums",
        className,
      )}
    >
      <span role={live ? "status" : undefined}>
        {t("common.readAt", { time: format.clock(at) })}
      </span>
      <Button
        ref={buttonRef}
        variant="ghost"
        size="sm"
        loading={refreshing}
        onClick={refreshing ? undefined : onRefresh}
      >
        {refreshing ? t("common.refreshing") : t("common.refresh")}
      </Button>
    </p>
  );
}
