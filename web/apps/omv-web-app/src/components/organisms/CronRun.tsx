// SPDX-License-Identifier: GPL-3.0-or-later
// Running a scheduled task now (docs/design/redesign-system.md 13; UI-8): the confirmation names the
// command and the account it runs as; as root the word "run" is typed first, since the command can
// then change anything on the NAS. On confirm Cron.execute starts in the one task registry (the handle
// stays in the task helper, UI-5) and its output streams into the log on the task's page; the end says
// whether the command finished or the exit code it failed with, and keeps the output.
import { useCronExecute } from "@atrium-ui/react-api-omv/generated";
import { taskRegistry, useTask } from "@atrium-ui/react-api-omv/tasks";
import {
  Button,
  ConfirmDialog,
  StatusPill,
  TaskLog,
  TypeToConfirmDialog,
} from "@atrium-ui/react-ui-components";
import { useEffect, useRef } from "react";
import { Trans, useTranslation } from "react-i18next";
import { startTask } from "../../filesystems/fsTasks.ts";
import { useFormat } from "../../format/useFormat.ts";
import { useNow } from "../../hooks/useNow.ts";
import { failureOutput, runLines } from "../../services/trialOutput.ts";
import { TASK_STATUS } from "../../shell/taskView.ts";
import { runsAsRoot } from "../../system/cronModel.ts";
import { forgetCronRun, recordCronRun } from "../../system/systemSession.ts";

/** What a run needs to know about its task, all from the task as read. */
export interface CronRunTarget {
  uuid: string;
  /** The task's name for titles: its tags, or the head of its command. */
  name: string;
  command: string;
  username: string;
}

/** The word typed before a run as root. */
export const RUN_WORD = "run";

/** The command in a sentence: in code type, kept to one line. */
function CommandText({ children }: { children?: string }) {
  return (
    <code className="font-mono [overflow-wrap:anywhere]" dir="ltr">
      {children}
    </code>
  );
}

/** The confirmation; on confirm the run starts and the dialog closes. */
export function CronRunConfirm({
  target,
  onClose,
  onStarted,
}: {
  target: CronRunTarget | null;
  onClose: () => void;
  onStarted?: (taskId: number) => void;
}) {
  const { t } = useTranslation();
  const execute = useCronExecute();
  const root = target !== null && runsAsRoot(target.username);
  const start = () => {
    if (target === null) {
      return;
    }
    const { uuid, name } = target;
    const task = startTask(t("system.cron.run.task", { name }), () =>
      execute.mutateAsync({ data: { uuid } }),
    );
    recordCronRun(uuid, task.id);
    onClose();
    onStarted?.(task.id);
  };
  const common = {
    open: target !== null,
    onOpenChange: (open: boolean) => {
      if (!open) {
        onClose();
      }
    },
    title: t("system.cron.run.title", { name: target?.name ?? "" }),
    description: (
      <span className="flex flex-col gap-2">
        <span>
          <Trans
            i18nKey="system.cron.run.body"
            values={{
              command: target?.command ?? "",
              user: target?.username ?? "",
            }}
            components={{ command: <CommandText />, user: <strong /> }}
          />
        </span>
        <span>
          {root ? t("system.cron.run.rootNote") : t("system.cron.run.note")}
        </span>
      </span>
    ),
    confirmLabel: t("system.cron.run.confirm"),
    cancelLabel: t("system.cron.run.cancel"),
    onConfirm: start,
  };
  return root ? (
    <TypeToConfirmDialog
      {...common}
      confirmText={RUN_WORD}
      prompt={t("system.cron.run.typePrompt", { word: RUN_WORD })}
    />
  ) : (
    <ConfirmDialog {...common} />
  );
}

/** The newest lines kept on screen. */
const SCREEN_LINES = 10_000;

/** A run: its title, state, time, the output as it arrives, Stop, and the result with the output kept. */
export function CronRunTask({
  uuid,
  taskId,
  name,
  onRunAgain,
  focusOnMount = false,
}: {
  uuid: string;
  taskId: number;
  name: string;
  onRunAgain?: () => void;
  /** Started just now: focus moves to the run's heading. */
  focusOnMount?: boolean;
}) {
  const { t } = useTranslation();
  const format = useFormat();
  const { task, stop } = useTask(taskId);
  const running = task?.state === "running";
  const now = useNow(running ? 1000 : null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (focusOnMount) {
      headingRef.current?.focus();
    }
  }, [focusOnMount, taskId]);
  if (task === undefined) {
    return null;
  }
  const failure =
    task.error === undefined ? null : failureOutput(task.error.message);
  // The output once: OMV's failing poll repeats what the command printed (runLines).
  const lines = runLines(task.output, task.error?.message);
  const elapsed = Math.max(
    0,
    Math.floor(((task.endedAt ?? now) - task.startedAt) / 1000),
  );
  let result: string | null = null;
  switch (task.state) {
    case "done":
      result = t("system.cron.run.done");
      break;
    case "failed":
      result =
        failure?.exitCode == null
          ? t("system.cron.run.failed")
          : t("system.cron.run.exitCode", { code: failure.exitCode });
      break;
    case "stopped":
      result = t("system.cron.run.stopped");
      break;
    case "running":
      break;
  }
  const headingId = `cron-run-${String(taskId)}`;
  return (
    <section className="flex flex-col gap-2" aria-labelledby={headingId}>
      <div className="flex flex-wrap items-center gap-2">
        <h3
          ref={headingRef}
          id={headingId}
          tabIndex={-1}
          className="text-base font-semibold outline-hidden"
        >
          {t("system.cron.run.task", { name })}
        </h3>
        <StatusPill status={TASK_STATUS[task.state]}>
          {t(`tasks.${task.state}`)}
        </StatusPill>
        <span className="text-sm text-muted-foreground tabular-nums">
          {format.duration(elapsed)}
        </span>
      </div>
      <TaskLog
        lines={lines}
        label={t("system.cron.run.outputLabel", { name })}
        copyLabel={t("tasks.copy")}
        copiedLabel={t("tasks.copied")}
        selectedLabel={t("tasks.selected")}
        download={{
          label: t("tasks.download"),
          fileName: t("system.cron.run.file"),
        }}
        emptyLabel={t(running ? "tasks.waiting" : "tasks.noOutput")}
        cap={{ lines: SCREEN_LINES, label: () => t("runJob.task.cap") }}
        stop={
          running
            ? {
                label: t("system.cron.run.stop"),
                title: t("system.cron.run.stopTitle", { name }),
                description: t("system.cron.run.stopBody"),
                confirmLabel: t("system.cron.run.stopConfirm"),
                cancelLabel: t("system.cron.run.cancel"),
                onStop: () => {
                  requestAnimationFrame(() => headingRef.current?.focus());
                  void stop();
                },
              }
            : undefined
        }
        endMessage={
          result === null ? undefined : (
            <span className="flex flex-wrap items-center gap-2">
              <StatusPill status={TASK_STATUS[task.state]}>
                {t(`tasks.${task.state}`)}
              </StatusPill>
              <span>{result}</span>
            </span>
          )
        }
      />
      {task.state !== "running" ? (
        <div className="flex flex-wrap gap-2">
          {onRunAgain === undefined ? null : (
            <Button variant="neutral" onClick={onRunAgain}>
              {t("system.cron.run.again")}
            </Button>
          )}
          <Button
            variant="neutral"
            onClick={() => {
              taskRegistry.dismiss(task.id);
              forgetCronRun(uuid);
            }}
          >
            {t("system.cron.run.dismiss")}
          </Button>
        </div>
      ) : null}
    </section>
  );
}
