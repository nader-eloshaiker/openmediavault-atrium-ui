// SPDX-License-Identifier: GPL-3.0-or-later
// The top bar's upkeep chip (owner, 2027-01-01), for administrators: the NAS's updates and the restart
// after them, in one place that takes the reader through the whole job rather than an inbox of news.
// It shows only while there is something to do and leaves when it is done; there is nothing to
// dismiss. Pressing it opens a small panel: the waiting updates with Install and the way to the
// Updates page; the install's progress; Restart now or Later.
//
// It makes no call of its own on opening: the count and the restart come from the shell's
// System.getInformation (useSystemInformation), the list (Apt.enumerateUpgraded) is read only while
// updates wait, as a background read (UI-14), and the install is the Updates page's own task
// (useUpdateTasks), so it shows in the tasks menu and on the Updates page alike. Install and Restart
// each ask once (UpdatesInstallConfirm, the Power page's restart words) and run only from a press
// (UI-4). After Restart the chip waits for the NAS as the Power page does (useRestartWatch); sign-in
// follows with "The NAS restarted".
import {
  getAptEnumerateUpgradedQueryOptions,
  useSystemReboot,
} from "@atrium-ui/react-api-omv/generated";
import { isRpcError } from "@atrium-ui/react-api-omv/transport";
import {
  Button,
  ConfirmDialog,
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
  ServerMessage,
  UpkeepChip,
  type UpkeepStage,
} from "@atrium-ui/react-ui-components";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ShieldCheck } from "lucide-react";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useRestartWatch } from "../../hooks/useRestartWatch.ts";
import { useSystemInformation } from "../../hooks/useSystemInformation.ts";
import { useUpdateTasks } from "../../hooks/useUpdateTasks.ts";
import { pendingModules } from "../../pending/modules.ts";
import { useMemoryStore } from "../../shell/memoryStore.ts";
import { useShowTask } from "../../shell/taskDialog.ts";
import { actionStarted, type RestartWatch } from "../../system/powerModel.ts";
import { recordRestarting, systemSession } from "../../system/systemSession.ts";
import { upgradeSummary } from "../../system/updatesModel.ts";
import {
  installProgress,
  isSecurityUpdate,
  UPKEEP_LISTED,
  upkeepOrder,
  upkeepStage,
} from "../../system/upkeep.ts";

const RESTART_WORDS = {
  kernel: "system.updates.confirm.restart.kernel",
  openmediavault: "system.updates.confirm.restart.openmediavault",
  both: "system.updates.confirm.restart.both",
} as const;

