// SPDX-License-Identifier: GPL-3.0-or-later
// axe with the WCAG 2.2 AA rules over every page of the interface (Phase 6, docs/08 "Accessibility"),
// in the production build under the snippet's headers, in light and in dark. Each page is opened
// signed in as an administrator, waits until its data is on screen (its main heading, no skeleton, no
// busy region), and must have no violation. The theme is the one the browser has chosen, written
// where the theme's store keeps it (support/fixtures.ts, `theme`). Motion is reduced, so every page is
// checked at its end state. Any CSP violation, console error or page error fails a page too
// (support/fixtures.ts).
//
// PAGES has one line per route file under src/routes/_signedIn: a new page is one more line, and the
// first test fails while a route file has no line. A line names the address to open (for a page of
// one object, an object the answers hold) and, where the contract's default examples do not reach a
// populated page, the mock scenario that answers every call but sign-in (src/mocks/scenarios.ts).
//
// A11Y_SHOTS=<dir> also saves a full-page picture of each page in each theme at 390 and 1280 wide,
// as <page>-<theme>-<width>.png, for a visual pass. Off by default; the pictures are not committed.
import { CONTRACT_EXAMPLES } from "@atrium-ui/react-api-omv/examples";
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { readdirSync } from "node:fs";
import { join, sep } from "node:path";
import { fileURLToPath } from "node:url";
import copy from "../src/locales/en/common.json" with { type: "json" };
import type { ScenarioName } from "../src/mocks/scenarios.ts";
import { SERVICES_JOBS } from "../src/mocks/servicesScenarios.ts";
import { expect, test } from "./support/fixtures.ts";
import { answerWithScenario } from "./support/scenarioRoute.ts";
import { expectDashboard } from "./support/shell.ts";

// Typed into the mock only; no real system is involved.
const PASSWORD = "not-a-real-password";

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const THEMES = ["light", "dark"] as const;
const SHOT_WIDTHS = [390, 1280] as const;
const SHOTS = process.env.A11Y_SHOTS ?? "";

/** The file system the contract's list example holds (sda1). */
const FS_UUID =
  CONTRACT_EXAMPLES.fileSystemMgmtGetList.configured.value.data[0]?.uuid ?? "";

interface PageCheck {
  /** The address under /ui/ to open. */
  path: string;
  /** The mock scenario that answers every call but sign-in; the contract's defaults when absent. */
  scenario?: ScenarioName;
}

