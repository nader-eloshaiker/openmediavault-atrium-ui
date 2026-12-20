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
  await page.getByLabel(copy.signIn.password, { exact: true }).fill(PASSWORD);
  await page.getByLabel(copy.signIn.password, { exact: true }).press("Enter");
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

test("Web interface: a new port that moves this page, reviewed with move typed, saved to the band", async ({
  page,
  rpc,
}) => {
  rpc.loginWith("authenticated");
  await page.goto("/ui/system/workbench");
  await page.getByLabel(copy.signIn.username).fill("example-admin");
  await page.getByLabel(copy.signIn.password, { exact: true }).fill(PASSWORD);
  await page.getByLabel(copy.signIn.password, { exact: true }).press("Enter");
  await expect(page).toHaveURL(/\/ui\/system\/workbench$/, LONG);
  await expect(
    page.getByRole("heading", { level: 1, name: copy.system.web.title }),
  ).toBeVisible(LONG);
  expect(rpc.calls).not.toContain("WebGui.setSettings");

  const port = page.getByRole("textbox", { name: copy.system.web.port });
  await port.fill("8080");
  const bar = page.getByRole("region", { name: copy.services.save.region });
  // Opened at a loopback address, the page reads as the NAS's own port 80 through a tunnel
  // (webModel), and the new address keeps the host name it was opened at.
  const moved = `http://${new URL(page.url()).hostname}:8080/ui/`;
  await expect(bar).toContainText(moved);
  await bar.getByRole("button", { name: copy.netChange.review }).press("Enter");

  const dialog = page.getByRole("alertdialog");
  await expect(dialog).toContainText(copy.system.web.review.title, LONG);
  await expect(
    dialog.getByRole("link", { name: /:8080\/ui\// }),
  ).toHaveAttribute("href", moved);
  await dialog
    .getByRole("textbox", { name: copy.system.web.review.type })
    .fill("move");
  await dialog
    .getByRole("button", { name: copy.system.web.review.confirm })
    .press("Enter");
  await expect(page.getByText(copy.services.save.saved).first()).toBeVisible(
    LONG,
  );
  expect(rpc.calls).toContain("WebGui.setSettings");
});

test("Power: the power button changed and a job added, saved together to the band", async ({
  page,
  rpc,
}) => {
  rpc.loginWith("authenticated");
  await page.goto("/ui/system/powermgmt");
  await page.getByLabel(copy.signIn.username).fill("example-admin");
  await page.getByLabel(copy.signIn.password, { exact: true }).fill(PASSWORD);
  await page.getByLabel(copy.signIn.password, { exact: true }).press("Enter");
  await expect(page).toHaveURL(/\/ui\/system\/powermgmt$/, LONG);
  await expect(
    page.getByRole("heading", { level: 1, name: copy.system.power.title }),
  ).toBeVisible(LONG);
  const power = copy.system.power;
  await expect(
    page.getByRole("list", { name: power.jobs.heading }),
  ).toBeVisible(LONG);
  expect(rpc.calls).not.toContain("PowerMgmt.set");
  expect(rpc.calls).not.toContain("System.reboot");

  const button = page.getByRole("combobox", { name: power.powerButton });
  await button.focus();
  await button.press("Enter");
  await page
    .getByRole("option", { name: power.powerButtonOption.standby })
    .press("Enter");
  await expect(button).toHaveText(power.powerButtonOption.standby);

  await page.getByRole("button", { name: power.jobs.add }).press("Enter");
  const dialog = page.getByRole("dialog", { name: power.dialog.addTitle });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: power.dialog.add }).press("Enter");
  await expect(dialog).toBeHidden();
  await expect(page.getByText(power.jobs.new)).toBeVisible();

  const bar = page.getByRole("region", { name: copy.services.save.region });
  await bar.getByRole("button", { name: "Save 2 changes" }).press("Enter");
  await expect(page.getByText(copy.services.save.saved).first()).toBeVisible(
    LONG,
  );
  expect(rpc.calls).toContain("PowerMgmt.set");
  expect(rpc.calls).toContain("PowerMgmt.setScheduledJob");
  expect(rpc.calls).not.toContain("System.reboot");
});

