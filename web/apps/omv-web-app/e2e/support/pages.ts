// SPDX-License-Identifier: GPL-3.0-or-later
// Every page of the interface, for the browser specs that walk them all (a11y.spec.ts, axe over each
// page; phone-width.spec.ts, no page wider than a phone): one line per route file under
// src/routes/_signedIn, naming the address to open (for a page of one object, an object the answers
// hold) and, where the contract's default examples do not reach a populated page, the mock scenario
// that answers every call but sign-in (src/mocks/scenarios.ts). A new page is one more line; the a11y
// spec fails while a route file has none.
import { CONTRACT_EXAMPLES } from "@atrium-ui/react-api-omv/examples";
import { expect, type Page } from "@playwright/test";
import copy from "../../src/locales/en/common.json" with { type: "json" };
import type { ScenarioName } from "../../src/mocks/scenarios.ts";
import { SERVICES_JOBS } from "../../src/mocks/servicesScenarios.ts";
import { expectDashboard } from "./shell.ts";

// Typed into the mock only; no real system is involved.
const PASSWORD = "not-a-real-password";

/** The file system the contract's list example holds (sda1). */
export const FS_UUID =
  CONTRACT_EXAMPLES.fileSystemMgmtGetList.configured.value.data[0]?.uuid ?? "";

export interface PageCheck {
  /** The address under /ui/ to open. */
  path: string;
  /** The mock scenario that answers every call but sign-in; the contract's defaults when absent. */
  scenario?: ScenarioName;
}

