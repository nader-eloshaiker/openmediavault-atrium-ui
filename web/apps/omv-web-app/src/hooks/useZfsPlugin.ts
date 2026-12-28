// SPDX-License-Identifier: GPL-3.0-or-later
// The ZFS plugin in the checked plugin index, when its home stands for the interface's own ZFS page
// (owner, 2026-12-24: one ZFS entry in the Storage index). Its job pages are reached from there, and
// listed on a pool's and a file system's own pages (slice 31).
import { usePluginIndex } from "@atrium-ui/react-api-omv/plugins";
import { builtInPageFor, NAV_PAGES } from "../navigation/navigation.ts";
import { findPage, primaryEntry } from "../plugins/pluginIndex.ts";

const ZFS_PAGE = NAV_PAGES.filter(
  (p) => p.group === "storage" && p.item === "zfs",
);

/** The ZFS plugin and its main entry, when the index has it and its home opens here. */
export function useZfsPlugin() {
  const index = usePluginIndex(true);
  for (const plugin of index.data?.plugins ?? []) {
    const home = primaryEntry(plugin);
    if (
      home === undefined ||
      home.group === null ||
      home.page === null ||
      builtInPageFor({ plugin: plugin.id, group: home.group }, ZFS_PAGE) ===
        undefined
    ) {
      continue;
    }
    const page = findPage(plugin, home.page);
    if (page === undefined) {
      continue;
    }
    return { plugin, home, page };
  }
  return undefined;
}
