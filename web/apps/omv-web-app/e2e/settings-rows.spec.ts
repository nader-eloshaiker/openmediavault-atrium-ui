// SPDX-License-Identifier: GPL-3.0-or-later
// Settings rows, measured (owner, 2026-12-24; style guide 5.3): in a section every switch stands on
// one right edge, every rule between its rows starts and ends at the same x, and turning a parent
// switch on or off only enables or disables the rows under it: none comes or goes and none changes
// height. On a shared folder's SMB section (sharesSome: Photos is shared, Backups is not) and on the
// web interface's settings (the HTTPS switch and the rows that depend on it), at desktop and phone
// widths. The production build under the snippet's headers; no real system is involved.
import type { Locator, Page } from "@playwright/test";
import copy from "../src/locales/en/common.json" with { type: "json" };
import { expect, test } from "./support/fixtures.ts";
import { answerWithScenario, STORAGE_CALLS } from "./support/scenarioRoute.ts";
import { expectDashboard } from "./support/shell.ts";

// Typed into the mock only.
const PASSWORD = "not-a-real-password";
const LONG = { timeout: 30_000 };

const SHARES_CALLS = (call: string): boolean =>
  STORAGE_CALLS(call) || /^(ShareMgmt|UserMgmt|SMB|NFS)\./.test(call);

interface Geometry {
  switchRights: number[];
  rules: { left: number; right: number }[];
  dependents: { count: number; heights: number[]; span: number };
}

/** What the section draws: its switches' right edges, its rules, its dependent rows. */
function geometryOf(region: Locator): Promise<Geometry> {
  return region.evaluate((root) => {
    const inControl = (el: Element) =>
      el.closest(
        // A disabled settings row is a group too (aria-disabled), but a row, not a control.
        "[data-slot=switch], button, input, select, textarea, [role=radiogroup], [role=group]:not([data-slot=setting-row], [data-slot=field]), table, [data-slot=choice-card], [inert]",
      ) !== null;
    const switchRights = [...root.querySelectorAll("[data-slot=switch]")]
      .filter((el) => !inControl(el.parentElement ?? el))
      .map((el) => el.getBoundingClientRect().right);
    const rules = [...root.querySelectorAll("*")]
      .filter((el) => {
        if (inControl(el)) {
          return false;
        }
        const style = getComputedStyle(el);
        const ruled = (width: string, kind: string) =>
          Number.parseFloat(width) > 0 && kind !== "none";
        return (
          style.borderTopLeftRadius === "0px" &&
          (ruled(style.borderTopWidth, style.borderTopStyle) ||
            ruled(style.borderBottomWidth, style.borderBottomStyle)) &&
          el.getBoundingClientRect().width > 0
        );
      })
      .map((el) => {
        const box = el.getBoundingClientRect();
        return { left: Math.round(box.left), right: Math.round(box.right) };
      });
    const rows = [
      ...root.querySelectorAll(
        "[data-slot=setting-row][data-depth=dependent], [data-depth=dependent]",
      ),
    ].filter(
      (el, _index, all) =>
        !all.some((other) => other !== el && other.contains(el)),
    );
    const boxes = rows.map((el) => el.getBoundingClientRect());
    return {
      switchRights,
      rules,
      dependents: {
        count: rows.length,
        heights: boxes.map((box) => Math.round(box.height)),
        span:
          boxes.length === 0
            ? 0
            : Math.round((boxes.at(-1)?.bottom ?? 0) - (boxes.at(0)?.top ?? 0)),
      },
    };
  });
}

function expectOneEdge(geometry: Geometry) {
  expect(geometry.switchRights.length).toBeGreaterThan(1);
  const first = geometry.switchRights[0] ?? 0;
  for (const right of geometry.switchRights) {
    expect(
      Math.abs(right - first),
      "every switch on one right edge",
    ).toBeLessThanOrEqual(1);
  }
}

function expectOneDivider(geometry: Geometry) {
  expect(geometry.rules.length).toBeGreaterThan(0);
  const first = geometry.rules[0] ?? { left: 0, right: 0 };
  for (const rule of geometry.rules) {
    expect(
      Math.abs(rule.left - first.left),
      "every rule starts at one x",
    ).toBeLessThanOrEqual(1);
    expect(
      Math.abs(rule.right - first.right),
      "every rule ends at one x",
    ).toBeLessThanOrEqual(1);
  }
}