test("Notifications: mail turned on with sign-in and an event, the password typed in the bar, saved to the band", async ({
  page,
  rpc,
}) => {
  rpc.loginWith("authenticated");
  await page.goto("/ui/system/notification");
  await page.getByLabel(copy.signIn.username).fill("example-admin");
  await page.getByLabel(copy.signIn.password, { exact: true }).fill(PASSWORD);
  await page.getByLabel(copy.signIn.password, { exact: true }).press("Enter");
  await expect(page).toHaveURL(/\/ui\/system\/notification$/, LONG);
  const words = copy.system.notifications;
  await expect(
    page.getByRole("heading", { level: 1, name: words.title }),
  ).toBeVisible(LONG);
  await expect(
    page.getByRole("group", { name: words.events.legend }),
  ).toBeVisible(LONG);
  expect(rpc.calls).not.toContain("EmailNotification.set");
  expect(rpc.calls).not.toContain("Notification.setList");

  await page.getByRole("switch", { name: words.enable }).press("Space");
  await page
    .getByRole("textbox", { name: words.server })
    .fill("smtp.example.org");
  await page
    .getByRole("textbox", { name: words.sender })
    .fill("nas@example.org");
  await page
    .getByRole("textbox", { name: words.to, exact: true })
    .fill("admin@example.org");
  await page.getByRole("switch", { name: words.auth }).press("Space");
  await page
    .getByRole("textbox", { name: words.username })
    .fill("example-smtp-user");
  await page.getByRole("checkbox", { name: "S.M.A.R.T." }).press("Space");

  const bar = page.getByRole("region", { name: copy.services.save.region });
  await bar
    .getByLabel(words.save.passwordFirst, { exact: true })
    .fill("not-a-real-mail-password");
  await bar.getByRole("button", { name: /^Save \d+ changes$/ }).press("Enter");
  await expect(page.getByText(copy.services.save.saved).first()).toBeVisible(
    LONG,
  );
  expect(rpc.calls).toContain("EmailNotification.set");
  expect(rpc.calls).toContain("Notification.setList");
  expect(rpc.calls).not.toContain("EmailNotification.sendTestEmail");
});

test("Certificates: a self-signed certificate created from the keyboard", async ({
  page,
  rpc,
}) => {
  rpc.loginWith("authenticated");
  await page.goto("/ui/system/certificate");
  await page.getByLabel(copy.signIn.username).fill("example-admin");
  await page.getByLabel(copy.signIn.password, { exact: true }).fill(PASSWORD);
  await page.getByLabel(copy.signIn.password, { exact: true }).press("Enter");
  await expect(page).toHaveURL(/\/ui\/system\/certificate$/, LONG);
  const certificates = copy.system.certificates;
  await expect(
    page.getByRole("heading", { level: 1, name: certificates.title }),
  ).toBeVisible(LONG);
  await expect(
    page.getByRole("list", { name: certificates.tab.ssl }),
  ).toBeVisible(LONG);
  expect(rpc.calls).not.toContain("CertificateMgmt.create");
  expect(rpc.calls).not.toContain("CertificateMgmt.delete");

  await page
    .getByRole("button", { name: certificates.ssl.create })
    .press("Enter");
  const dialog = page.getByRole("dialog", {
    name: certificates.create.title,
  });
  await expect(dialog).toBeVisible();
  const cn = dialog.getByRole("textbox", { name: certificates.create.cn });
  await cn.fill("nas.example.org");
  await dialog
    .getByRole("button", { name: certificates.create.submit })
    .press("Enter");
  await expect(dialog).toBeHidden(LONG);
  await expect(page.getByText(certificates.create.done).first()).toBeVisible(
    LONG,
  );
  expect(rpc.calls).toContain("CertificateMgmt.create");
  expect(rpc.calls).not.toContain("CertificateMgmt.delete");
});