/** Every route file under src/routes/_signedIn, without ".tsx", and the page it is checked on. */
export const PAGES: Readonly<Record<string, PageCheck>> = {
  index: { path: "/ui/" },
  about: { path: "/ui/about" },
  "account/password": { path: "/ui/account/password" },
  "account/settings": { path: "/ui/account/settings" },
  "account/dashboard": { path: "/ui/account/dashboard" },
  "add-ons/$plugin/$page/$item": {
    path: "/ui/add-ons/ftp/shares-edit/6f7d3c5a-1b2e-4c8d-9a0f-1e2d3c4b5a61",
  },
  "add-ons/$plugin/$page/index": { path: "/ui/add-ons/ftp/shares" },
  "add-ons/$plugin/page-setup": { path: "/ui/add-ons/ftp/page-setup" },
  "add-ons/index": { path: "/ui/add-ons" },
  "diagnostics/performance-statistics/index": {
    path: "/ui/diagnostics/performance-statistics",
  },
  "diagnostics/performance-statistics/cpu": {
    path: "/ui/diagnostics/performance-statistics/cpu",
  },
  "diagnostics/performance-statistics/load": {
    path: "/ui/diagnostics/performance-statistics/load",
  },
  "diagnostics/performance-statistics/memory": {
    path: "/ui/diagnostics/performance-statistics/memory",
  },
  "diagnostics/performance-statistics/network-interfaces": {
    path: "/ui/diagnostics/performance-statistics/network-interfaces",
  },
  "diagnostics/performance-statistics/df": {
    path: "/ui/diagnostics/performance-statistics/df",
  },
  "diagnostics/performance-statistics/uptime": {
    path: "/ui/diagnostics/performance-statistics/uptime",
  },
  "diagnostics/processes": { path: "/ui/diagnostics/processes" },
  "diagnostics/report": { path: "/ui/diagnostics/report" },
  "diagnostics/services/index": { path: "/ui/diagnostics/services" },
  "diagnostics/services/nfs": { path: "/ui/diagnostics/services/nfs" },
  "diagnostics/services/smb": { path: "/ui/diagnostics/services/smb" },
  "diagnostics/services/ssh": { path: "/ui/diagnostics/services/ssh" },
  "diagnostics/system-information": {
    path: "/ui/diagnostics/system-information",
  },
  "diagnostics/system-logs": { path: "/ui/diagnostics/system-logs" },
  "network/firewall": { path: "/ui/network/firewall" },
  "network/general": { path: "/ui/network/general" },
  "network/interfaces/$iface": { path: "/ui/network/interfaces/enp2s0" },
  "network/interfaces/add/bond": { path: "/ui/network/interfaces/add/bond" },
  "network/interfaces/add/bridge": {
    path: "/ui/network/interfaces/add/bridge",
  },
  "network/interfaces/add/port": { path: "/ui/network/interfaces/add/port" },
  "network/interfaces/add/vlan": { path: "/ui/network/interfaces/add/vlan" },
  "network/interfaces/add/wifi": { path: "/ui/network/interfaces/add/wifi" },
  "network/interfaces/index": { path: "/ui/network/interfaces" },
  "network/proxy": { path: "/ui/network/proxy" },
  "services/nfs": { path: "/ui/services/nfs" },
  "services/rsync/index": {
    path: "/ui/services/rsync",
    scenario: "servicesSome",
  },
  "services/rsync/jobs/$job": {
    path: `/ui/services/rsync/jobs/${SERVICES_JOBS.local}`,
    scenario: "servicesSome",
  },
  "services/rsync/jobs/add": { path: "/ui/services/rsync/jobs/add" },
  "services/rsync/server": { path: "/ui/services/rsync/server" },
  "services/smb": { path: "/ui/services/smb" },
  "services/ssh": { path: "/ui/services/ssh" },
  "storage/disks/$disk": { path: "/ui/storage/disks/sda" },
  "storage/disks/index": { path: "/ui/storage/disks" },
  "storage/filesystems/$fs": {
    path: `/ui/storage/filesystems/${FS_UUID}`,
  },
  "storage/filesystems/add-multi": {
    path: "/ui/storage/filesystems/add-multi",
    scenario: "admin",
  },
  "storage/filesystems/add": {
    path: "/ui/storage/filesystems/add",
    scenario: "admin",
  },
  "storage/filesystems/index": { path: "/ui/storage/filesystems" },
  "storage/md/$array/add": {
    path: "/ui/storage/md/md0/add",
    scenario: "raidMirror",
  },
  "storage/md/$array/index": {
    path: "/ui/storage/md/md0",
    scenario: "raidMirror",
  },
  "storage/md/create": { path: "/ui/storage/md/create", scenario: "admin" },
  "storage/md/index": { path: "/ui/storage/md", scenario: "raidMirror" },
  "storage/shared-folders/$folder/index": {
    path: "/ui/storage/shared-folders/00000000-0000-4000-8000-000000000001",
  },
  "storage/shared-folders/$folder/permissions": {
    path: "/ui/storage/shared-folders/00000000-0000-4000-8000-000000000001/permissions",
  },
  "storage/shared-folders/add": { path: "/ui/storage/shared-folders/add" },
  "storage/shared-folders/index": { path: "/ui/storage/shared-folders" },
  "storage/smart/index": { path: "/ui/storage/smart" },
  "storage/smart/overview": { path: "/ui/storage/smart/overview" },
  "storage/smart/self-tests": { path: "/ui/storage/smart/self-tests" },
  "storage/smart/set-up": { path: "/ui/storage/smart/set-up" },
  "storage/smart/settings": { path: "/ui/storage/smart/settings" },
  "storage/zfs/create": {
    path: "/ui/storage/zfs/create",
    scenario: "zfsMirror",
  },
  "storage/zfs/fs/$": {
    path: "/ui/storage/zfs/fs/tank/media",
    scenario: "zfsMirror",
  },
  "storage/zfs/index": { path: "/ui/storage/zfs", scenario: "zfsMirror" },
  "storage/zfs/pools/$pool/add": {
    path: "/ui/storage/zfs/pools/tank/add",
    scenario: "zfsMirror",
  },
  "storage/zfs/pools/$pool/add-volume": {
    path: "/ui/storage/zfs/pools/tank/add-volume",
    scenario: "zfsMirror",
  },
  "storage/zfs/pools/$pool/index": {
    path: "/ui/storage/zfs/pools/tank",
    scenario: "zfsMirror",
  },
  "storage/zfs/pools/$pool/replace": {
    path: "/ui/storage/zfs/pools/tank/replace",
    scenario: "zfsMirror",
  },
  "storage/zfs/volumes/$": {
    path: "/ui/storage/zfs/volumes/tank/vm1",
    scenario: "zfsVolume",
  },
  "system/certificate": { path: "/ui/system/certificate" },
  "system/cron/$uuid": {
    path: "/ui/system/cron/00000000-0000-4000-8000-000000000051",
  },
  "system/cron/add": { path: "/ui/system/cron/add" },
  "system/cron/index": { path: "/ui/system/cron" },
  "system/date-time": { path: "/ui/system/date-time" },
  "system/monitoring": { path: "/ui/system/monitoring" },
  "system/notification": { path: "/ui/system/notification" },
  "system/plugins": { path: "/ui/system/plugins" },
  "system/powermgmt": { path: "/ui/system/powermgmt" },
  "system/updatemgmt": { path: "/ui/system/updatemgmt" },
  "system/workbench": { path: "/ui/system/workbench" },
  "usermgmt/groups/$group": { path: "/ui/usermgmt/groups/family" },
  "usermgmt/add-group": { path: "/ui/usermgmt/add-group" },
  "usermgmt/groups/index": { path: "/ui/usermgmt/groups" },
  "usermgmt/settings": { path: "/ui/usermgmt/settings" },
  "usermgmt/users/$name": { path: "/ui/usermgmt/users/alex" },
  "usermgmt/add-person": { path: "/ui/usermgmt/add-person" },
  "usermgmt/users/index": { path: "/ui/usermgmt/users" },
  // The catch-alls: an address no page has ("not found"), and a group's item no page has. Every
  // menu page that comes with openmediavault is built here since slice 24.
  $: { path: "/ui/no/such/page" },
  "$group/$item": { path: "/ui/diagnostics/no-such-item" },
};

