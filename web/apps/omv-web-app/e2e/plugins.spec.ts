// SPDX-License-Identifier: GPL-3.0-or-later
// Plugin pages (decision D14, docs/design/plugin-contracts.md) in the production build under the
// snippet's headers, on the mock's plugin index and its FTP, USB backup and ClamAV backend
// (src/mocks/pluginScenarios.ts): FTP opened from the Add-ons page, a share added through the
// plugin's own form, a ban rule deleted through the plain confirmation, and a USB backup job deleted
// behind its typed name. Only calls the index lists are sent. Every page loads without a page error,
// console error or CSP violation (support/fixtures.ts fails the test on any). No real system is
// involved.
import type { Page } from "@playwright/test";
import copy from "../src/locales/en/common.json" with { type: "json" };
import { expect, test } from "./support/fixtures.ts";
import { expectDashboard } from "./support/shell.ts";

// Typed into the mock only.
const PASSWORD = "not-a-real-password";

/** A name as the page writes it: each name inside it isolated (FSI and PDI), which a match ignores. */
const isolated = (text: string): RegExp =>
  new RegExp(
    `^${[...text]
      .map((c) => c.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
      .join("[\\u2068\\u2069]*")}$`,
  );

const fill = (text: string, values: Record<string, string>): string =>
  text.replace(/\{\{(\w+)\}\}/g, (_, key: string) => values[key] ?? "");

async function signIn(page: Page) {
  await page.goto("/ui/");
  await page.getByLabel(copy.signIn.username).fill("example-admin");
  await page.getByLabel(copy.signIn.password, { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: copy.signIn.submit }).click();
  await expectDashboard(page);
}

const pluginCalls = (calls: string[]) =>
  calls.filter((c) => /^(FTP|UsbBackup|ClamAV)\./u.test(c));

test("opens FTP from the Add-ons page and adds a share", async ({
  page,
  rpc,
}) => {
  await signIn(page);
  await page.goto("/ui/add-ons");
  const list = page.getByRole("list", { name: copy.addOns.list });
  await list.getByRole("link", { name: "FTP" }).click();
  await expect(page).toHaveURL(/\/ui\/add-ons\/ftp\/home$/u);
  await expect(
    page.getByRole("heading", { level: 1, name: "FTP" }),
  ).toBeVisible();
  expect(
    pluginCalls(rpc.calls).filter((c) => /\.(set|delete)/u.test(c)),
  ).toEqual([]);

  await page
    .getByRole("list", { name: "Pages of FTP" })
    .getByRole("link", { name: "Shares" })
    .click();
  const shares = page.getByRole("list", { name: "Shares" });
  await expect(shares.getByRole("listitem")).toHaveCount(2);
  await page
    .getByRole("main")
    .getByRole("link", { name: copy.pluginPages.table.add, exact: true })
    .click();
  await expect(page).toHaveURL(/\/ui\/add-ons\/ftp\/shares-create$/u);
  await page.getByRole("combobox", { name: "Shared folder" }).click();
  await page.getByRole("option", { name: "a4share" }).click();
  await page.getByRole("textbox", { name: "Tags" }).fill("guests");
  await page.getByRole("button", { name: copy.pluginPages.form.add }).click();
  await expect(page).toHaveURL(/\/ui\/add-ons\/ftp\/shares$/u);
  await expect(shares.getByRole("listitem")).toHaveCount(3);
  const sent = rpc.requests.filter((r) => r.call === "FTP.setShare");
  expect(sent).toHaveLength(1);
  expect(sent[0]?.params).toMatchObject({ enable: true, comment: "guests" });
});

test("deletes a ban rule after a plain confirmation", async ({ page, rpc }) => {
  await signIn(page);
  await page.goto("/ui/add-ons/ftp/ban-rules");
  const rules = page.getByRole("list", { name: "Ban Rules" });
  await expect(rules.getByRole("listitem")).toHaveCount(2);
  await page
    .getByRole("button", {
      name: fill(copy.pluginPages.table.delete, { name: "MaxLoginAttempts" }),
    })
    .click();
  const dialog = page.getByRole("alertdialog");
  await expect(dialog.getByRole("heading")).toHaveText(
    isolated(
      fill(copy.pluginPages.confirm.deleteTitle, {
        page: "Ban Rules",
        name: "MaxLoginAttempts",
      }),
    ),
  );
  await expect(dialog.getByRole("textbox")).toHaveCount(0);
  expect(rpc.calls).not.toContain("FTP.deleteModBanRule");
  await dialog
    .getByRole("button", { name: copy.pluginPages.confirm.confirmDelete })
    .click();
  await expect(rules.getByRole("listitem")).toHaveCount(1);
  expect(rpc.calls.filter((c) => c === "FTP.deleteModBanRule")).toHaveLength(1);
});

test("deletes a USB backup job only after its name is typed", async ({
  page,
  rpc,
}) => {
  await signIn(page);
  await page.goto("/ui/add-ons/usbbackup/home");
  const jobs = page.getByRole("list", { name: "USB Backup" });
  await expect(jobs.getByRole("listitem")).toHaveCount(2);
  await page
    .getByRole("button", {
      name: fill(copy.pluginPages.table.delete, { name: "Photos" }),
    })
    .click();
  const dialog = page.getByRole("alertdialog");
  const confirm = dialog.getByRole("button", {
    name: copy.pluginPages.confirm.confirmDelete,
  });
  await expect(confirm).toHaveAttribute("aria-disabled", "true");
  await dialog.getByRole("textbox").fill("photos");
  await expect(confirm).toHaveAttribute("aria-disabled", "true");
  await dialog.getByRole("textbox").fill("Photos");
  await expect(confirm).not.toHaveAttribute("aria-disabled", "true");
  await confirm.click();
  await expect(jobs.getByRole("listitem")).toHaveCount(1);
  expect(rpc.calls.filter((c) => c === "UsbBackup.delete")).toHaveLength(1);
});
