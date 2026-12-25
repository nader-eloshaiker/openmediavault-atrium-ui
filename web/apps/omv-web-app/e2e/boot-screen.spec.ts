// SPDX-License-Identifier: GPL-3.0-or-later
// The loading screen on a fresh load of a page (slice 16; owner, 2026-12-24: "for a split second, a
// table appears and then disappears"). A view transition paints in the top layer, above any z-index,
// so one run while the screen is up would draw the page's snapshot over the screen's card. None may
// run while the screen is up or fading, and the screen waits for a slow read behind it, so it fades
// into a page that is ready, not into skeleton rows.
import copy from "../src/locales/en/common.json" with { type: "json" };
import { expect, test } from "./support/fixtures.ts";
import { expectDashboard } from "./support/shell.ts";

// Typed into the mock only; no real system is involved.
const PASSWORD = "not-a-real-password";
/** How long the disk list takes to answer: slow, as on a real NAS with sleeping disks. */
const DISK_LIST_MS = 3000;

test("a fresh load waits behind the screen for a slow read, and no page change shows through it", async ({
  page,
  rpc: _rpc,
}) => {
  // Every view transition that really runs (its `ready` resolves) while the screen is in the page.
  await page.addInitScript(() => {
    const seen: string[] = [];
    (window as unknown as { shownOverScreen: string[] }).shownOverScreen = seen;
    const start = document.startViewTransition?.bind(document);
    if (start === undefined) {
      return;
    }
    document.startViewTransition = ((...args: Parameters<typeof start>) => {
      const transition = start(...args);
      transition.ready.then(
        () => {
          if (document.querySelector('[data-slot="boot-screen"]') !== null) {
            seen.push(window.location.pathname);
          }
        },
        () => undefined,
      );
      return transition;
    }) as typeof start;
  });
  await page.goto("/ui/");
  await page.getByLabel(copy.signIn.username).fill("example-admin");
  await page.getByLabel(copy.signIn.password, { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: copy.signIn.submit }).click();
  await expectDashboard(page);

  await page.route("**/rpc.php", async (route) => {
    const body = route.request().postDataJSON() as {
      service?: string;
      method?: string;
    } | null;
    if (body?.service === "DiskMgmt" && body.method === "getList") {
      await new Promise((resolve) => setTimeout(resolve, DISK_LIST_MS));
    }
    await route.fallback();
  });
  const opened = Date.now();
  await page.goto("/ui/storage/disks");
  const screen = page.locator('[data-slot="boot-screen"]');
  await expect(screen).toBeVisible();
  const table = page.getByRole("table", { name: copy.disks.tableLabel });
  // The screen stays until the disk list has answered, then goes.
  await expect(screen).toHaveCount(0, { timeout: DISK_LIST_MS + 4000 });
  expect(Date.now() - opened).toBeGreaterThanOrEqual(DISK_LIST_MS);
  await expect(
    table.getByRole("link", { name: "Open disk /dev/sdb" }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () =>
        (window as unknown as { shownOverScreen: string[] }).shownOverScreen,
    ),
  ).toEqual([]);
});

test("a fresh load of the password form's address gives focus to Change password once the screen goes", async ({
  page,
  rpc: _rpc,
}) => {
  await page.goto("/ui/");
  await page.getByLabel(copy.signIn.username).fill("example-admin");
  await page.getByLabel(copy.signIn.password, { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: copy.signIn.submit }).click();
  await expectDashboard(page);

  // The stock address, opened as a new load (a link from the classic interface or a bookmark): the
  // app is inert behind the screen, so the page's arrival focus must wait for it to go.
  await page.goto("/ui/account/password");
  await expect(page.locator('[data-slot="boot-screen"]')).toHaveCount(0);
  await expect(
    page.getByRole("heading", { level: 2, name: copy.account.password }),
  ).toBeFocused();
});

test("a fresh load with no session gives focus to the user name once the screen goes", async ({
  page,
  rpc: _rpc,
}) => {
  await page.goto("/ui/");
  await expect(page.locator('[data-slot="boot-screen"]')).toHaveCount(0);
  await expect(page.getByLabel(copy.signIn.username)).toBeFocused();
});
