// SPDX-License-Identifier: GPL-3.0-or-later
// Diagnostics > Performance statistics (slice 24; UI-10, third exception, owner 2026-12-25), in the
// production build under the snippet's headers, on the contract's examples: the menu opens the CPU
// tab, the picture is OMV's own from /download.php for Rrd.getGraph with the fixed name and period,
// the period holds on the next tab, the file systems are chosen with the system drive first, and
// "Redraw graphs" runs Rrd.generate as a task and reads the pictures again. Monitoring links here.
// The page loads without a page error, console error or CSP violation (support/fixtures.ts fails the
// test on any). No real system is involved.
import type { Locator, Page } from "@playwright/test";
import copy from "../src/locales/en/common.json" with { type: "json" };
import { expect, test } from "./support/fixtures.ts";
import { expectDashboard, openNavGroup } from "./support/shell.ts";

// Typed into the mock only.
const PASSWORD = "not-a-real-password";

async function signIn(page: Page) {
  await page.goto("/ui/");
  await page.getByLabel(copy.signIn.username).fill("example-admin");
  await page.getByLabel(copy.signIn.password, { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: copy.signIn.submit }).click();
  await expectDashboard(page);
}

/** The picture's address, as the parameters the transport wrote. */
async function pictureOf(img: Locator) {
  const src = (await img.getAttribute("src")) ?? "";
  const url = new URL(src, "http://nas.example");
  return {
    path: url.pathname,
    service: url.searchParams.get("service"),
    method: url.searchParams.get("method"),
    params: JSON.parse(url.searchParams.get("params") ?? "null") as unknown,
    time: Number(url.searchParams.get("time")),
  };
}

const graph = (page: Page) => page.getByRole("img", { name: /^Graph of / });

test("an administrator reads the performance graphs and redraws them", async ({
  page,
  rpc,
}) => {
  await signIn(page);
  const title = copy.perfStats.title;
  await openNavGroup(page, "diagnostics");
  await page
    .getByRole("navigation", { name: copy.app.navigation })
    .getByRole("link", { name: title, exact: true })
    .click();
  await expect(page).toHaveURL(
    /\/ui\/diagnostics\/performance-statistics\/cpu$/u,
  );
  await expect(
    page.getByRole("heading", { level: 1, name: title }),
  ).toBeFocused();

  // The CPU tab: OMV's picture of the first core for the last day, loaded.
  await expect(graph(page)).toBeVisible();
  expect(await pictureOf(graph(page))).toMatchObject({
    path: "/download.php",
    service: "Rrd",
    method: "getGraph",
    params: { kind: "cpu-0", period: "day" },
  });
  await expect
    .poll(() =>
      graph(page).evaluate((img: HTMLImageElement) => img.naturalWidth),
    )
    .toBeGreaterThan(0);
  expect(rpc.calls).not.toContain("Rrd.generate");

  // The period holds on the next tab.
  await page
    .getByRole("radiogroup", { name: copy.pluginPages.graph.periodChoice })
    .getByRole("radio", { name: copy.pluginPages.graph.periods.month })
    .click();
  await expect
    .poll(async () => (await pictureOf(graph(page))).params)
    .toEqual({
      kind: "cpu-0",
      period: "month",
    });
  await page
    .getByRole("navigation", { name: copy.perfStats.tabs })
    .getByRole("link", { name: copy.perfStats.tab.df })
    .click();
  const choice = page.getByRole("radiogroup", {
    name: copy.perfStats.choice.df,
  });
  await expect(choice.getByRole("radio").first()).toHaveAccessibleName(
    copy.perfStats.system,
  );
  await expect(choice.getByRole("radio").first()).toBeChecked();
  await expect
    .poll(async () => (await pictureOf(graph(page))).params)
    .toEqual({
      kind: "df-root",
      period: "month",
    });

  // Redraw: a task, then the pictures are read again with a later time.
  const before = (await pictureOf(graph(page))).time;
  await page.waitForTimeout(1100);
  await page.getByRole("button", { name: copy.perfStats.redraw.label }).click();
  await expect(
    page.getByText(/^openmediavault drew the graphs at /u),
  ).toBeVisible();
  expect(rpc.calls.filter((c) => c === "Rrd.generate")).toHaveLength(1);
  expect((await pictureOf(graph(page))).time).toBeGreaterThan(before);
});

test("Monitoring links to the performance graphs", async ({ page, rpc }) => {
  await signIn(page);
  await openNavGroup(page, "system");
  await page
    .getByRole("navigation", { name: copy.app.navigation })
    .getByRole("link", { name: copy.nav.items.system.monitoring, exact: true })
    .click();
  await page
    .getByRole("link", { name: copy.system.monitoring.graphsLink })
    .click();
  await expect(page).toHaveURL(
    /\/ui\/diagnostics\/performance-statistics\/cpu$/u,
  );
  await expect(graph(page)).toBeVisible();
  expect(rpc.calls).not.toContain("Rrd.generate");
});