/** Every route file under src/routes/_signedIn, without ".tsx", and the page it is checked on. */
const PAGES: Readonly<Record<string, PageCheck>> = {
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
const PLUGIN_PAGES: Readonly<Record<string, PageCheck>> = {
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

const SIGNED_IN_ROUTES = fileURLToPath(
  new URL("../src/routes/_signedIn", import.meta.url),
);

/** The route files under src/routes/_signedIn, as PAGES names them. */
function routeFiles(): string[] {
  return readdirSync(SIGNED_IN_ROUTES, { recursive: true, encoding: "utf8" })
    .filter((file) => file.endsWith(".tsx") && !file.endsWith(".test.tsx"))
    .map((file) =>
      file
        .replace(/\.tsx$/, "")
        .split(sep)
        .join("/"),
    )
    .sort();
}

/** The class the entry module puts on <html> for the chosen theme. */
const themeClass = (theme: string): RegExp =>
  new RegExp(`(^|\\s)${theme}(\\s|$)`);

/** The file-name-safe name of a page: its route file with "/" and "$" spelled out. */
const slug = (route: string): string =>
  route.replaceAll("/", "_").replaceAll(" ", "-").replaceAll("$", "param-") ||
  "index";

async function signIn(page: Page) {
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
async function expectLoaded(page: Page) {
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

/** axe's violations, one entry each: the rule, what it asks, and each element that breaks it. */
/**
 * No (i) and no (?) on the page (style guide 5.3, retired 2026-12-24): no button with their names
 * and nothing drawn by the retired parts.
 */
async function expectNoInfoButton(page: Page) {
  await expect(
    page.getByRole("button", {
      name: /^(More about\b|About this page$|More information$)/u,
    }),
  ).toHaveCount(0);
  await expect(
    page.locator("[data-slot=explain], [data-slot=help-popover]"),
  ).toHaveCount(0);
}

async function violations(page: Page): Promise<string[]> {
  const result = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  return result.violations.map(
    (v) =>
      `${v.id} (${v.impact ?? "?"}): ${v.help}\n` +
      v.nodes
        .map(
          (n) =>
            `    at ${n.target.join(" ")}\n      ${n.html.slice(0, 240)}\n      ${(n.failureSummary ?? "").replace(/\n/g, "\n      ")}`,
        )
        .join("\n"),
  );
}

async function saveShots(page: Page, name: string) {
  for (const width of SHOT_WIDTHS) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    await page.waitForTimeout(150);
    await page.screenshot({
      path: join(SHOTS, `${name}-${String(width)}.png`),
      fullPage: true,
    });
  }
}

test("every route file under _signedIn has a line in PAGES", () => {
  const files = routeFiles();
  expect(
    files.filter((f) => !Object.hasOwn(PAGES, f)),
    "route files with no line in PAGES",
  ).toEqual([]);
  expect(
    Object.keys(PAGES).filter((p) => !files.includes(p)),
    "lines in PAGES with no route file",
  ).toEqual([]);
});

test.use({ reducedMotion: "reduce", viewport: { width: 1280, height: 900 } });

for (const theme of THEMES) {
  test.describe(`${theme} theme`, () => {
    test.use({ theme });

    test(`sign-in (${theme})`, async ({ page, rpc }) => {
      expect(rpc.calls).toEqual([]);
      await page.goto("/ui/");
      await expect(page.getByLabel(copy.signIn.username)).toBeVisible();
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await page.waitForLoadState("networkidle");
      await expect(page.locator("html")).toHaveClass(themeClass(theme));
      expect((await violations(page)).join("\n"), "axe, WCAG 2.2 AA").toBe("");
      if (SHOTS !== "") {
        await saveShots(page, `sign-in-${theme}`);
      }
    });

    for (const [route, check] of [
      ...Object.entries(PAGES),
      ...Object.entries(PLUGIN_PAGES),
    ]) {
      test(`${route} (${theme})`, async ({ page, rpc }) => {
        rpc.loginWith("authenticated");
        await signIn(page);
        if (check.scenario !== undefined) {
          await answerWithScenario(
            page,
            check.scenario,
            (call) => !call.startsWith("Session."),
          );
        }
        await page.goto(check.path);
        await expectLoaded(page);
        await expect(page.locator("html")).toHaveClass(themeClass(theme));
        await expectNoInfoButton(page);
        expect((await violations(page)).join("\n"), "axe, WCAG 2.2 AA").toBe(
          "",
        );
        if (SHOTS !== "") {
          await saveShots(page, `${slug(route)}-${theme}`);
        }
      });
    }

    // The help margin in its other home: under 900px the notes stand under their owners, here with
    // "Show help" pressed, so axe reads them in view (1280 above checks the margin).
    for (const path of [
      "/ui/system/date-time",
      "/ui/add-ons/compose/settings",
      "/ui/services/smb",
      "/ui/services/ssh",
      "/ui/system/notification",
      "/ui/system/powermgmt",
      "/ui/network/general",
      "/ui/add-ons/ftp/settings",
      "/ui/usermgmt/users",
    ]) {
      test(`help notes inline, ${path} (${theme})`, async ({ page, rpc }) => {
        rpc.loginWith("authenticated");
        await signIn(page);
        await page.setViewportSize({ width: 390, height: 844 });
        await page.goto(path);
        await expectLoaded(page);
        const show = page.getByRole("button", { name: copy.help.show });
        await show.click();
        await expect(show).toHaveAttribute("aria-pressed", "true");
        await expect(page.locator("[data-slot=help-margin]")).toHaveCount(0);
        expect((await violations(page)).join("\n"), "axe, WCAG 2.2 AA").toBe(
          "",
        );
      });
    }
  });
}
