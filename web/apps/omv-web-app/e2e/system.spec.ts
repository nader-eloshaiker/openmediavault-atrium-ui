// SPDX-License-Identifier: GPL-3.0-or-later
// The System pages (docs/design/redesign-system.md) in a browser, under the snippet's headers: each
// opened by its address, through sign-in, and used from the keyboard. Any CSP violation, console
// error or request to another origin fails a test (support/fixtures.ts).
import copy from "../src/locales/en/common.json" with { type: "json" };
import { expect, test } from "./support/fixtures.ts";

// Typed into the mock only; no real system is involved.
const PASSWORD = "not-a-real-password";
const LONG = { timeout: 30_000 };

test("Date and time: a new time zone, chosen by typing a place, saved to the band", async ({
  page,
  rpc,
}) => {
  rpc.loginWith("authenticated");
  await page.goto("/ui/system/date-time");
  await page.getByLabel(copy.signIn.username).fill("example-admin");
  await page.getByLabel(copy.signIn.password).fill(PASSWORD);
  await page.getByLabel(copy.signIn.password).press("Enter");
  await expect(page).toHaveURL(/\/ui\/system\/date-time$/, LONG);
  await expect(
    page.getByRole("heading", { level: 1, name: copy.system.time.title }),
  ).toBeVisible(LONG);
  expect(rpc.calls).not.toContain("System.setTimeSettings");

  const zone = page.getByRole("combobox", { name: copy.system.time.zone });
  await zone.focus();
  await zone.press("Enter");
  await expect(page.getByRole("option").first()).toBeVisible();
  await page.keyboard.press("B");
  await page.keyboard.press("e");
  await page.keyboard.press("r");
  await expect(page.locator("[data-highlighted]")).toHaveText("Berlin");
  await page.keyboard.press("Enter");
  await expect(zone).toHaveText("Europe/Berlin");

  const bar = page.getByRole("region", { name: copy.services.save.region });
  await expect(bar).toContainText(copy.system.time.save.zoneCut);
  await bar.getByRole("button", { name: "Save the change" }).press("Enter");
  await expect(page.getByText(copy.services.save.saved).first()).toBeVisible(
    LONG,
  );
  expect(rpc.calls).toContain("System.setTimeSettings");
});
