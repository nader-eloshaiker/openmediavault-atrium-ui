// SPDX-License-Identifier: GPL-3.0-or-later
// Sign in, see the shell, use its menus and the pending-changes band, sign out, under the snippet's
// headers (UI-1), which enforce Trusted Types. The page is found by what a person sees: the form's
// labels and the buttons' names, taken from the app's own English catalogue so a copy change does not
// break this.
// Any CSP violation, console error, page error or request to another origin fails a test
// (support/fixtures.ts).
import type { Page } from "@playwright/test";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import copy from "../src/locales/en/common.json" with { type: "json" };
import { expect, test } from "./support/fixtures.ts";
import { breakThePolicy, CANARY_VIOLATIONS } from "./support/observer.ts";
import {
  expectDashboard,
  openNavGroup,
  revealPendingBand,
} from "./support/shell.ts";
import { DIST } from "./support/snippetServer.ts";

// Typed into the mock only; no real system is involved.
const PASSWORD = "not-a-real-password";

/** The user menu, whoever signed in: its name starts the same way for every account. */
const ACCOUNT = new RegExp(`^${copy.user.menu.split("{{name}}")[0] ?? ""}`);

async function signIn(page: Page, username: string) {
  await page.getByLabel(copy.signIn.username).fill(username);
  await page.getByLabel(copy.signIn.password, { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: copy.signIn.submit }).click();
}

async function signOut(page: Page) {
  await page.getByRole("button", { name: ACCOUNT }).click();
  await page.getByRole("menuitem", { name: copy.user.signOut }).click();
}

test("signed out, an administrator signs in and out", async ({ page, rpc }) => {
  rpc.loginWith("authenticated");
  await page.goto("/ui/");

  await expect(page.getByLabel(copy.signIn.username)).toBeVisible();
  // UI-12: served over plain HTTP, the page where the password is typed says so, with no link.
  const notice = page.getByRole("region", { name: copy.httpNotice.label });
  await expect(notice).toContainText(copy.httpNotice.signInBody);
  await expect(notice.getByRole("link")).toHaveCount(0);
  await page.getByLabel(copy.signIn.username).fill("example-admin");
  await page.getByLabel(copy.signIn.password, { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: copy.signIn.submit }).click();

  await expectDashboard(page);
  await expect(
    page.getByLabel(copy.signIn.password, { exact: true }),
  ).toHaveCount(0);

  await signOut(page);
  await expect(page.getByLabel(copy.signIn.username)).toBeVisible();
  expect(rpc.calls).toContain("Session.login");
  expect(rpc.calls).toContain("Session.logout");

  // On a phone, with the notice that says so, the whole form is still in view.
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByText(copy.signIn.signedOutNotice)).toBeVisible();
  await expect(
    page.getByRole("button", { name: copy.signIn.submit }),
  ).toBeInViewport({ ratio: 1 });
});

test("signed out, a page asked for opens after sign-in; an unknown one opens the dashboard (UI-3)", async ({
  page,
  rpc,
}) => {
  rpc.loginWith("authenticated");
  await page.goto("/ui/network/interfaces");
  await expect(page).toHaveURL(/\/ui\/sign-in$/);
  await signIn(page, "example-admin");
  await expect(page).toHaveURL(/\/ui\/network\/interfaces$/);
  await expect(
    page.getByRole("heading", { level: 1, name: copy.interfaces.title }),
  ).toBeVisible();

  // A new visit to an address that is not one of the interface's pages: the start page.
  await signOut(page);
  await page.goto("/ui/no/such/page");
  await expect(page).toHaveURL(/\/ui\/sign-in$/);
  await signIn(page, "example-admin");
  await expectDashboard(page);
});