export function UpkeepIndicator() {
  const { t } = useTranslation();
  const info = useSystemInformation();
  const memory = useMemoryStore(systemSession);
  const tasks = useUpdateTasks();
  const showTask = useShowTask();
  const reboot = useSystemReboot();
  // The panel is open for the stage it was opened on: a new stage (or none) closes it.
  const [openOn, setOpenOn] = useState<UpkeepStage | null>(null);
  const [confirm, setConfirm] = useState<"install" | "restart" | null>(null);
  const [restarting, setRestarting] = useState(false);
  const [wait, setWait] = useState<WaitView | null>(null);

  const updates = info.data?.availablePkgUpdates ?? 0;
  const restartNeeded = info.data?.rebootRequired === true;
  const list = useQuery({
    ...getAptEnumerateUpgradedQueryOptions({ request: { background: true } }),
    enabled: updates > 0,
    retry: false,
    refetchOnWindowFocus: false,
  });
  // A new count is a new list: read it again (the Updates page shares the same entry). The first
  // count is the query's own first read.
  const { refetch } = list;
  const listedForRef = useRef(updates);
  useEffect(() => {
    const before = listedForRef.current;
    listedForRef.current = updates;
    if (before !== updates && before > 0 && updates > 0) {
      void refetch();
    }
  }, [updates, refetch]);

  const packages = list.data ?? [];
  const security = packages.filter(isSecurityUpdate).length;
  // An install that ended is still "installing" until System.getInformation is read again after it:
  // the count and the restart it reports are from before the install until then.
  const installEnd =
    tasks.installTask?.state === "done"
      ? (tasks.installTask.endedAt ?? 0)
      : null;
  const settling = installEnd !== null && info.dataUpdatedAt <= installEnd;
  const { refetch: refetchInfo } = info;
  useEffect(() => {
    if (settling) {
      void refetchInfo();
    }
  }, [settling, refetchInfo]);
  const stage = upkeepStage({
    updates,
    restartNeeded,
    installing: tasks.installing || settling,
    restarting,
  });

  // The parcel drops in once when updates appear or their count rises, not on every page.
  const seen = memory.upkeepSeen;
  const arrival = updates > seen ? updates : null;
  useEffect(() => {
    if (updates !== seen) {
      systemSession.set({ upkeepSeen: updates });
    }
  }, [updates, seen]);

  const installCount = packages.length > 0 ? packages.length : updates;
  const updatesWord = t("upkeep.word", { count: updates });
  const label =
    stage === "installing"
      ? t("upkeep.installingLabel", { count: installCount })
      : stage === "restart"
        ? t("upkeep.restart")
        : stage === "restarting"
          ? t("upkeep.restartingLabel")
          : security > 0
            ? t("upkeep.labelSecurity", {
                updates: updatesWord,
                count: security,
              })
            : t("upkeep.label", { count: updates });
  const word =
    stage === "installing"
      ? t("upkeep.installing")
      : stage === "restart"
        ? t("upkeep.restart")
        : stage === "restarting"
          ? t("upkeep.restarting")
          : security > 0
            ? t("upkeep.wordSecurity", { updates: updatesWord, security })
            : updatesWord;
  const progress =
    stage !== "installing"
      ? 0
      : settling
        ? 1
        : installProgress(tasks.installTask?.output ?? "", installCount);

  const summary = upgradeSummary(packages);
  const restartWords =
    summary.restart.length === 0
      ? null
      : summary.restart.length === 2
        ? RESTART_WORDS.both
        : RESTART_WORDS[summary.restart[0] ?? "kernel"];
  const notApplied =
    info.data?.configDirty === true ||
    pendingModules(info.data?.dirtyModules).length > 0;

  const restartNow = () => {
    if (reboot.isPending) {
      return;
    }
    const started = () => {
      recordRestarting();
      setConfirm(null);
      setRestarting(true);
    };
    reboot.mutate(
      { data: { delay: 0 } },
      {
        onSuccess: started,
        onError: (error) => {
          if (
            actionStarted(
              isRpcError(error) ? error.kind : undefined,
              isRpcError(error) && error.unreadable,
            )
          ) {
            started();
          }
        },
      },
    );
  };

  return (
    <>
      <Popover
        open={stage !== null && openOn === stage}
        onOpenChange={(next) => setOpenOn(next ? stage : null)}
      >
        <PopoverTrigger
          render={
            <UpkeepChip
              stage={stage}
              label={label}
              word={word}
              short={stage === "updates" ? updates : undefined}
              sealed={security > 0}
              progress={progress}
              arrival={stage === "updates" ? arrival : null}
            />
          }
        />
        <PopoverContent>
          {stage === "updates" ? (
            <>
              <PopoverTitle>
                {t("upkeep.panel.updates", { count: updates })}
              </PopoverTitle>
              {security > 0 ? (
                <p className="text-sm text-foreground">
                  {t("upkeep.panel.security", { count: security })}
                </p>
              ) : null}
              {list.data === undefined ? (
                <p className="text-sm text-muted-foreground">
                  {t("upkeep.panel.loading")}
                </p>
              ) : (
                <UpdatesShortList packages={packages} />
              )}
              {restartWords === null ? null : (
                <p className="text-sm text-muted-foreground">
                  {t(restartWords)}
                </p>
              )}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Button
                  variant="primary"
                  size="sm"
                  disabled={tasks.checking}
                  onClick={() => {
                    setOpenOn(null);
                    setConfirm("install");
                  }}
                >
                  {t("upkeep.panel.install", { count: installCount })}
                </Button>
                <Button
                  variant="plain"
                  size="sm"
                  render={<Link to="/system/updatemgmt" />}
                  onClick={() => setOpenOn(null)}
                >
                  {t("upkeep.panel.review")}
                </Button>
              </div>
            </>
          ) : stage === "installing" ? (
            <>
              <PopoverTitle>
                {t("upkeep.panel.installingTitle", { count: installCount })}
              </PopoverTitle>
              <p className="text-sm text-muted-foreground">
                {t("upkeep.panel.installingText")}
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Button
                  variant="neutral"
                  size="sm"
                  onClick={() => {
                    const id = memory.updatesInstall;
                    setOpenOn(null);
                    if (id !== null) {
                      showTask(id);
                    }
                  }}
                >
                  {t("upkeep.panel.showProgress")}
                </Button>
              </div>
            </>
          ) : stage === "restart" ? (
            <>
              <PopoverTitle>{t("upkeep.panel.restartTitle")}</PopoverTitle>
              <p className="text-sm text-muted-foreground">
                {t("upkeep.panel.restartText")}
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    setOpenOn(null);
                    setConfirm("restart");
                  }}
                >
                  {t("upkeep.panel.restartNow")}
                </Button>
                <Button
                  variant="plain"
                  size="sm"
                  onClick={() => setOpenOn(null)}
                >
                  {t("upkeep.panel.later")}
                </Button>
              </div>
            </>
          ) : stage === "restarting" ? (
            <>
              <PopoverTitle>{t("upkeep.panel.restartingTitle")}</PopoverTitle>
              <RestartWait view={wait} />
            </>
          ) : null}
        </PopoverContent>
      </Popover>

      {restarting ? (
        <RestartWatcher
          onChange={setWait}
          onBack={() => {
            // Back with the session kept: nothing more to wait for.
            systemSession.set({ restarting: false });
            setRestarting(false);
            setWait(null);
          }}
        />
      ) : null}

      <ConfirmDialog
        open={confirm === "install"}
        onOpenChange={(next) => setConfirm(next ? "install" : null)}
        variant="destructive"
        title={t("system.updates.confirm.title", { count: installCount })}
        description={t("system.updates.confirm.text")}
        confirmLabel={t("system.updates.confirm.confirm", {
          count: installCount,
        })}
        cancelLabel={t("system.updates.confirm.cancel")}
        onConfirm={() => {
          setConfirm(null);
          tasks.install();
        }}
      >
        {restartWords === null ? null : (
          <p className="text-body text-foreground">{t(restartWords)}</p>
        )}
      </ConfirmDialog>

      <ConfirmDialog
        open={confirm === "restart"}
        onOpenChange={(next) => {
          setConfirm(next ? "restart" : null);
          if (!next) {
            reboot.reset();
          }
        }}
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
        error={
          reboot.error === null ? undefined : (
            <>
              {t("system.power.confirm.restart.failed")}{" "}
              {isRpcError(reboot.error) ? (
                <ServerMessage label={t("app.serverMessage")}>
                  {reboot.error.message}
                </ServerMessage>
              ) : null}
            </>
          )
        }
        onConfirm={restartNow}
      />
    </>
  );
}

