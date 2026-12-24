// SPDX-License-Identifier: GPL-3.0-or-later
// Plugin pages (decision D14, docs/design/plugin-contracts.md) in the production build under the
// snippet's headers, on the mock's plugin index and its FTP, USB backup, ClamAV, Podman and
// Kubernetes backend
// (src/mocks/pluginScenarios.ts): FTP opened from the Add-ons page, a share added through the
// plugin's own form, a ban rule deleted through the plain confirmation, a USB backup job deleted
// behind its typed name, an image pulled through Podman's form dialog, Kubernetes' describe and code
// pages reached from a list with the namespace in their address, and a ClamAV scan added with its
// schedule in words and the time now as its start. Only calls the index
// lists are sent. Every page loads without a page error, console error or CSP violation
// (support/fixtures.ts fails the test on any). No real system is involved.
import type { Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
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
  calls.filter((c) => /^(FTP|UsbBackup|ClamAV|Podman)\./u.test(c));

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

test("lowers the USB backup delete in Page setup, then deletes without typing; exports and resets", async ({
  page,
  rpc,
}) => {
  await signIn(page);
  await page.goto("/ui/add-ons/usbbackup/home");
  await page
    .getByRole("link", { name: copy.pluginPages.pageSetupLink })
    .click();
  await expect(page).toHaveURL(/\/ui\/add-ons\/usbbackup\/page-setup$/u);
  await expect(
    page.getByRole("heading", { level: 1, name: copy.pageSetup.title }),
  ).toBeVisible();

  // Lower the delete from "can erase data" to "removes access": it asks first.
  const changes = page.getByRole("list", { name: copy.pageSetup.calls.list });
  await changes.getByRole("button", { name: /^Delete/u }).click();
  let dialog = page.getByRole("dialog", { name: "Delete" });
  await dialog
    .getByRole("combobox", { name: copy.pageSetup.callDialog.kind })
    .click();
  await page.getByRole("option", { name: copy.pageSetup.kind.access }).click();
  await dialog
    .getByRole("button", { name: copy.pageSetup.callDialog.save })
    .click();
  dialog = page.getByRole("dialog", { name: copy.pageSetup.lower.title });
  await expect(dialog).toContainText(
    "Deleting an entry of USB Backup will no longer ask you to type its name.",
  );
  await dialog
    .getByRole("button", { name: copy.pageSetup.lower.confirm })
    .click();
  await expect(dialog).toBeHidden();
  await expect(
    changes.getByText(
      `${copy.pageSetup.kind.access} · ${copy.pageSetup.asks.confirm}`,
    ),
  ).toBeVisible();
  expect(
    rpc.calls.filter((c) => c === "AtriumUi.setPageSetupCorrections"),
  ).toHaveLength(1);

  // Export: a file the browser builds, from the setup in effect.
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: copy.pageSetup.file.export }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe(
    "openmediavault-usbbackup.page-setup.json",
  );
  const exported = JSON.parse(await readFile(await file.path(), "utf8")) as {
    calls: Record<string, { destructive?: { kind: string } }>;
  };
  expect(exported.calls["UsbBackup.delete"]?.destructive?.kind).toBe("access");

  // The delete now asks for a plain confirmation, without a typed name.
  await page.getByRole("link", { name: "USB Backup" }).first().click();
  const jobs = page.getByRole("list", { name: "USB Backup" });
  await expect(jobs.getByRole("listitem")).toHaveCount(2);
  await page
    .getByRole("button", {
      name: fill(copy.pluginPages.table.delete, { name: "Photos" }),
    })
    .click();
  const confirmDelete = page.getByRole("alertdialog");
  await expect(confirmDelete.getByRole("textbox")).toHaveCount(0);
  await confirmDelete
    .getByRole("button", { name: copy.pluginPages.confirm.confirmDelete })
    .click();
  await expect(jobs.getByRole("listitem")).toHaveCount(1);

  // Reset asks, then the plugin's own setup applies again.
  await page.goto("/ui/add-ons/usbbackup/page-setup");
  await page.getByRole("button", { name: copy.pageSetup.reset.button }).click();
  const reset = page.getByRole("alertdialog");
  await reset
    .getByRole("button", { name: copy.pageSetup.reset.confirm })
    .click();
  await expect(reset).toBeHidden();
  await expect(
    page
      .getByRole("list", { name: copy.pageSetup.calls.list })
      .getByText(
        `${copy.pageSetup.kind.data} · ${fill(copy.pageSetup.asks.typeField, { field: "shared folder" })}`,
      ),
  ).toHaveCount(2);
  expect(rpc.calls).toContain("AtriumUi.resetPageSetupCorrections");
});

