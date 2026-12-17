// SPDX-License-Identifier: GPL-3.0-or-later
// Restart, Shut down and Standby on the Power page (docs/design/redesign-system.md 5; UI-8). Each opens
// a confirmation that says what happens: every connection stops; after a shut down nobody reaches the
// NAS until someone turns it on, so that one is typed ("shut down"). Standby names what this NAS will
// do (suspend, hibernate, both, or shut down when that is all it can do, typed as well). Restart is
// the accent only while OMV reports a restart is needed. Each call is made once, with no delay; with
// no delay the NAS may act before it answers, so a reply that never comes counts as done
// (powerModel.actionStarted). Nothing retries by itself (UI-14).
import {
  useSystemReboot,
  useSystemShutdown,
  useSystemStandby,
} from "@atrium-ui/react-api-omv/generated";
import { isRpcError } from "@atrium-ui/react-api-omv/transport";
import {
  Button,
  ConfirmDialog,
  ServerMessage,
  TypeToConfirmDialog,
} from "@atrium-ui/react-ui-components";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { actionStarted, type StandbyMode } from "../../system/powerModel.ts";

export type PowerAction = "restart" | "shutdown" | "standby";

/** What follows a call the NAS took: the page's state after it. */
export type PowerAfter =
  | { kind: "restart" }
  | { kind: "shutdown" }
  | { kind: "standby"; mode: StandbyMode };

export function PowerActions({
  restartNeeded,
  notApplied,
  standby,
  onStarted,
}: {
  /** OMV says a restart is needed after updates. */
  restartNeeded: boolean;
  /** Changes are saved and not applied. */
  notApplied: boolean;
  /** What standby does on this NAS. */
  standby: StandbyMode;
  onStarted: (after: PowerAfter) => void;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState<PowerAction | null>(null);
  const reboot = useSystemReboot();
  const shutdown = useSystemShutdown();
  const standbyCall = useSystemStandby();
  const calls = { restart: reboot, shutdown, standby: standbyCall };

  const close = () => {
    setOpen(null);
    reboot.reset();
    shutdown.reset();
    standbyCall.reset();
  };

  const run = (action: PowerAction) => {
    const call = calls[action];
    if (call.isPending) {
      return;
    }
    const after: PowerAfter =
      action === "standby"
        ? { kind: "standby", mode: standby }
        : { kind: action };
    call.mutate(
      { data: { delay: 0 } },
      {
        onSuccess: () => onStarted(after),
        onError: (error) => {
          if (
            actionStarted(
              isRpcError(error) ? error.kind : undefined,
              isRpcError(error) && error.unreadable,
            )
          ) {
            onStarted(after);
          }
        },
      },
    );
  };

  const errorOf = (action: PowerAction) => {
    const error = calls[action].error;
    return error === null ? undefined : (
      <>
        {t(`system.power.confirm.${action}.failed`)}{" "}
        {isRpcError(error) ? (
          <ServerMessage label={t("app.serverMessage")}>
            {error.message}
          </ServerMessage>
        ) : null}
      </>
    );
  };

  const onOpenChange = (next: boolean) => {
    if (!next) {
      close();
    }
  };

  const standbyShutsDown = standby === "poweroff";

  return (
    <div className="flex flex-wrap gap-2">
      <Button
        variant={restartNeeded ? "primary" : "neutral"}
        onClick={() => setOpen("restart")}
      >
        {t("system.power.actions.restart")}
      </Button>
      <Button variant="neutral" onClick={() => setOpen("shutdown")}>
        {t("system.power.actions.shutdown")}
      </Button>
      <Button variant="neutral" onClick={() => setOpen("standby")}>
        {t("system.power.actions.standby")}
      </Button>

      <ConfirmDialog
        open={open === "restart"}
        onOpenChange={onOpenChange}
        variant="destructive"
        title={t("system.power.confirm.restart.title")}
        description={
          notApplied
            ? `${t("system.power.confirm.restart.text")} ${t("system.power.confirm.restart.notApplied")}`
            : t("system.power.confirm.restart.text")
        }
        confirmLabel={t("system.power.confirm.restart.confirm")}
        cancelLabel={t("system.power.confirm.cancel")}
        pending={reboot.isPending}
        error={errorOf("restart")}
        onConfirm={() => run("restart")}
      />

      <TypeToConfirmDialog
        open={open === "shutdown"}
        onOpenChange={onOpenChange}
        title={t("system.power.confirm.shutdown.title")}
        description={t("system.power.confirm.shutdown.text")}
        confirmText={t("system.power.confirm.typed")}
        prompt={t("system.power.confirm.typedPrompt", {
          text: t("system.power.confirm.typed"),
        })}
        confirmLabel={t("system.power.confirm.shutdown.confirm")}
        cancelLabel={t("system.power.confirm.cancel")}
        pending={shutdown.isPending}
        error={errorOf("shutdown")}
        onConfirm={() => run("shutdown")}
      />

      {standbyShutsDown ? (
        <TypeToConfirmDialog
          open={open === "standby"}
          onOpenChange={onOpenChange}
          title={t("system.power.confirm.standby.title")}
          description={t("system.power.confirm.standby.text.poweroff")}
          confirmText={t("system.power.confirm.typed")}
          prompt={t("system.power.confirm.typedPrompt", {
            text: t("system.power.confirm.typed"),
          })}
          confirmLabel={t("system.power.confirm.shutdown.confirm")}
          cancelLabel={t("system.power.confirm.cancel")}
          pending={standbyCall.isPending}
          error={errorOf("standby")}
          onConfirm={() => run("standby")}
        />
      ) : (
        <ConfirmDialog
          open={open === "standby"}
          onOpenChange={onOpenChange}
          variant="destructive"
          title={t("system.power.confirm.standby.title")}
          description={t(`system.power.confirm.standby.text.${standby}`)}
          confirmLabel={t(`system.power.confirm.standby.confirm.${standby}`)}
          cancelLabel={t("system.power.confirm.cancel")}
          pending={standbyCall.isPending}
          error={errorOf("standby")}
          onConfirm={() => run("standby")}
        />
      )}
    </div>
  );
}