test("signed out, a user with a one-time code signs in and out", async ({
  page,
  rpc,
}) => {
  rpc.loginWith("challengeRequired");
  await page.goto("/ui/");

  await page.getByLabel(copy.signIn.username).fill("example-2fa");
  await page.getByLabel(copy.signIn.password, { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: copy.signIn.submit }).click();

  const code = page.getByRole("textbox", { name: copy.totp.code });
  await expect(code).toBeVisible();
  await code.fill("123456");
  await page.getByRole("button", { name: copy.totp.submit }).click();

  await expectDashboard(page);
  await signOut(page);
  await expect(page.getByLabel(copy.signIn.username)).toBeVisible();

  // OMV drops a pending sign-in on any other call (A10): nothing between login and verify.
  const login = rpc.calls.indexOf("Session.login");
  expect(login).toBeGreaterThanOrEqual(0);
  expect(rpc.calls[login + 1]).toBe("Session.verify");
});

test("an administrator uses the shell: menus, a page with tabs, and applying pending changes", async ({
  page,
  rpc,
}) => {
  rpc.loginWith("authenticated");
  rpc.withPendingChanges();
  await page.goto("/ui/");
  await signIn(page, "example-admin");
  await expectDashboard(page);

  // The user menu: who is signed in, the appearance, the classic interface, About.
  await page.getByRole("button", { name: ACCOUNT }).click();
  await expect(
    page.getByRole("menuitemradio", { name: copy.theme.system }),
  ).toBeVisible();
  await page.getByRole("menuitemradio", { name: copy.theme.dark }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.getByRole("menuitem", { name: copy.user.about }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: copy.about.title }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: new RegExp(copy.about.links.repo) }),
  ).toHaveAttribute("rel", /noopener/);
  // The version this build belongs to, with its release notes, the website and the components.
  await expect(page.getByText(/^8\.\d+\.\d+(-beta\d+)?$/u)).toBeVisible();
  await expect(
    page.getByRole("link", { name: new RegExp(copy.about.releaseNotes) }),
  ).toHaveAttribute("href", /\/releases\/tag\/v8\.\d+\.\d+/u);
  await expect(
    page.getByRole("link", { name: new RegExp(copy.about.links.components) }),
  ).toHaveAttribute("href", /\/openmediavault-atrium-ui\/storybook\/$/u);

  // A page with tabs (slice 24): the menu opens its first tab, which takes focus to its title, and
  // the top bar's "Classic" opens the same tab there, in the hash form. Opening it draws nothing.
  const before = rpc.calls.length;
  const stats = copy.nav.items.diagnostics["performance-statistics"];
  await openNavGroup(page, "diagnostics");
  await page
    .getByRole("navigation", { name: copy.app.navigation })
    .getByRole("link", { name: stats, exact: true })
    .click();
  await expect(
    page.getByRole("heading", { level: 1, name: stats }),
  ).toBeFocused();
  await expect(page).toHaveURL(
    /\/ui\/diagnostics\/performance-statistics\/cpu$/u,
  );
  const classic = page
    .getByRole("banner")
    .getByRole("link", { name: `${copy.classic.thisPage} ${copy.app.newTab}` });
  await expect(classic).toHaveAttribute(
    "href",
    "/#/diagnostics/performance-statistics/cpu",
  );
  await expect(classic).toHaveAttribute("target", "_blank");
  await expect(classic).toHaveAttribute("rel", "noopener noreferrer");
  expect(rpc.calls.slice(before)).not.toContain("Rrd.generate");

  // The pending band: the apply confirmation, then the task, then the band is gone.
  const band = page.getByRole("region", { name: copy.pending.label });
  await revealPendingBand(page);
  await expect(band).toBeVisible();
  const applyLabel = copy.pending.apply_other.replace("{{count}}", "2");
  await band.getByRole("button", { name: applyLabel }).click();
  const confirm = page.getByRole("alertdialog");
  await expect(
    confirm.getByRole("button", { name: copy.pending.cancel }),
  ).toBeFocused();
  await confirm.getByRole("button", { name: applyLabel }).click();
  await expect(band).toHaveCount(0);
  expect(rpc.calls).toContain("Config.applyChangesBg");

  // The tasks menu keeps the result until it is dismissed.
  await page
    .getByRole("button", {
      name: copy.tasks.menuEnded_one.replace("{{count}}", "1"),
    })
    .click();
  await expect(
    page.getByRole("menuitem", { name: new RegExp(copy.pending.applyTask) }),
  ).toContainText(copy.tasks.done);
  await page.keyboard.press("Escape");

  await signOut(page);
  await expect(page.getByLabel(copy.signIn.username)).toBeVisible();
});