/** Turning the parent over moves no edge and only enables or disables the rows under it. */
async function expectParentOnlySwitches(
  region: Locator,
  parent: Locator,
  /**
   * `rows` (the default): every dependent keeps its height. `labels`: only their labels' boxes, for
   * a page where turning the parent on brings a refusal under a dependent (HTTPS with no
   * certificate says to choose one): a must-see line, not a row.
   */
  measure: "rows" | "labels" = "rows",
) {
  const before = await geometryOf(region);
  expect(before.dependents.count).toBeGreaterThan(0);
  await parent.click();
  // The words' height glides; wait for it to settle.
  await region.page().waitForTimeout(800);
  const after = await geometryOf(region);
  if (measure === "rows") {
    expect(after.dependents).toEqual(before.dependents);
  } else {
    expect(after.dependents.count).toBe(before.dependents.count);
    expect(after.dependents.heights).toEqual(before.dependents.heights);
  }
  expect(after.switchRights).toEqual(before.switchRights);
}

async function signIn(page: Page) {
  await page.goto("/ui/");
  await page.getByLabel(copy.signIn.username).fill("example-admin");
  await page.getByLabel(copy.signIn.password, { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: copy.signIn.submit }).click();
  await expectDashboard(page);
}

const smbSection = (page: Page) =>
  page.getByRole("region", { name: copy.sharedFolder.page.smb.title });

async function openFolder(page: Page, name: string) {
  await page.goto("/ui/storage/shared-folders");
  await page
    .getByRole("link", {
      name: new RegExp(`^Open shared folder \\u2068?${name}\\u2069?$`),
    })
    .click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible(LONG);
  await expect(
    smbSection(page).getByRole("switch", {
      name: copy.sharedFolder.page.smb.share,
    }),
  ).toBeVisible(LONG);
  // The page's blocks come in once when it opens (slice 32); measure only once they have landed,
  // or a block still rising reads a pixel off.
  await expect(page.locator("[data-entering]")).toHaveCount(0, LONG);
}

for (const width of [1440, 390]) {
  test.describe(`at ${String(width)}px`, () => {
    test.use({ viewport: { width, height: 1000 } });

    test("a shared folder's SMB section: one edge, one divider, a parent that only switches", async ({
      page,
      rpc,
    }) => {
      expect(rpc.calls).toEqual([]);
      await signIn(page);
      await answerWithScenario(page, "sharesSome", SHARES_CALLS);
      for (const folder of ["Photos", "Backups"]) {
        await openFolder(page, folder);
        const region = smbSection(page);
        const geometry = await geometryOf(region);
        expectOneEdge(geometry);
        expectOneDivider(geometry);
        await expectParentOnlySwitches(
          region,
          region.getByRole("switch", {
            name: copy.sharedFolder.page.smb.share,
          }),
        );
        // A dependent is disabled exactly while the parent is off.
        const share = region.getByRole("switch", {
          name: copy.sharedFolder.page.smb.share,
        });
        const readonly = region.getByRole("switch", {
          name: copy.folderSmb.form.readonly,
        });
        if ((await share.getAttribute("aria-checked")) === "true") {
          await expect(readonly).not.toHaveAttribute("aria-disabled", "true");
        } else {
          await expect(readonly).toHaveAttribute("aria-disabled", "true");
        }
        expectOneDivider(await geometryOf(region));
        // Leave without a question: put the switch back.
        await region
          .getByRole("switch", { name: copy.sharedFolder.page.smb.share })
          .click();
      }
    });

    test("the web interface's settings: one edge, one divider, HTTPS only switches", async ({
      page,
      rpc,
    }) => {
      rpc.loginWith("authenticated");
      await page.goto("/ui/system/workbench");
      await page.getByLabel(copy.signIn.username).fill("example-admin");
      await page
        .getByLabel(copy.signIn.password, { exact: true })
        .fill(PASSWORD);
      await page
        .getByLabel(copy.signIn.password, { exact: true })
        .press("Enter");
      const https = page.getByRole("switch", { name: copy.system.web.https });
      await expect(https).toBeVisible(LONG);
      // The settings form: the column of rows that holds the switch.
      const region = https.locator(
        "xpath=ancestor::div[contains(concat(' ', normalize-space(@class), ' '), ' max-w-3xl ')][1]",
      );
      const geometry = await geometryOf(region);
      expectOneEdge(geometry);
      expectOneDivider(geometry);
      await expectParentOnlySwitches(region, https, "labels");
      await expectParentOnlySwitches(region, https, "labels");
    });
  });
}
