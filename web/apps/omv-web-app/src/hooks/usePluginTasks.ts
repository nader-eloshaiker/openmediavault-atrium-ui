// SPDX-License-Identifier: GPL-3.0-or-later
// The Plugins page's two tasks (docs/design/redesign-system.md 9): install a plugin (Plugin.install) and
// remove one (Plugin.remove). Each runs in the one task registry, so it keeps running while the person
// moves to another page, and its output opens in the shared task dialog. Only the registry's id and the
// plugin's name are kept, in the session's memory (pluginsSession); the handle never leaves the task
// helper (UI-5). Each starts from a press on the page, never on opening it (UI-4).
//
// When either ends, whatever the outcome, the plugin list and System.getInformation are read again: a
// plugin's own package scripts can change the configuration. For openmediavault-md and
// openmediavault-zfs the menu's probe is read once more too, so RAID or ZFS comes or goes in the menu.
// The plugin index is read again as well (slice 20): Atrium UI's package trigger wrote it again for
// the plugin, so its pages open here at once. Only these reads: the interface never refetches or
// resets queries wholesale.
import {
  getMdMgmtGetCandidatesQueryOptions,
  getPluginGetListQueryKey,
  getSystemGetInformationQueryKey,
  getZfsListCompressionTypesQueryOptions,
  usePluginInstall,
  usePluginRemove,
} from "@atrium-ui/react-api-omv/generated";
import { reloadPluginIndex } from "@atrium-ui/react-api-omv/plugins";
import { taskRegistry, useTask } from "@atrium-ui/react-api-omv/tasks";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useMemoryStore } from "../shell/memoryStore.ts";
import { useShowTask } from "../shell/taskDialog.ts";
import { ALL_PLUGINS } from "../system/pluginsModel.ts";
import { pluginsSession, type PluginAction } from "../system/pluginsSession.ts";

export function usePluginTasks() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const showTask = useShowTask();
  const { run } = useMemoryStore(pluginsSession);
  const install = usePluginInstall();
  const remove = usePluginRemove();
  const { task } = useTask(run?.id);
  const running = task?.state === "running";

  /**
   * Read the menu's probe of the RAID or ZFS plugin again, after that plugin was installed or removed:
   * the probe's cache entry then holds the answer, or the "not installed" failure (useRaidReads.ts,
   * useZfsReads.ts). Any other plugin has no probe.
   */
  const reprobe = async (name: string): Promise<void> => {
    const fresh = { staleTime: 0, retry: false } as const;
    try {
      if (name === "openmediavault-md") {
        await queryClient.fetchQuery({
          ...getMdMgmtGetCandidatesQueryOptions(),
          ...fresh,
        });
      } else if (name === "openmediavault-zfs") {
        await queryClient.fetchQuery({
          ...getZfsListCompressionTypesQueryOptions(),
          ...fresh,
        });
      }
    } catch {
      // "Not installed" is an answer: the probe's entry holds it.
    }
  };

  const start = (action: PluginAction, name: string) => {
    if (running) {
      return;
    }
    const before = pluginsSession.getState().run;
    if (before !== null && taskRegistry.get(before.id)?.state !== "running") {
      taskRegistry.dismiss(before.id);
    }
    const data = { packages: [name] };
    const id = taskRegistry.start(
      action === "install"
        ? t("system.plugins.task.install", { name })
        : t("system.plugins.task.remove", { name }),
      () =>
        action === "install"
          ? install.mutateAsync({ data })
          : remove.mutateAsync({ data }),
    );
    pluginsSession.set({ run: { id, action, name } });
    const off = taskRegistry.onSettled((ended) => {
      if (ended.id !== id) {
        return;
      }
      off();
      void Promise.all([
        queryClient.invalidateQueries({
          queryKey: getPluginGetListQueryKey(ALL_PLUGINS),
        }),
        queryClient.invalidateQueries({
          queryKey: getSystemGetInformationQueryKey(),
        }),
        reprobe(name),
        reloadPluginIndex(queryClient),
      ]).catch(() => undefined);
    });
  };

  /** Put away the result of the last install or removal (the person read it). */
  const dismiss = () => {
    const before = pluginsSession.getState().run;
    if (before !== null) {
      taskRegistry.dismiss(before.id);
    }
    pluginsSession.set({ run: null });
  };

  return {
    /** This session's last install or removal, while the registry still has it. */
    run: run !== null && task !== undefined ? { ...run, task } : null,
    running,
    install: (name: string) => start("install", name),
    remove: (name: string) => start("remove", name),
    dismiss,
    showTask,
  };
}
