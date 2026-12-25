// SPDX-License-Identifier: GPL-3.0-or-later
// "Find ZFS file systems" (slice 23): the plugin's discovery, which gives every ZFS file system on the
// imported pools OMV's entry, so it can hold shared folders. One dialog holds its one choice and its
// one confirmation: removing the entries of file systems not found now is off by default, and said in
// full, because a pool that is not imported at the moment counts as not found, and the shared folders
// on its file systems lose their place. It runs as a task in the one registry (its handle stays in the
// task helper, UI-5), its output under the button, and the page reads its lists again when it ends.
import {
  Button,
  CheckboxField,
  InlineAlert,
} from "@atrium-ui/react-ui-components";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { startTask } from "../../filesystems/fsTasks.ts";
import { useZfsApi } from "../../hooks/useZfsApi.ts";
import {
  CheckedDialog,
  type CheckedPhase,
} from "../molecules/CheckedDialog.tsx";
import { StepTask } from "../molecules/StepTask.tsx";

type Run =
  | { kind: "running"; id: number }
  | { kind: "done"; id: number }
  | { kind: "failed"; id: number };

export function ZfsDiscover({
  unknown,
  onDone,
}: {
  /** How many ZFS file systems the system lists that OMV has no entry for. */
  unknown: number;
  /** Reads the page's lists again. */
  onDone: () => Promise<unknown>;
}) {
  const { t } = useTranslation();
  const api = useZfsApi();
  const openerRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [deleteStale, setDeleteStale] = useState(false);
  const [run, setRun] = useState<Run | null>(null);
  const phase: CheckedPhase = { kind: "confirm" };
  const running = run?.kind === "running";
  const label = t("filesystems.discover.task");

  const confirm = () => {
    if (running) {
      return;
    }
    const started = startTask(label, api.discover(deleteStale));
    setRun({ kind: "running", id: started.id });
    setOpen(false);
    void started.settled.then(async (task) => {
      await onDone();
      setRun({
        kind: task.state === "done" ? "done" : "failed",
        id: started.id,
      });
    });
  };

  return (
    <div className="flex flex-col gap-pair">
      {unknown > 0 ? (
        <p className="max-w-prose">
          {t("filesystems.zfsUnknown", { count: unknown })}
        </p>
      ) : null}
      <div className="flex flex-wrap items-center gap-3">
        <Button
          ref={openerRef}
          variant={unknown > 0 ? "primary" : "neutral"}
          loading={running}
          onClick={() => {
            setDeleteStale(false);
            setOpen(true);
          }}
        >
          {running
            ? t("filesystems.discover.running")
            : t("filesystems.discover.open")}
        </Button>
        {unknown > 0 ? null : (
          <span className="max-w-prose text-muted-foreground">
            {t("filesystems.discover.line")}
          </span>
        )}
      </div>
      {run === null ? null : (
        <div className="flex max-w-prose flex-col gap-1">
          <p role="status" className="empty:hidden">
            {run.kind === "done" ? t("filesystems.discover.done") : ""}
          </p>
          {run.kind === "failed" ? (
            <InlineAlert
              tone="critical"
              title={t("filesystems.discover.failed")}
            />
          ) : null}
          <StepTask
            taskId={run.id}
            label={label}
            failed={run.kind === "failed"}
          />
        </div>
      )}
      <CheckedDialog
        open={open}
        onClose={() => setOpen(false)}
        phase={phase}
        checkingTitle=""
        checkingLabel=""
        destructive={deleteStale}
        title={t("filesystems.discover.dialogTitle")}
        description={t("filesystems.discover.effect")}
        confirmLabel={
          deleteStale
            ? t("filesystems.discover.confirmStale")
            : t("filesystems.discover.confirm")
        }
        recheckingLabel=""
        runningLabel={t("filesystems.discover.running")}
        cancelLabel={t("zfsDevice.cancel")}
        closeLabel={t("zfsDevice.close")}
        onConfirm={confirm}
        openerRef={openerRef}
      >
        <CheckboxField
          label={t("filesystems.discover.deleteStale")}
          hint={t("filesystems.discover.deleteStaleHint")}
          hintKind="must-see"
          warning={
            deleteStale
              ? t("filesystems.discover.deleteStaleWarning")
              : undefined
          }
          checked={deleteStale}
          onCheckedChange={(on: boolean) => setDeleteStale(on)}
        />
      </CheckedDialog>
    </div>
  );
}
