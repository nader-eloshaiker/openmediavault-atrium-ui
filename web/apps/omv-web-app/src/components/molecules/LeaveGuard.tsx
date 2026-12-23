// SPDX-License-Identifier: GPL-3.0-or-later
// Unsaved changes on leaving (phase 3 design 0.4): navigation inside the app asks first with the
// confirmation dialog; a reload or closing the tab gets the browser's own prompt. The session ending
// is never held up (the idle warning comes first, and sign-in must show). Form contents are never
// written anywhere to survive this (UI-6, UI-13).
//
// One question per leave (owner, 2026-12-23: "it should be 1"). Once the person says "Leave" in the
// dialog, the browser's prompt is off for that leave: the way out can still unload the document (the
// router reloads the page when the next page's code is gone after an update), and the browser would
// then ask the same question again. It is on again once the app shows another address with this
// guard still in place (the page stayed), or when the person is asked again.
import { ConfirmDialog } from "@atrium-ui/react-ui-components";
import { useBlocker, useRouterState } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";

/** A page's own words for the question, where it has them (a shared folder's page, 2.8). */
export interface LeaveWords {
  title: string;
  body: string;
  confirm: string;
  cancel: string;
}

export function LeaveGuard({
  when,
  words,
}: {
  when: boolean;
  words?: LeaveWords;
}) {
  const { t } = useTranslation();
  // The blocker reads the latest value, not the one of the render that registered it.
  const whenRef = useRef(when);
  whenRef.current = when;
  // Set when the person confirmed leaving in the dialog: the browser does not ask again.
  const leavingRef = useRef(false);
  // The address the app has finished moving to (not the one it is on its way to).
  const shown = useRouterState({ select: (s) => s.resolvedLocation?.href });
  useEffect(() => {
    // The app now shows another address and this guard is still here: the page stayed.
    leavingRef.current = false;
  }, [shown]);
  const blocker = useBlocker({
    shouldBlockFn: ({ next }) => {
      leavingRef.current = false;
      return whenRef.current && next.pathname !== "/sign-in";
    },
    enableBeforeUnload: () => whenRef.current && !leavingRef.current,
    withResolver: true,
  });
  return (
    <ConfirmDialog
      open={blocker.status === "blocked"}
      onOpenChange={(open) => {
        if (!open) {
          blocker.reset?.();
        }
      }}
      title={words?.title ?? t("leave.title")}
      description={words?.body ?? t("leave.body")}
      confirmLabel={words?.confirm ?? t("leave.confirm")}
      cancelLabel={words?.cancel ?? t("leave.cancel")}
      onConfirm={() => {
        leavingRef.current = true;
        blocker.proceed?.();
      }}
    />
  );
}
