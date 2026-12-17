// SPDX-License-Identifier: GPL-3.0-or-later
// What the Plugins page keeps in memory for the session (docs/design/redesign-system.md 9): this
// session's last install or removal of a plugin, by the task registry's id and the plugin's name, so the
// page shows how it stands when it is opened again. Never the task's handle (UI-5). In memory only
// (UI-13); emptied when the session ends (app.ts).
import { createMemoryStore } from "../shell/memoryStore.ts";

export type PluginAction = "install" | "remove";

export interface PluginRun {
  /** The task registry's id of the install or removal. */
  id: number;
  action: PluginAction;
  /** The plugin's package name, as the list gave it. */
  name: string;
}

export interface PluginsSessionState {
  run: PluginRun | null;
}

export const pluginsSession = createMemoryStore<PluginsSessionState>({
  run: null,
});
