// SPDX-License-Identifier: GPL-3.0-or-later
// The Updates page's three tasks (docs/design/redesign-system.md 8): check for updates (Apt.update),
// install them all (Apt.upgrade) and read a package's change log (Apt.getChangeLog). Each runs in the one
// task registry, so it keeps running while the person moves to another page, and its output opens in
// the shared task dialog. Only the registry's ids are kept, in the session's memory (systemSession);
// the handle never leaves the task helper (UI-5). Each starts from a press on the page, never on
// opening it (UI-4).
import type { AptUpgradePackage } from "@atrium-ui/react-api-omv/generated";
import {
  useAptGetChangeLog,
  useAptUpdate,
  useAptUpgrade,
} from "@atrium-ui/react-api-omv/generated";
import { taskRegistry, useTask } from "@atrium-ui/react-api-omv/tasks";
import { isRpcError } from "@atrium-ui/react-api-omv/transport";
import { useTranslation } from "react-i18next";
import { useMemoryStore } from "../shell/memoryStore.ts";
import { useShowTask } from "../shell/taskDialog.ts";
import { systemSession } from "../system/systemSession.ts";

export function useUpdateTasks() {
  const { t } = useTranslation();
  const showTask = useShowTask();
  const memory = useMemoryStore(systemSession);
  const update = useAptUpdate();
  const upgrade = useAptUpgrade();
  const changeLog = useAptGetChangeLog();
  const { task: checkTask } = useTask(memory.updatesCheck ?? undefined);
  const { task: installTask } = useTask(memory.updatesInstall ?? undefined);
  const checking = checkTask?.state === "running";
  const installing = installTask?.state === "running";
  /** The install's progress stopped arriving: the web server restarted, or the NAS went away. */
  const installLost =
    installTask?.state === "failed" &&
    isRpcError(installTask.error) &&
    installTask.error.kind === "network";

  /** Forget an ended task of ours before the next one of its kind. */
  const forgetEnded = (id: number | null) => {
    if (id !== null && taskRegistry.get(id)?.state !== "running") {
      taskRegistry.dismiss(id);
    }
  };

  const check = () => {
    if (checking || installing) {
      return;
    }
    forgetEnded(systemSession.getState().updatesCheck);
    const id = taskRegistry.start(t("system.updates.task.check"), () =>
      update.mutateAsync(),
    );
    systemSession.set({ updatesCheck: id });
    const off = taskRegistry.onSettled((task) => {
      if (task.id !== id) {
        return;
      }
      off();
      if (task.state === "done") {
        systemSession.set({ checkedAt: task.endedAt ?? Date.now() });
      }
    });
  };

  const install = () => {
    if (checking || installing) {
      return;
    }
    forgetEnded(systemSession.getState().updatesInstall);
    const id = taskRegistry.start(t("system.updates.task.install"), () =>
      upgrade.mutateAsync(),
    );
    systemSession.set({ updatesInstall: id });
  };

  /** Open the change log of a package: read it as a task, or show the one read before. */
  const openChangeLog = (
    pkg: Pick<AptUpgradePackage, "name" | "version" | "filename">,
  ) => {
    const key = `${pkg.name} ${pkg.version}`;
    const known = systemSession.getState().updatesChangelogs[key];
    const before = known === undefined ? undefined : taskRegistry.get(known);
    if (
      known !== undefined &&
      before !== undefined &&
      before.state !== "failed"
    ) {
      showTask(known);
      return;
    }
    if (known !== undefined) {
      taskRegistry.dismiss(known);
    }
    const id = taskRegistry.start(
      t("system.updates.task.changelog", { name: pkg.name }),
      () => changeLog.mutateAsync({ data: { filename: pkg.filename } }),
    );
    systemSession.set((s) => ({
      updatesChangelogs: { ...s.updatesChangelogs, [key]: id },
    }));
    showTask(id);
  };

  /** Put away the result of the last install (the person read it). */
  const dismissInstall = () => {
    const id = systemSession.getState().updatesInstall;
    if (id !== null) {
      taskRegistry.dismiss(id);
    }
    systemSession.set({ updatesInstall: null });
  };

  const dismissCheck = () => {
    const id = systemSession.getState().updatesCheck;
    if (id !== null) {
      taskRegistry.dismiss(id);
    }
    systemSession.set({ updatesCheck: null });
  };

  return {
    checkTask,
    installTask,
    checking,
    installing,
    installLost,
    check,
    install,
    openChangeLog,
    dismissInstall,
    dismissCheck,
    showTask,
  };
}
