// SPDX-License-Identifier: GPL-3.0-or-later
// The shell's rail and index (design language 6) and shrinking pending band (foundation 10), for the
// browser tests: the index lists the current page's area, so a test opens another area from the rail
// before following its page's link, as a reader does; and the pending band shrinks into the top bar's pill
// once the page has scrolled, so a test brings it back, as a reader does, before using it. Shared by
// the mock and VM suites.
import { expect, type Page } from "@playwright/test";
import copy from "../../src/locales/en/common.json" with { type: "json" };

export type NavGroupKey = keyof typeof copy.nav.groups;

/** Lists an area's pages in the index, from its tile on the rail, if they are not listed already. */
export async function openNavGroup(page: Page, group: NavGroupKey) {
  const head = page
    .getByRole("navigation", { name: copy.app.navigation })
    .getByRole("button", { name: copy.nav.groups[group], exact: true });
  if ((await head.getAttribute("aria-expanded")) === "false") {
    await head.click();
  }
  await expect(head).toHaveAttribute("aria-expanded", "true");
  // The index's pages drop into place one after another; a press during that can miss its link on
  // a slow machine, so wait until the navigation has no running animation or transition.
  await head
    .locator("xpath=ancestor::*[@data-slot='rail-nav'][1]")
    .evaluate(async (group) => {
      await new Promise((resolve) => requestAnimationFrame(resolve));
      await Promise.all(
        group
          .getAnimations({ subtree: true })
          .map((animation) => animation.finished.catch(() => undefined)),
      );
    });
}

/**
 * Brings the pending band back out of the pill if the page had scrolled far enough to shrink it. Waits
 * for the band to be there first (up to `timeout`), since it appears after a save.
 */
export async function revealPendingBand(page: Page, timeout = 30_000) {
  const band = page.getByRole("region", { name: copy.pending.label });
  await band.waitFor({ state: "attached", timeout });
  if ((await band.getAttribute("data-shrunk")) !== null) {
    await page.locator('[data-slot="pending-pill"]').click();
    await expect(band).not.toHaveAttribute("data-shrunk");
  }
}

/**
 * The dashboard has opened. Its main heading is its answer ("One issue needs attention."), not a fixed
 * word, so arrival is its tab title plus a main heading on screen. The first visit's welcome is off in
 * these tests (fixtures.ts, `welcomeSeen`). The loading screen stands over the page until the page's
 * reads are in (slice 16); the page under it is inert, so the test waits for it to go.
 */
export async function expectDashboard(page: Page) {
  await expect(page).toHaveTitle(new RegExp(`^${copy.dashboard.title}\\b`));
  await expect(page.locator('[data-slot="boot-screen"]')).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
}