/** The panel's short list: security updates first, then by name, the rest counted. */
function UpdatesShortList({
  packages,
}: {
  packages: readonly {
    name: string;
    version: string;
    repository: string;
  }[];
}) {
  const { t } = useTranslation();
  const ordered = upkeepOrder(packages);
  const listed = ordered.slice(0, UPKEEP_LISTED);
  const more = ordered.length - listed.length;
  return (
    <div className="flex flex-col gap-1.5">
      <ul
        aria-label={t("upkeep.panel.listLabel")}
        className="flex flex-col gap-1"
      >
        {listed.map((pkg) => (
          <li
            key={pkg.name}
            className="flex min-w-0 items-baseline gap-2 text-sm"
          >
            <span className="min-w-0 truncate font-mono text-foreground">
              {pkg.name}
            </span>
            {isSecurityUpdate(pkg) ? (
              <span className="inline-flex shrink-0 items-center self-center text-warning-label [&_svg]:size-3.5">
                <ShieldCheck aria-hidden="true" />
                <span className="sr-only">
                  {t("upkeep.panel.securityMark")}
                </span>
              </span>
            ) : null}
            <span className="ms-auto shrink-0 font-mono text-xs text-muted-foreground tabular-nums">
              {pkg.version}
            </span>
          </li>
        ))}
      </ul>
      {more > 0 ? (
        <p className="text-sm text-muted-foreground">
          {t("upkeep.panel.more", { count: more })}
        </p>
      ) : null}
    </div>
  );
}

/** The restart wait as the panel reads it: its state, and how to check again once it stopped. */
interface WaitView {
  state: RestartWatch;
  again: () => void;
}

/**
 * Waits for the NAS after Restart, as the Power page does (useRestartWatch), while the chip turns its
 * arc. Mounted only while restarting, outside the panel, so the wait runs with the panel closed.
 */
function RestartWatcher({
  onChange,
  onBack,
}: {
  onChange: (view: WaitView) => void;
  onBack: () => void;
}) {
  const { state, again } = useRestartWatch();
  // Only a new state is news; the callbacks are read as they are then.
  const report = useEffectEvent((next: RestartWatch) => {
    onChange({ state: next, again });
    if (next.phase === "back") {
      onBack();
    }
  });
  useEffect(() => {
    report(state);
  }, [state]);
  return null;
}

/** What the restart wait says in the panel, and Check again when it stopped. */
function RestartWait({ view }: { view: WaitView | null }) {
  const { t } = useTranslation();
  const state = view?.state;
  return (
    <>
      <p role="status" className="text-sm text-muted-foreground">
        {state?.phase === "stopped"
          ? t("upkeep.panel.restartingStopped")
          : state?.phase === "waiting" && state.down
            ? t("upkeep.panel.restartingDown")
            : t("upkeep.panel.restartingWait")}
      </p>
      {state?.phase === "stopped" ? (
        <div className="flex pt-1">
          <Button variant="neutral" size="sm" onClick={() => view?.again()}>
            {t("upkeep.panel.checkAgain")}
          </Button>
        </div>
      ) : null}
    </>
  );
}