/**
 * More plugin pages (decision D14), one per kind the renderer draws, from the mock's plugin index:
 * the two route files above cover every plugin page, so these lines are not route files.
 */
export const PLUGIN_PAGES: Readonly<Record<string, PageCheck>> = {
  "plugin ftp home": { path: "/ui/add-ons/ftp/home" },
  "plugin ftp settings": { path: "/ui/add-ons/ftp/settings" },
  "plugin ftp shares-create": { path: "/ui/add-ons/ftp/shares-create" },
  "plugin ftp diagnostics": {
    path: "/ui/add-ons/ftp/diagnostics-services-ftp",
  },
  "plugin usbbackup home": { path: "/ui/add-ons/usbbackup/home" },
  "plugin clamav settings": { path: "/ui/add-ons/clamav/settings" },
  // The help margin pilot's long plugin page: at 1280 its notes stand in the margin.
  "plugin compose settings": { path: "/ui/add-ons/compose/settings" },
  "plugin podman images": { path: "/ui/add-ons/podman/images" },
  "plugin qnap overview": { path: "/ui/add-ons/qnap/overview" },
  "plugin qnap disks": { path: "/ui/add-ons/qnap/disks" },
};

/** Signs in as an administrator on the sign-in page and waits for the dashboard. */
export async function signIn(page: Page) {
  await page.goto("/ui/");
  await page.getByLabel(copy.signIn.username).fill("example-admin");
  await page.getByLabel(copy.signIn.password, { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: copy.signIn.submit }).click();
  await expectDashboard(page);
}

/**
 * The page has its data: a main heading, and no skeleton or busy region left on screen in the main
 * area.
 */
export async function expectLoaded(page: Page) {
  const main = page.getByRole("main");
  await expect(main.getByRole("heading", { level: 1 }).first()).toBeVisible();
  // Only what is on screen counts: a closed disclosure keeps its own "Loading…" until it is opened.
  await expect(main.locator('[data-slot="skeleton"]:visible')).toHaveCount(0);
  await expect(main.locator('[aria-busy="true"]:visible')).toHaveCount(0);
  // Fonts and any last reply in, so no colour or size is caught mid-change.
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  await page.waitForLoadState("networkidle");
}
