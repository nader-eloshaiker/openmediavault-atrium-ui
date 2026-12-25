// SPDX-License-Identifier: GPL-3.0-or-later
// "Redraw graphs" on the Performance statistics page (slice 24): Rrd.generate, the classic
// interface's "Reload", as a task in the one task registry, so it keeps running while the reader
// moves to another page and its output opens in the shared task dialog. When it ends well, the time
// it ended goes into the page's memory, and every picture is read again with that time (UI-10). Only
// the registry's id is kept (UI-5); it starts from a press, never on opening the page (UI-4).
import { useRrdGenerate } from "@atrium-ui/react-api-omv/generated";
import { taskRegistry, useTask } from "@atrium-ui/react-api-omv/tasks";
import { useTranslation } from "react-i18next";
import { perfStatsSession } from "../perfStats/perfStatsSession.ts";
import { useMemoryStore } from "../shell/memoryStore.ts";

export function usePerfGraphRedraw() {
  const { t } = useTranslation();
  const generate = useRrdGenerate();
  const { redrawTask } = useMemoryStore(perfStatsSession);
  const { task } = useTask(redrawTask ?? undefined);
  const running = task?.state === "running";

  const start = () => {
    if (running) {
      return;
    }
    // The last redraw has ended: forget it before the next one.
    if (redrawTask !== null) {
      taskRegistry.dismiss(redrawTask);
    }
    const id = taskRegistry.start(t("perfStats.redraw.task"), () =>
      generate.mutateAsync(),
    );
    perfStatsSession.set({ redrawTask: id });
    const off = taskRegistry.onSettled((ended) => {
      if (ended.id !== id) {
        return;
      }
      off();
      if (ended.state === "done") {
        perfStatsSession.set({
          redrawnAt: Math.floor((ended.endedAt ?? Date.now()) / 1000),
        });
      }
    });
  };

  return { task, running, start };
}