test("the observer reports a violation, so a clean run is evidence", async ({
  page,
  observed,
}) => {
  await page.goto("/ui/");
  await expect(page.getByLabel(copy.signIn.username)).toBeVisible();
  await breakThePolicy(page);
  for (const expected of CANARY_VIOLATIONS) {
    await expect
      .poll(() => observed.violations)
      .toContainEqual(expect.stringMatching(expected));
  }
  // Caught as intended: clear the record so the fixture's own check passes.
  observed.violations.length = 0;
  observed.consoleErrors.length = 0;
});

test("every reply under /ui/ carries the snippet's headers", async ({
  request,
  server,
}) => {
  const asset = readdirSync(join(DIST, "assets")).find((f) =>
    f.endsWith(".js"),
  );
  expect(asset, "the build has a script").toBeDefined();
  const cases = [
    { path: "/ui/", status: 200, headers: server.replies.app },
    { path: "/ui/index.html", status: 200, headers: server.replies.app },
    { path: "/ui/storage/disks", status: 200, headers: server.replies.app },
    {
      path: `/ui/assets/${asset ?? ""}`,
      status: 200,
      headers: server.replies.assets,
    },
    {
      path: "/ui/assets/missing-00000000.js",
      status: 404,
      headers: server.replies.missing,
    },
    // The build has no plugin index: the plain 404, never index.html (no plugin pages).
    {
      path: "/ui/plugins/index.json",
      status: 404,
      headers: server.replies.missing,
    },
    {
      path: "/ui/plugins/other.json",
      status: 404,
      headers: server.replies.missing,
    },
  ];
  for (const { path, status, headers } of cases) {
    const response = await request.get(path, { maxRedirects: 0 });
    expect(response.status(), path).toBe(status);
    const sent = response.headers();
    for (const h of headers) {
      expect(sent[h.name.toLowerCase()], `${path} ${h.name}`).toBe(h.value);
    }
    expect(
      sent["content-security-policy-report-only"],
      `${path} report-only`,
    ).toBeUndefined();
  }
  const missingIndex = await request.get("/ui/plugins/index.json");
  expect(await missingIndex.text()).toBe(server.replies.missingBody);
  const redirect = await request.get("/ui", { maxRedirects: 0 });
  expect(redirect.status()).toBe(301);
  expect(redirect.headers().location).toBe("/ui/");
});

test("on arrival the head arm swings in from its ramp once, and only the hub keeps turning", async ({
  page,
  rpc,
}) => {
  const runsOf = (where: string) =>
    page.locator(`${where} [data-slot=open-disk-picture]`).evaluate((svg) =>
      svg
        .getAnimations({ subtree: true })
        .map((a) => ({
          part: (a.effect as KeyframeEffect | null)?.target?.getAttribute(
            "data-part",
          ),
          iterations: a.effect?.getComputedTiming().iterations,
        }))
        .toSorted((a, b) => String(a.part).localeCompare(String(b.part))),
    );
  await page.goto("/ui/");
  // The arrival is the loading screen's (slice 16): the arm swings in there, once.
  expect(await runsOf("#boot")).toEqual([
    { part: "arm", iterations: 1 },
    { part: "spin", iterations: Infinity },
  ]);
  await expect(page.getByLabel(copy.signIn.username)).toBeVisible();
  await expect(page.locator('[data-slot="boot-screen"]')).toHaveCount(0);
  // The sign-in page it gives way to stands in for it: the arm is on its track, the hub turns.
  expect((await runsOf("#root")).filter((r) => r.part === "arm")).toEqual([]);
  expect(await runsOf("#root")).toContainEqual({
    part: "spin",
    iterations: Infinity,
  });
  expect(rpc.calls).not.toContain("Session.login");
});