test("pulls an image through Podman's form dialog, with a tag from its suggestions", async ({
  page,
  rpc,
}) => {
  await signIn(page);
  await page.goto("/ui/add-ons/podman/images");
  const images = page.getByRole("list", { name: "Images" });
  await expect(images.getByRole("listitem")).toHaveCount(4);
  const nginx = "docker.io/library/nginx:1.27";
  await images
    .getByRole("button", {
      name: fill(copy.pluginPages.table.action, {
        action: "Pull",
        name: nginx,
      }),
    })
    .click();
  const dialog = page.getByRole("dialog", { name: "Pull image" });
  await expect(dialog.getByRole("textbox", { name: "Repository" })).toHaveValue(
    "docker.io/library/nginx",
  );
  const tag = dialog.getByRole("combobox", { name: "Tag" });
  await expect(tag).toBeFocused();

  // An empty tag is refused in words, and nothing is sent.
  await dialog.getByRole("button", { name: "Pull", exact: true }).click();
  await expect(
    dialog.getByText(copy.pluginPages.form.problem.required),
  ).toBeVisible();
  expect(rpc.calls).not.toContain("Podman.imagePullBg");

  // The registry's tags are offered in the interface's own list.
  await tag.fill("1.27");
  await page.getByRole("option", { name: "1.27-alpine" }).click();
  await expect(tag).toHaveValue("1.27-alpine");

  // A pull adds an image: it starts without a confirmation.
  await dialog.getByRole("button", { name: "Pull", exact: true }).click();
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
  await expect(page.getByRole("dialog", { name: /Pull image/u })).toContainText(
    "Writing manifest to image destination",
    { timeout: 15000 },
  );
  const sent = rpc.requests.filter((r) => r.call === "Podman.imagePullBg");
  expect(sent).toHaveLength(1);
  expect(sent[0]?.params).toEqual({
    source: "docker.io/library/nginx:1.27-alpine",
  });
  await page.keyboard.press("Escape");
  await expect(images.getByRole("listitem")).toHaveCount(5, { timeout: 15000 });
  await expect(images).toContainText("docker.io/library/nginx:1.27-alpine");
});

test("opens a Kubernetes service's describe and code pages from its list, the namespace in the address", async ({
  page,
  rpc,
}) => {
  await signIn(page);
  await page.goto("/ui/add-ons/k8s/resources-service");
  const services = page.getByRole("list", { name: "Services" });
  await expect(services.getByRole("listitem")).toHaveCount(4);
  // The ports column is a loop over the service's ports.
  await expect(services).toContainText("80:30080/TCP,443:30443/TCP");
  await page
    .getByRole("button", {
      name: fill(copy.pluginPages.table.action, {
        action: "Describe",
        name: "kube-system/traefik",
      }),
    })
    .click();
  await expect(page).toHaveURL(
    /\/ui\/add-ons\/k8s\/resources-service-describe\/traefik\?namespace=kube-system$/u,
  );
  await expect(
    // kubectl describe's labels and values read as a report (slice 17).
    page.getByRole("group", {
      name: "Describe @ kube-system/traefik report",
      exact: true,
    }),
  ).toContainText("LoadBalancer");
  expect(
    rpc.requests.find((r) => r.call === "Kubectl.describe")?.params,
  ).toEqual({ type: "service", name: "traefik", namespace: "kube-system" });

  await page.goto("/ui/add-ons/k8s/resources-service");
  await page
    .getByRole("button", {
      name: fill(copy.pluginPages.table.action, {
        action: "View",
        name: "media/jellyfin",
      }),
    })
    .click();
  await expect(page).toHaveURL(
    /\/ui\/add-ons\/k8s\/resources-service-get\/jellyfin\?namespace=media$/u,
  );
  await expect(
    page.getByLabel("View @ media/jellyfin, YAML text"),
  ).toContainText("kind: Service");
  expect(rpc.calls.filter((c) => c === "Kubectl.delete")).toEqual([]);
});

test("adds a ClamAV scan, its schedule in words, starting at the time now", async ({
  page,
  rpc,
}) => {
  await signIn(page);
  await page.goto("/ui/add-ons/clamav/scans");
  const scans = page.getByRole("list", { name: "Scheduled Scans" });
  await expect(scans.getByRole("listitem")).toHaveCount(1);
  await page
    .getByRole("main")
    .getByRole("link", { name: copy.pluginPages.table.add, exact: true })
    .click();
  await expect(page).toHaveURL(/\/ui\/add-ons\/clamav\/scans-create$/u);
  const hour = String(new Date().getHours());
  await expect(page.getByRole("combobox", { name: "Hour" })).toContainText(
    new RegExp(`^(${hour}|${(Number(hour) + 1) % 24})$`, "u"),
  );
  const when = page.getByRole("textbox", { name: "Time of execution" });
  await expect(when).toHaveValue(/^\d+ \d+ \* \* \*$/u);
  await page.getByRole("combobox", { name: "Shared folder" }).click();
  await page.getByRole("option", { name: "a4share" }).click();
  await page.getByRole("button", { name: copy.pluginPages.form.add }).click();
  await expect(page).toHaveURL(/\/ui\/add-ons\/clamav\/scans$/u);
  await expect(scans.getByRole("listitem")).toHaveCount(2);
  const sent = rpc.requests.filter((r) => r.call === "ClamAV.setJob");
  expect(sent).toHaveLength(1);
  expect(sent[0]?.params).not.toHaveProperty("cronexprdesc");
});
