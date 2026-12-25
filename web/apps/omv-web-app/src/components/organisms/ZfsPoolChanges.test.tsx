// SPDX-License-Identifier: GPL-3.0-or-later
// Changing a pool's disks on its page, through the whole app on the remembering mock (slice 23): each
// change opens one dialog with its choices and its one confirmation, which says what changes; a data
// group is typed with the pool's name; each sends the request built from the plugin's names; and a
// change that cannot apply is unavailable with its reason.
import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderApp } from "../../test/renderApp.tsx";
import { seenCalls } from "../../test/server.ts";

const LONG = { timeout: 15000 };
const BY_ID = /^\/dev\/disk\/by-id\/[A-Za-z0-9._:+-]+$/;
const params = (call: string) =>
  seenCalls
    .filter((c) => c.call === call)
    .map((c) => c.params as Record<string, unknown>);

async function poolPage(pool = "tank") {
  const app = await renderApp({
    signedIn: true,
    path: `/storage/zfs/pools/${pool}`,
  });
  await screen.findByRole(
    "heading",
    { level: 2, name: "Change the pool's disks" },
    LONG,
  );
  return app;
}

async function open(name: string) {
  const button = await screen.findByRole("button", { name }, LONG);
  await waitFor(
    () => expect(button).not.toHaveAttribute("aria-disabled", "true"),
    LONG,
  );
  return button;
}

describe("adding a cache, log, spare or special disk", () => {
  it("names the role and the disk, then sends the disk by id", async () => {
    const { user } = await poolPage();
    await user.click(await open("Add a disk…"));
    const dialog = await screen.findByRole("alertdialog");
    expect(
      within(dialog).getByText(
        "/dev/sdb becomes a cache disk of tank. Nothing on the pool changes.",
      ),
    ).toBeVisible();
    await user.click(within(dialog).getByRole("radio", { name: "Log" }));
    expect(
      within(dialog).getByText(
        "/dev/sdb becomes a log disk of tank. Nothing on the pool changes.",
      ),
    ).toBeVisible();
    await user.click(within(dialog).getByRole("button", { name: "Add disk" }));
    await waitFor(
      () => expect(screen.queryByRole("alertdialog")).toBeNull(),
      LONG,
    );
    const [sent] = params("Zfs.addVdev");
    expect(sent).toMatchObject({
      pool: "tank",
      vdevtype: "log",
      devalias: "id",
    });
    expect(String(sent?.device)).toMatch(BY_ID);
  });

  it("warns that the pool depends on a special disk", async () => {
    const { user } = await poolPage();
    await user.click(await open("Add a disk…"));
    const dialog = await screen.findByRole("alertdialog");
    await user.click(within(dialog).getByRole("radio", { name: "Special" }));
    expect(
      within(dialog).getByText(/if it fails, the whole pool is lost/),
    ).toBeVisible();
  });
});

describe("adding a data group", () => {
  it("names the pool's layout, says it cannot be undone, and is typed", async () => {
    const { user } = await poolPage();
    await user.click(await open("Add a group…"));
    const dialog = await screen.findByRole("alertdialog");
    expect(
      within(dialog).getByText(
        "ZFS takes only a group like the pool's: a mirror of 2 disks.",
      ),
    ).toBeVisible();
    expect(
      within(dialog).getByText(
        /This cannot be undone\..*then depends on every group/,
      ),
    ).toBeVisible();
    const confirm = within(dialog).getByRole("button", { name: "Add group" });
    expect(confirm).toHaveAttribute("aria-disabled", "true");
    await user.type(within(dialog).getByRole("textbox"), "tank");
    await user.click(confirm);
    await waitFor(
      () => expect(screen.queryByRole("alertdialog")).toBeNull(),
      LONG,
    );
    const [sent] = params("Zfs.expandPool");
    expect(sent).toMatchObject({
      name: "tank",
      vdevtype: "mirror",
      force: false,
      devalias: "id",
    });
    expect(sent?.devices).toHaveLength(2);
  });

  it("cannot be confirmed with a group unlike the pool's", async () => {
    const { user } = await poolPage();
    await user.click(await open("Add a group…"));
    const dialog = await screen.findByRole("alertdialog");
    await user.click(within(dialog).getByRole("checkbox", { checked: false }));
    expect(
      within(dialog).getByText(
        "Choose exactly 2 disks, as in each group of the pool.",
      ),
    ).toBeVisible();
    const boxes = within(dialog).getAllByRole("checkbox", { checked: true });
    await user.click(boxes[0] as HTMLElement);
    await user.click(boxes[1] as HTMLElement);
    expect(within(dialog).getByText("Choose at least 2 disks.")).toBeVisible();
    await user.type(within(dialog).getByRole("textbox"), "tank");
    expect(
      within(dialog).getByRole("button", { name: "Add group" }),
    ).toHaveAttribute("aria-disabled", "true");
  });
});

describe("attaching and detaching a mirror disk", () => {
  it("attaches a new disk to the pool's disk by their ids", async () => {
    const { user } = await poolPage();
    await user.click(await open("Attach a disk…"));
    const dialog = await screen.findByRole("alertdialog");
    expect(
      within(dialog).getByText(
        /^\/dev\/sdb becomes a mirror of \/dev\/sde\. Its data is then kept 3 times\.$/,
      ),
    ).toBeVisible();
    await user.click(
      within(dialog).getByRole("button", { name: "Attach disk" }),
    );
    await waitFor(
      () => expect(screen.queryByRole("alertdialog")).toBeNull(),
      LONG,
    );
    const [sent] = params("Zfs.deviceAttach");
    expect(sent?.pool).toBe("tank");
    expect(String(sent?.olddevice)).toMatch(BY_ID);
    expect(String(sent?.newdevice)).toMatch(BY_ID);
  });

  it("says a two-disk mirror leaves one copy, then detaches by the pool's path", async () => {
    const { user } = await poolPage();
    await user.click(await open("Detach a disk…"));
    const dialog = await screen.findByRole("alertdialog");
    expect(
      within(dialog).getByText(
        /^\/dev\/sde leaves its mirror\. The data is then on one disk only/,
      ),
    ).toBeVisible();
    await user.click(
      within(dialog).getByRole("button", { name: "Detach disk" }),
    );
    await waitFor(
      () => expect(screen.queryByRole("alertdialog")).toBeNull(),
      LONG,
    );
    const [sent] = params("Zfs.deviceDetach");
    expect(sent?.pool).toBe("tank");
    expect(String(sent?.device)).toMatch(BY_ID);
  });

  it("refuses detaching on a pool of one disk, with the reason", async () => {
    await poolPage("backup");
    const button = await screen.findByRole(
      "button",
      { name: "Detach a disk…" },
      LONG,
    );
    expect(button).toHaveAttribute("aria-disabled", "true");
    expect(
      screen.getByText("No mirror of this pool has a disk to spare."),
    ).toBeVisible();
  });
});
