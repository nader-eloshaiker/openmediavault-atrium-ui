// SPDX-License-Identifier: GPL-3.0-or-later
// A file permission save's run on the File permissions page (slice 23): its heading, which takes focus
// when the run starts, the output of chown and setfacl on the terminal pair, Stop behind a plain
// confirmation while it runs, and the result. The server's words of a failure are in the save bar,
// beside Try again. The task is the registry's, by its id: the handle stays in the task helper (UI-5).
import { useTask } from "@atrium-ui/react-api-omv/tasks";
import { Button, StatusPill, TaskLog } from "@atrium-ui/react-ui-components";
import { useState, type RefObject } from "react";
import { useTranslation } from "react-i18next";
import { isolateName } from "../../format/isolate.ts";
import { emptyOutputKey, taskLines } from "../../shell/taskView.ts";

export function FileAclRun({
  taskId,
  folder,
  headingRef,
  onDismiss,
}: {
  taskId: number;
  /** The folder's name when the run started. */
  folder: string;
  headingRef: RefObject<HTMLHeadingElement | null>;
  onDismiss: () => void;
}) {
  const { t } = useTranslation();
  const { task, stop } = useTask(taskId);
  const [stopping, setStopping] = useState(false);
  if (task === undefined) {
    return null;
  }
  const name = isolateName(folder);
  const label = t("fileAcl.run.label", { folder: name });
  let end = null;
  if (task.state === "done") {
    end = (
      <span className="flex flex-wrap items-center gap-2">
        <StatusPill status="succeeded">{t("tasks.done")}</StatusPill>
        <span>{t("fileAcl.run.done", { folder: name })}</span>
      </span>
    );
  } else if (task.state === "stopped") {
    end = (
      <span className="flex flex-wrap items-center gap-2">
        <StatusPill status="cancelled">{t("tasks.stopped")}</StatusPill>
        <span>{t("fileAcl.run.stopped")}</span>
      </span>
    );
  } else if (task.state === "failed") {
    end = (
      <span className="flex flex-wrap items-center gap-2">
        <StatusPill status="failed">{t("tasks.failed")}</StatusPill>
        <span>{t("fileAcl.run.failed", { folder: name })}</span>
      </span>
    );
  }
  return (
    <section aria-label={label} className="flex max-w-3xl flex-col gap-pair">
      <h2
        ref={headingRef}
        tabIndex={-1}
        className="text-section text-foreground outline-hidden"
      >
        {label}
      </h2>
      <TaskLog
        lines={taskLines(task.output)}
        label={t("fileAcl.run.output", { folder: name })}
        copyLabel={t("tasks.copy")}
        copiedLabel={t("tasks.copied")}
        selectedLabel={t("tasks.selected")}
        emptyLabel={t(emptyOutputKey(task))}
        endMessage={end}
        stop={
          task.state === "running"
            ? {
                label: t("fileAcl.run.stop"),
                title: t("fileAcl.run.stopTitle", { folder: name }),
                description: t("fileAcl.run.stopBody"),
                confirmLabel: t("fileAcl.run.stopConfirm"),
                cancelLabel: t("fileAcl.run.stopCancel"),
                pending: stopping,
                onStop: () => {
                  setStopping(true);
                  void stop().finally(() => setStopping(false));
                },
              }
            : undefined
        }
      />
      {task.state === "running" ? null : (
        <div>
          <Button variant="neutral" size="sm" onClick={onDismiss}>
            {t("fileAcl.run.dismiss")}
          </Button>
        </div>
      )}
    </section>
  );
}
