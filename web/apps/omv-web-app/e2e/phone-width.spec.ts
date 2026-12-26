// SPDX-License-Identifier: GPL-3.0-or-later
// No page is wider than a phone (slice 28; owner, 2026-12-26, on an iPhone: "Mobile rendering is not
// confined to the screen dimensions which is causing a horizontal scroll").
//
// Two checks, on a touch screen as a phone has one:
// - the page is no wider than the screen: the document's scroll width is at most the viewport's, and
//   a failure names each element that reaches past the right edge with nothing clipping it;
// - every text field shows its text at 16px or more. Safari on iOS zooms the page in when a smaller
//   field takes focus and keeps the zoom afterwards, which is what the owner saw: from the sign-in
//   form on, every screen cut off at the right (css-ui-style src/touch-fields.css). No driven browser
//   performs that zoom, so the size that causes it is what is checked.
//
// Under snippet-headers (Chromium, in CI): the sign-in page, the loading screen, the dashboard of
// several NAS shapes, and every page of support/pages.ts, each at 360 and 393 wide with a touch
// screen and the mobile viewport. Under iphone-webkit (WebKit with Safari's iPhone settings, local
// only: `ATRIUM_WEBKIT=1`, see playwright.config.ts): the sign-in page, the loading screen and the
// dashboards.
import type { Page } from "@playwright/test";
import copy from "../src/locales/en/common.json" with { type: "json" };
import type { ScenarioName } from "../src/mocks/scenarios.ts";
import { expect, test } from "./support/fixtures.ts";
import { expectLoaded, PAGES, PLUGIN_PAGES, signIn } from "./support/pages.ts";
import { answerWithScenario } from "./support/scenarioRoute.ts";

/** The phone widths checked in Chromium: a small Android phone and an iPhone 15. */
const WIDTHS = [360, 393] as const;
const HEIGHT = 852;

/** The dashboard's NAS shapes: the contract's default, and the mock's real-NAS shapes. */
const DASHBOARDS: readonly (ScenarioName | null)[] = [
  null,
  "dashboardSmallNas",
  "dashboardMixed",
  "dashboard24Disks",
];

interface Width {
  /** The document's scroll width and the viewport's width, in CSS pixels. */
  scrollWidth: number;
  viewport: number;
  /** Each element past the right edge that nothing clips, deepest first, for the failure message. */
  past: string[];
  /** Each visible text field whose text is under 16px. */
  smallFields: string[];
}

/** How wide the page is, and what makes it so. */
async function measure(page: Page): Promise<Width> {
  return page.evaluate(() => {
    const viewport = window.innerWidth;
    const clipped = (el: Element): boolean => {
      for (let a = el.parentElement; a !== null; a = a.parentElement) {
        if (getComputedStyle(a).overflowX !== "visible") {
          return true;
        }
      }
      return false;
    };
    const over = Array.from(document.querySelectorAll("body *")).filter(
      (el) => {
        const box = el.getBoundingClientRect();
        return box.width > 0 && box.right > viewport + 1 && !clipped(el);
      },
    );
    const name = (el: Element): string => {
      const slot = el.getAttribute("data-slot");
      const cls = (el.getAttribute("class") ?? "").slice(0, 120);
      const text = (el.textContent ?? "").trim().slice(0, 40);
      return `<${el.tagName.toLowerCase()}${slot === null ? "" : ` data-slot=${slot}`} class="${cls}"> right ${Math.round(el.getBoundingClientRect().right)}: ${text}`;
    };
    const past = over
      .filter((el) => !over.some((o) => o !== el && el.contains(o)))
      .map(name);
    const fields = Array.from(
      document.querySelectorAll<HTMLElement>(
        'input:not([type="checkbox"], [type="radio"], [type="range"], [type="color"], [type="file"], [type="button"], [type="submit"], [type="reset"], [type="image"], [type="hidden"]), select, textarea',
      ),
    ).filter((el) => el.getClientRects().length > 0);
    const smallFields = fields
      .filter((el) => parseFloat(getComputedStyle(el).fontSize) < 16)
      .map(
        (el) =>
          `${el.tagName.toLowerCase()} ${el.getAttribute("aria-label") ?? el.id}: ${getComputedStyle(el).fontSize}`,
      );
    return {
      scrollWidth: document.documentElement.scrollWidth,
      viewport,
      past,
      smallFields,
    };
  });
}

