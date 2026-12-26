// SPDX-License-Identifier: GPL-3.0-or-later
// axe with the WCAG 2.2 AA rules over every page of the interface (Phase 6, docs/08 "Accessibility"),
// in the production build under the snippet's headers, in light and in dark. Each page is opened
// signed in as an administrator, waits until its data is on screen (its main heading, no skeleton, no
// busy region), and must have no violation. The theme is the one the browser has chosen, written
// where the theme's store keeps it (support/fixtures.ts, `theme`). Motion is reduced, so every page is
// checked at its end state. Any CSP violation, console error or page error fails a page too
// (support/fixtures.ts).
//
// PAGES (support/pages.ts) has one line per route file under src/routes/_signedIn: a new page is one
// more line, and the first test fails while a route file has no line.
//
// A11Y_SHOTS=<dir> also saves a full-page picture of each page in each theme at 390 and 1280 wide,
// as <page>-<theme>-<width>.png, for a visual pass. Off by default; the pictures are not committed.
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { readdirSync } from "node:fs";
import { join, sep } from "node:path";
import { fileURLToPath } from "node:url";
import copy from "../src/locales/en/common.json" with { type: "json" };
import { expect, test } from "./support/fixtures.ts";
import { expectLoaded, PAGES, PLUGIN_PAGES, signIn } from "./support/pages.ts";
import { answerWithScenario } from "./support/scenarioRoute.ts";

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const THEMES = ["light", "dark"] as const;
const SHOT_WIDTHS = [390, 1280] as const;
const SHOTS = process.env.A11Y_SHOTS ?? "";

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