test("under reduced motion the disk stands still", async ({ page, rpc }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/ui/");
  await expect(page.getByLabel(copy.signIn.username)).toBeVisible();
  const running = await page
    // The sign-in page's own picture, not the loading screen's fading over it (slice 16).
    .locator("#root [data-slot=open-disk-picture]")
    .evaluate(
      (svg) =>
        svg
          .getAnimations({ subtree: true })
          .filter((a) => a.playState === "running").length,
    );
  expect(running).toBe(0);
  expect(rpc.calls).not.toContain("Session.login");
});

test("the card carries the app's name, a password that can be shown, and the language", async ({
  page,
  rpc,
}) => {
  await page.goto("/ui/");
  const card = page.locator("[data-slot=sign-in-card]");
  await expect(card.getByText(copy.app.name, { exact: true })).toBeVisible();
  const password = page.getByLabel(copy.signIn.password, { exact: true });
  await password.fill("typed");
  await expect(password).toHaveAttribute("type", "password");
  await page.getByRole("button", { name: copy.signIn.showPassword }).click();
  await expect(password).toHaveAttribute("type", "text");
  await expect(
    page.getByRole("button", { name: `${copy.language.label}: English` }),
  ).toBeVisible();
  expect(rpc.calls).not.toContain("Session.login");
});

test.describe("the rain behind the sign-in, after the stock sign-in's", () => {
  // The page's clock is the test's: 30 seconds pass at once, and the rain's steps run as they would.
  const rain = (page: Page) => page.locator("canvas[data-slot=sign-in-rain]");

  for (const theme of ["light", "dark"] as const) {
    test.describe(`${theme} theme`, () => {
      test.use({ theme });

      test(`after 30 seconds with no input it falls; any input clears it (${theme})`, async ({
        page,
        rpc,
      }) => {
        await page.clock.install();
        await page.goto("/ui/");
        await expect(page.getByLabel(copy.signIn.username)).toBeVisible();
        await expect(rain(page)).not.toHaveAttribute("data-raining");

        await page.clock.runFor(29_000);
        await expect(rain(page)).not.toHaveAttribute("data-raining");
        await page.clock.runFor(2_000);
        await expect(rain(page)).toHaveAttribute("data-raining");

        const shots = process.env.A11Y_SHOTS ?? "";
        if (shots !== "") {
          // The arm's arrival is the page's own animation, not the test's clock: let it land.
          await page.evaluate(() =>
            Promise.all(document.getAnimations().map((a) => a.finished)),
          );
          for (const width of [390, 1280]) {
            await page.setViewportSize({
              width,
              height: width === 390 ? 844 : 900,
            });
            // A new size starts the rain over: let it fill in.
            await page.clock.runFor(8_000);
            await page.screenshot({
              path: join(shots, `sign-in-rain-${theme}-${String(width)}.png`),
            });
          }
        }

        // Typing is input: the rain clears and the wait starts over.
        await page.getByLabel(copy.signIn.username).fill("example-admin");
        await expect(rain(page)).not.toHaveAttribute("data-raining");
        await page.clock.runFor(20_000);
        await expect(rain(page)).not.toHaveAttribute("data-raining");
        await page.mouse.move(40, 400);
        await page.clock.runFor(20_000);
        await expect(rain(page)).not.toHaveAttribute("data-raining");
        await page.clock.runFor(11_000);
        await expect(rain(page)).toHaveAttribute("data-raining");
        // Waiting sends nothing: no sign-in, no keep-alive (UI-14).
        expect(rpc.calls).not.toContain("Session.login");
      });
    });
  }

  test.describe("under reduced motion", () => {
    test.use({ reducedMotion: "reduce" });

    test("it never falls", async ({ page, rpc }) => {
      await page.clock.install();
      await page.goto("/ui/");
      await expect(page.getByLabel(copy.signIn.username)).toBeVisible();
      await page.clock.runFor(60_000);
      await expect(rain(page)).not.toHaveAttribute("data-raining");
      expect(rpc.calls).not.toContain("Session.login");
    });
  });
});