test("Updates: the install asked about first, and the package sources saved at once", async ({
  page,
  rpc,
}) => {
  rpc.loginWith("authenticated");
  await page.goto("/ui/system/updatemgmt");
  await page.getByLabel(copy.signIn.username).fill("example-admin");
  await page.getByLabel(copy.signIn.password, { exact: true }).fill(PASSWORD);
  await page.getByLabel(copy.signIn.password, { exact: true }).press("Enter");
  await expect(page).toHaveURL(/\/ui\/system\/updatemgmt$/, LONG);
  const updates = copy.system.updates;
  await expect(
    page.getByRole("heading", { level: 1, name: updates.title }),
  ).toBeVisible(LONG);
  await expect(page.getByText("2 updates ready")).toBeVisible(LONG);
  for (const write of [
    "Apt.update",
    "Apt.upgrade",
    "Apt.setSoftwareSettings",
  ]) {
    expect(rpc.calls).not.toContain(write);
  }

  // The install asks first and says what happens; Cancel installs nothing.
  await page.getByRole("button", { name: "Install 2 updates…" }).press("Enter");
  const dialog = page.getByRole("alertdialog", { name: "Install 2 updates?" });
  await expect(dialog).toContainText(updates.confirm.text);
  await dialog
    .getByRole("button", { name: updates.confirm.cancel })
    .press("Enter");
  await expect(dialog).toBeHidden();
  expect(rpc.calls).not.toContain("Apt.upgrade");

  // The package sources apply at once: the bar says so before the save, and a check follows it.
  await page
    .getByRole("switch", { name: updates.settings.partner })
    .press("Space");
  const bar = page.getByRole("region", { name: copy.services.save.region });
  await expect(bar).toContainText(updates.save.atOnce);
  await bar.getByRole("button", { name: "Save the change" }).press("Enter");
  await expect(page.getByText(updates.save.savedAtOnce).first()).toBeVisible(
    LONG,
  );
  expect(rpc.calls).toContain("Apt.setSoftwareSettings");
  await expect.poll(() => rpc.calls.includes("Apt.update"), LONG).toBe(true);
  expect(rpc.calls).not.toContain("Apt.upgrade");
});

test("Scheduled tasks: a task opened from the list, run as root with its name typed, and its command saved", async ({
  page,
  rpc,
}) => {
  rpc.loginWith("authenticated");
  await page.goto("/ui/system/cron");
  await page.getByLabel(copy.signIn.username).fill("example-admin");
  await page.getByLabel(copy.signIn.password, { exact: true }).fill(PASSWORD);
  await page.getByLabel(copy.signIn.password, { exact: true }).press("Enter");
  await expect(page).toHaveURL(/\/ui\/system\/cron$/, LONG);
  const cron = copy.system.cron;
  await expect(
    page.getByRole("heading", { level: 1, name: cron.title }),
  ).toBeVisible(LONG);
  const rows = page.getByRole("list", { name: cron.list });
  await expect(rows.getByRole("listitem")).toHaveCount(4, LONG);
  await expect(rows).toContainText("Every 15 minutes");
  for (const write of ["Cron.set", "Cron.delete", "Cron.execute"]) {
    expect(rpc.calls).not.toContain(write);
  }

  // The whole row opens the task.
  await rows.getByRole("link", { name: /, backup-photos\.sh$/ }).press("Enter");
  await expect(page).toHaveURL(/\/ui\/system\/cron\/[0-9a-f-]{36}$/, LONG);
  await expect(
    page.getByRole("heading", { level: 1, name: "backup-photos.sh" }),
  ).toBeVisible(LONG);

  // Run now asks first; the task's name must be typed (UI-8).
  await page.getByRole("button", { name: cron.run.button }).press("Enter");
  const dialog = page.getByRole("alertdialog", {
    name: "Run backup-photos.sh now?",
  });
  await expect(dialog).toContainText("/srv/scripts/backup-photos.sh --quiet");
  const confirm = dialog.getByRole("button", {
    name: cron.run.confirm,
    exact: true,
  });
  await expect(confirm).toBeDisabled();
  expect(rpc.calls).not.toContain("Cron.execute");
  await dialog.getByRole("textbox").fill("backup-photos.sh");
  await confirm.press("Enter");
  await expect(dialog).toBeHidden(LONG);
  await expect(page.getByText("Backup finished in 41 seconds.")).toBeVisible(
    LONG,
  );
  await expect(page.getByText(cron.run.done)).toBeVisible(LONG);
  expect(rpc.calls).toContain("Cron.execute");

  // An edit is read just before the write, then saved to the band.
  const reads = rpc.calls.filter((c) => c === "Cron.get").length;
  await page
    .getByRole("textbox", { name: cron.form.command })
    .fill("/srv/scripts/backup-photos.sh");
  const bar = page.getByRole("region", { name: copy.services.save.region });
  await expect(bar).toContainText(cron.save.rootCommandCut);
  await bar.getByRole("button", { name: "Save the change" }).press("Enter");
  await expect(page.getByText(copy.services.save.saved).first()).toBeVisible(
    LONG,
  );
  expect(rpc.calls).toContain("Cron.set");
  expect(rpc.calls.filter((c) => c === "Cron.get").length).toBeGreaterThan(
    reads,
  );
  expect(rpc.calls).not.toContain("Cron.delete");
});
