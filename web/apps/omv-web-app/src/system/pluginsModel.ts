// SPDX-License-Identifier: GPL-3.0-or-later
// The Plugins page's model (docs/design/redesign-system.md 9): whether OMV has a plugin index yet, the
// list in the page's order (installed first, then by name), the counts the status line says, the search
// over the rows, a plugin's short name (what the removal asks to type) and its section as a word. Pure.
import type {
  GetListRequest,
  PluginPackage,
} from "@atrium-ui/react-api-omv/generated";
import { isRpcError } from "@atrium-ui/react-api-omv/transport";

/** Every plugin in one read, by name: the page searches and orders the rows itself. */
export const ALL_PLUGINS: GetListRequest = {
  start: 0,
  limit: null,
  sortfield: "name",
  sortdir: "asc",
};

/**
 * OMV's refusal of Plugin.getList before the package lists were ever refreshed (OMV 8.6.1,
 * PluginMgmt::enumeratePlugins). Its message is the only signal: OMV answers it with code 0.
 */
const NO_INDEX_MESSAGE = "The index of available plugins does not exist.";

/** The list cannot be read because the NAS never refreshed its package lists (not a failure to show). */
export const isNoPluginIndex = (error: unknown): boolean =>
  isRpcError(error) && error.message.startsWith(NO_INDEX_MESSAGE);

/** The prefix every plugin's package name carries; OMV refuses any other name. */
const PREFIX = "openmediavault-";

/** The plugin's own name, without the openmediavault- prefix: "zfs" for openmediavault-zfs. */
export const shortName = (name: string): string =>
  name.startsWith(PREFIX) && name.length > PREFIX.length
    ? name.slice(PREFIX.length)
    : name;

/** The section the package declares, as a word ("filesystems" reads "Filesystems"); null when empty. */
export function sectionWord(section: string): string | null {
  const word = section.trim();
  return word === "" ? null : `${word.charAt(0).toUpperCase()}${word.slice(1)}`;
}

export interface PluginCounts {
  installed: number;
  available: number;
}

export const pluginCounts = (
  plugins: readonly Pick<PluginPackage, "installed">[],
): PluginCounts => {
  const installed = plugins.filter((p) => p.installed).length;
  return { installed, available: plugins.length - installed };
};

const byName = (a: { name: string }, b: { name: string }) =>
  a.name.localeCompare(b.name, "en");

/** The installed plugins and the ones on offer, each by name. */
export function splitPlugins<
  P extends Pick<PluginPackage, "name" | "installed">,
>(plugins: readonly P[]): { installed: P[]; available: P[] } {
  return {
    installed: plugins.filter((p) => p.installed).sort(byName),
    available: plugins.filter((p) => !p.installed).sort(byName),
  };
}

/** The list shows its search from this many plugins: a short list is read at a glance. */
export const SEARCH_FROM = 6;

/** The plugins whose name, summary, description or section holds every word of the search. */
export function searchPlugins<
  P extends Pick<
    PluginPackage,
    "name" | "summary" | "extendeddescription" | "pluginsection"
  >,
>(plugins: readonly P[], search: string): P[] {
  const words = search.trim().toLowerCase().split(/\s+/u).filter(Boolean);
  if (words.length === 0) {
    return [...plugins];
  }
  return plugins.filter((p) => {
    const text =
      `${p.name} ${p.summary} ${p.extendeddescription} ${p.pluginsection}`.toLowerCase();
    return words.every((w) => text.includes(w));
  });
}