/** The page fits `width` and its text fields will not make Safari zoom. */
async function expectFits(page: Page, width: number, what: string) {
  // Fonts in and a frame drawn, so no width is caught mid-change.
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise((resolve) => requestAnimationFrame(resolve));
  });
  const m = await measure(page);
  expect(m.viewport, `${what}: the viewport`).toBe(width);
  expect(
    m.scrollWidth,
    `${what} at ${String(width)}px is wider than the screen; past the right edge:\n${m.past.join("\n")}`,
  ).toBeLessThanOrEqual(width + 1);
  expect(m.past, `${what} at ${String(width)}px: past the right edge`).toEqual(
    [],
  );
  expect(m.smallFields, `${what}: text fields under 16px`).toEqual([]);
}

/** The width the project draws at: the iPhone's own in WebKit, else each of WIDTHS. */
function widthsOf(browserName: string, page: Page): readonly number[] {
  return browserName === "webkit"
    ? [page.viewportSize()?.width ?? 393]
    : WIDTHS;
}

test.use({ reducedMotion: "reduce", theme: "dark" });

test.describe("a phone", () => {
  // Chromium as a phone: the mobile viewport and a touch screen. WebKit takes the iPhone's settings
  // from its project.
  test.use({ isMobile: true, hasTouch: true });

  test("the sign-in page fits", async ({ page, browserName, rpc }) => {
    expect(rpc.calls).toEqual([]);
    for (const width of widthsOf(browserName, page)) {
      await page.setViewportSize({ width, height: HEIGHT });
      await page.goto("/ui/");
      await expect(page.getByLabel(copy.signIn.username)).toBeVisible();
      await page.waitForLoadState("networkidle");
      await expectFits(page, width, "sign-in");
    }
  });

  test("the loading screen fits", async ({ page, browserName, rpc }) => {
    rpc.loginWith("authenticated");
    await signIn(page);
    // The disk list answers slowly, as on a NAS with sleeping disks, so the screen stays up.
    let hold = true;
    await page.route("**/rpc.php", async (route) => {
      const body = route.request().postDataJSON() as {
        service?: string;
        method?: string;
      } | null;
      if (hold && body?.service === "DiskMgmt" && body.method === "getList") {
        await new Promise((resolve) => setTimeout(resolve, 2500));
      }
      await route.fallback();
    });
    for (const width of widthsOf(browserName, page)) {
      await page.setViewportSize({ width, height: HEIGHT });
      await page.goto("/ui/storage/disks");
      const screen = page.locator('[data-slot="boot-screen"]');
      await expect(screen).toBeVisible();
      await expectFits(page, width, "the loading screen");
      await expect(screen).toHaveCount(0, { timeout: 10_000 });
    }
    hold = false;
  });

  test.describe("the dashboard", () => {
    // OMV answers 500 for the S.M.A.R.T. reading of a USB stick or an eMMC, and for the monitoring
    // settings of a disk that has none (src/mocks/dashboardScenarios.ts); Chromium logs each reply as
    // a failed resource.
    test.use({
      extraAllowances: {
        list: [
          {
            reason:
              "Smart.getInformation and Smart.getDeviceSettings answer 500 for some disks",
            matches: (message, origin) =>
              message.location().url === `${origin}/rpc.php` &&
              message
                .text()
                .startsWith(
                  "Failed to load resource: the server responded with a status of 500",
                ),
          },
        ],
      },
    });

    for (const scenario of DASHBOARDS) {
      test(`the dashboard fits, ${scenario ?? "the contract's examples"}`, async ({
        page,
        browserName,
        rpc,
      }) => {
        rpc.loginWith("authenticated");
        await signIn(page);
        if (scenario !== null) {
          await answerWithScenario(
            page,
            scenario,
            (call) => !call.startsWith("Session."),
          );
          await page.goto("/ui/");
        }
        await expectLoaded(page);
        for (const width of widthsOf(browserName, page)) {
          await page.setViewportSize({ width, height: HEIGHT });
          await expectFits(
            page,
            width,
            `the dashboard (${scenario ?? "default"})`,
          );
        }
      });
    }
  });

  test.describe("every page", () => {
    // Every page in Chromium only; the WebKit project checks the screens above.
    test.skip(({ browserName }) => browserName !== "chromium");

    for (const [route, check] of [
      ...Object.entries(PAGES),
      ...Object.entries(PLUGIN_PAGES),
    ]) {
      test(`${route} fits`, async ({ page, rpc }) => {
        rpc.loginWith("authenticated");
        await page.setViewportSize({ width: WIDTHS[1], height: HEIGHT });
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
        for (const width of [...WIDTHS].reverse()) {
          await page.setViewportSize({ width, height: HEIGHT });
          await expectFits(page, width, route);
        }
      });
    }
  });
});
