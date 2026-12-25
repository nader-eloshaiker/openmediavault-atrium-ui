// SPDX-License-Identifier: GPL-3.0-or-later
// Where the top bar's "Classic" control goes (slice 10, owner 2026-12-23): the page the reader is on,
// in the classic interface. One place answers it for every page, so the pages carry no link of
// their own. Each target is a literal path written in this file or in the menu's table
// (navigation.ts), never built from the URL (UI-3, UI-4): the current path only selects one of them.
// A plugin page takes its stock address from the checked plugin index, through `classicHref`, which
// keeps only a plain path of this server in the hash form. Anything else opens the start page. Pure.
import type { PluginIndex } from "@atrium-ui/react-api-omv/generated";
import {
  classicHref,
  findPage,
  findPlugin,
  primaryEntry,
} from "../plugins/pluginIndex.ts";
import {
  CLASSIC,
  CLASSIC_HOME,
  CLASSIC_HTTPS_SETTINGS,
  isCurrentPage,
  NAV_PAGES,
} from "./navigation.ts";

/** An address of the classic interface: its start page, or one of its pages in the hash form. */
export type ClassicTarget = typeof CLASSIC_HOME | `/#/${string}`;

/**
 * Pages whose stock page is more precise than their menu entry's: the sub-page that holds what the
 * page shows (SMB's settings rather than its group page), or one tab of a page with several.
 */
const EXACT: Readonly<Record<string, ClassicTarget>> = {
  "/system/workbench": CLASSIC_HTTPS_SETTINGS,
  "/system/notification": CLASSIC.notifications,
  // This page opens on its TLS tab; the stock page shows both tabs.
  "/system/certificate": CLASSIC.sslCertificates,
  "/system/updatemgmt": CLASSIC.updates,
  "/network/firewall": CLASSIC.firewall,
  "/storage/smart/overview": CLASSIC.smartDevices,
  "/storage/smart/self-tests": CLASSIC.smartTasks,
  "/storage/smart/settings": CLASSIC.smartSettings,
  "/storage/smart/set-up": CLASSIC.smartSettings,
  "/services/smb": CLASSIC.smbSettings,
  "/services/nfs": CLASSIC.nfsSettings,
  "/services/rsync/server": CLASSIC.rsyncServerSettings,
  // Each Performance statistics tab is a page of its own in the classic interface too.
  "/diagnostics/performance-statistics/cpu":
    "/#/diagnostics/performance-statistics/cpu",
  "/diagnostics/performance-statistics/load":
    "/#/diagnostics/performance-statistics/load",
  "/diagnostics/performance-statistics/memory":
    "/#/diagnostics/performance-statistics/memory",
  "/diagnostics/performance-statistics/network-interfaces":
    "/#/diagnostics/performance-statistics/network-interfaces",
  "/diagnostics/performance-statistics/df":
    "/#/diagnostics/performance-statistics/df",
  "/diagnostics/performance-statistics/uptime":
    "/#/diagnostics/performance-statistics/uptime",
};

/** Menu entries whose pages (the list and each item's page) all open one stock sub-page. */
const BY_ENTRY: Readonly<Partial<Record<string, ClassicTarget>>> = {
  "services.rsync": CLASSIC.rsyncTasks,
  "storage.smart": CLASSIC.smartDevices,
};

/** The stock page of a plugin page here: its own, else the list it belongs to, else the plugin's. */
function pluginTarget(
  index: PluginIndex | null | undefined,
  pathname: string,
): ClassicTarget | null {
  const [, , id = "", slug = ""] = pathname.split("/");
  const plugin = findPlugin(index, id);
  const page = findPage(plugin, slug);
  if (plugin === undefined || page === undefined) {
    return null;
  }
  const own = classicHref(page.classicUrl);
  if (own !== null) {
    return own;
  }
  // An add or edit page with an item has no stock address of its own: the page whose slug it
  // starts with ("shares-edit" with "shares"), the longest first.
  const parent = plugin.pages
    .filter((p) => p.slug !== slug && slug.startsWith(`${p.slug}-`))
    .sort((a, b) => b.slug.length - a.slug.length)
    .map((p) => classicHref(p.classicUrl))
    .find((href) => href !== null);
  return parent ?? classicHref(primaryEntry(plugin)?.classicUrl);
}

/**
 * The classic interface's page for the page at `pathname` (the router's path, under /ui/): the
 * precise sub-page where one is known, else the menu entry the page belongs to, else for a plugin
 * page the address the plugin index gives, else the start page.
 */
export function classicPageFor(
  pathname: string,
  pluginIndex: PluginIndex | null | undefined,
): ClassicTarget {
  if (Object.hasOwn(EXACT, pathname)) {
    return EXACT[pathname] as ClassicTarget;
  }
  if (pathname.startsWith("/add-ons/")) {
    return pluginTarget(pluginIndex, pathname) ?? CLASSIC_HOME;
  }
  const entry = NAV_PAGES.find((page) => isCurrentPage(pathname, page));
  if (entry === undefined) {
    return CLASSIC_HOME;
  }
  return BY_ENTRY[`${entry.group}.${entry.item}`] ?? entry.classic;
}
