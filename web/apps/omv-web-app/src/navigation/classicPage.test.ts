// SPDX-License-Identifier: GPL-3.0-or-later
// The top bar's "Classic" control opens the page the reader is on in the classic interface. These
// targets are the ones the pages' own footer links used before slice 10 moved them here, so no
// target is lost; then the pages with no footer link, the fallback and a plugin page.
import type { PluginIndex } from "@atrium-ui/react-api-omv/generated";
import { describe, expect, it } from "vitest";
import pluginIndexJson from "../mocks/plugins/pluginIndex.json";
import { classicPageFor } from "./classicPage.ts";
import { CLASSIC_HOME } from "./navigation.ts";

const pluginIndex = pluginIndexJson as unknown as PluginIndex;

describe("classicPageFor", () => {
  it("opens the same stock page as the page's footer link did", () => {
    const before: [string, string][] = [
      ["/storage/disks", "/#/storage/disks"],
      ["/storage/disks/sdb", "/#/storage/disks"],
      ["/system/date-time", "/#/system/date-time"],
      ["/system/powermgmt", "/#/system/powermgmt"],
      ["/network/proxy", "/#/network/proxy"],
      ["/system/updatemgmt", "/#/system/updatemgmt/updates"],
      ["/network/firewall", "/#/network/firewall/rules"],
      ["/system/cron", "/#/system/cron"],
      ["/system/cron/add", "/#/system/cron"],
      ["/system/plugins", "/#/system/plugins"],
      ["/usermgmt/users", "/#/usermgmt/users"],
      ["/usermgmt/add-person", "/#/usermgmt/users"],
      ["/usermgmt/add-group", "/#/usermgmt/groups"],
      ["/usermgmt/users/alice", "/#/usermgmt/users"],
      ["/usermgmt/groups", "/#/usermgmt/groups"],
      ["/usermgmt/groups/media", "/#/usermgmt/groups"],
      ["/storage/zfs", "/#/storage/zfs/pools"],
      ["/storage/zfs/pools/tank", "/#/storage/zfs/pools"],
      ["/storage/md", "/#/storage/md"],
      ["/storage/md/md0", "/#/storage/md"],
      ["/diagnostics/system-logs", "/#/diagnostics/system-logs/logs"],
      ["/storage/filesystems", "/#/storage/filesystems"],
      ["/storage/filesystems/add", "/#/storage/filesystems"],
      ["/storage/shared-folders", "/#/storage/shared-folders"],
      ["/storage/shared-folders/add", "/#/storage/shared-folders"],
      ["/storage/smart/overview", "/#/storage/smart/devices"],
      ["/storage/smart/self-tests", "/#/storage/smart/tasks"],
      ["/services/rsync", "/#/services/rsync/tasks"],
      ["/services/rsync/jobs/add", "/#/services/rsync/tasks"],
      ["/network/interfaces", "/#/network/interfaces"],
      ["/network/interfaces/enp2s0", "/#/network/interfaces"],
      ["/network/interfaces/add/bond", "/#/network/interfaces"],
      ["/network/general", "/#/network/general"],
      ["/system/notification", "/#/system/notification/settings"],
      ["/system/workbench", "/#/system/workbench/settings"],
      // The Certificates page opens on its TLS tab; the stock page shows both tabs.
      ["/system/certificate", "/#/system/certificate/ssl"],
      ["/services/smb", "/#/services/smb/settings"],
      ["/services/nfs", "/#/services/nfs/settings"],
      ["/services/rsync/server", "/#/services/rsync/server/settings"],
      ["/", CLASSIC_HOME],
    ];
    for (const [path, target] of before) {
      expect(classicPageFor(path, null), path).toBe(target);
    }
  });

  it("opens the page's own entry of the menu for the pages that had no footer link", () => {
    const own: [string, string][] = [
      ["/system/monitoring", "/#/system/monitoring"],
      ["/storage/smart/settings", "/#/storage/smart/settings"],
      ["/storage/smart/set-up", "/#/storage/smart/settings"],
      ["/services/ssh", "/#/services/ssh"],
      ["/usermgmt/settings", "/#/usermgmt/settings"],
      ["/diagnostics/system-information", "/#/diagnostics/system-information"],
      ["/diagnostics/processes", "/#/diagnostics/processes"],
      ["/diagnostics/services", "/#/diagnostics/services"],
      ["/diagnostics/services/smb", "/#/diagnostics/services"],
      ["/diagnostics/report", "/#/diagnostics/report"],
      ["/account/settings", "/#/account/settings"],
      ["/account/password", "/#/account/settings"],
      ["/account/dashboard", "/#/dashboard/settings"],
      // Performance statistics: each tab is a page of its own there too (slice 24).
      [
        "/diagnostics/performance-statistics",
        "/#/diagnostics/performance-statistics",
      ],
      [
        "/diagnostics/performance-statistics/cpu",
        "/#/diagnostics/performance-statistics/cpu",
      ],
      [
        "/diagnostics/performance-statistics/network-interfaces",
        "/#/diagnostics/performance-statistics/network-interfaces",
      ],
      [
        "/diagnostics/performance-statistics/df",
        "/#/diagnostics/performance-statistics/df",
      ],
    ];
    for (const [path, target] of own) {
      expect(classicPageFor(path, null), path).toBe(target);
    }
  });

  it("opens the start page when the page has no stock page", () => {
    for (const path of [
      "/about",
      "/add-ons",
      "/no/such/page",
      "/diagnostics/no-such-item",
      "/storage",
      "",
      "//evil.example/#/x",
      "/add-ons/ftp/page-setup",
      "/add-ons/no-such-plugin/shares",
    ]) {
      expect(classicPageFor(path, pluginIndex), path).toBe(CLASSIC_HOME);
    }
  });

  it("opens a plugin page at its own workbench route from the checked plugin index", () => {
    expect(classicPageFor("/add-ons/ftp/shares", pluginIndex)).toBe(
      "/#/services/ftp/shares",
    );
    expect(classicPageFor("/add-ons/ftp/settings", pluginIndex)).toBe(
      "/#/services/ftp/settings",
    );
    // Before the index is read, the start page.
    expect(classicPageFor("/add-ons/ftp/shares", null)).toBe(CLASSIC_HOME);
  });

  it("opens the plugin's list page when the page's own address has a parameter", () => {
    // An edit page's address names the object, so the index gives no stock address for it: the
    // list it belongs to, by its slug ("shares-edit" with "shares").
    expect(
      classicPageFor(
        "/add-ons/ftp/shares-edit/2f9c8a1e-4b7d-4c3a-9e1f-0a5b6c7d8e9f",
        pluginIndex,
      ),
    ).toBe("/#/services/ftp/shares");
  });

  it("only ever gives a literal path of this server in the hash form", () => {
    const paths = ["/storage/disks", "/add-ons/ftp/shares", "/x"];
    for (const path of paths) {
      expect(classicPageFor(path, pluginIndex)).toMatch(/^\/(#\/[\w/-]+)?$/);
    }
  });
});
