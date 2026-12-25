// SPDX-License-Identifier: GPL-3.0-or-later
// ZFS volumes through the whole app on the remembering mock (slice 23): a pool lists its volumes and
// each opens its own page; a volume is created with its size in binary units and thin by default, and
// a name that is taken is refused before the call; its size only grows; deleting it is refused while it
// has snapshots, and otherwise typed, sending only the type and the name Zfs.listPools gave.
import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderApp } from "../../test/renderApp.tsx";
import { seenCalls } from "../../test/server.ts";

const LONG = { timeout: 15000 };
const RUN = { timeout: 30000 };
const params = (call: string) =>
  seenCalls
    .filter((c) => c.call === call)
    .map((c) => c.params as Record<string, unknown>);

describe("a pool's volumes", () => {
  it("lists the volume with its share of its size, and opens its page", async () => {
    const { user } = await renderApp({
      signedIn: true,
      path: "/storage/zfs/pools/tank",
    });
    const table = await screen.findByRole("table", { name: /tank/ }, LONG);
    const link = await within(table).findByRole(
      "link",
      { name: "Open volume tank/vm-disk" },
      LONG,
    );
    const row = link.closest("tr");
    expect(row).not.toBeNull();
    expect(within(row as HTMLElement).getByText("Thin volume")).toBeVisible();
    expect(
      within(row as HTMLElement).getByText("640.0 MiB of 20.0 GiB"),
    ).toBeVisible();
    await user.click(link);
    expect(
      await screen.findByRole(
        "heading",
        { level: 1, name: "Volume tank/vm-disk" },
        LONG,
      ),
    ).toBeVisible();
    expect(
      screen.getByText(
        "640.0 MiB written of 20.0 GiB. Space on the pool is taken only as data is written.",
      ),
    ).toBeVisible();
    expect(screen.getByText("Space on the pool")).toBeVisible();
    expect(screen.getByText("Thin")).toBeVisible();
    expect(screen.getByText("/dev/zvol/tank/vm-disk")).toBeVisible();
  });

  it("leads a volume's file-system address to its own page", async () => {
    await renderApp({
      signedIn: true,
      scenario: "zfsVolume",
      path: "/storage/zfs/fs/tank/vm1",
    });
    expect(
      await screen.findByRole(
        "heading",
        { level: 1, name: "Volume tank/vm1" },
        LONG,
      ),
    ).toBeVisible();
    expect(window.location.pathname).toBe("/ui/storage/zfs/volumes/tank/vm1");
  });
});

describe("creating a volume", () => {
  it("sends the size in its unit, thin by default, then opens the new volume", async () => {
    const { user } = await renderApp({
      signedIn: true,
      path: "/storage/zfs/pools/tank/add-volume",
    });
    await user.type(
      await screen.findByRole("textbox", { name: "Name" }, LONG),
      "vm2",
    );
    await user.type(screen.getByRole("textbox", { name: "Size" }), "10");
    expect(
      screen.getAllByText("Takes space on tank only as data is written.")
        .length,
    ).toBeGreaterThan(0);
    await user.click(
      screen.getAllByRole("button", {
        name: "Create volume",
      })[0] as HTMLElement,
    );
    expect(
      await screen.findByRole(
        "heading",
        { level: 1, name: "Volume tank/vm2" },
        RUN,
      ),
    ).toBeVisible();
    expect(params("Zfs.addObject")).toEqual([
      { type: "volume", path: "tank", name: "vm2", size: "10G", thinvol: true },
    ]);
  });

  it("refuses a name the pool has, before any call", async () => {
    const { user } = await renderApp({
      signedIn: true,
      path: "/storage/zfs/pools/tank/add-volume",
    });
    await user.type(
      await screen.findByRole("textbox", { name: "Name" }, LONG),
      "vm-disk",
    );
    await user.type(screen.getByRole("textbox", { name: "Size" }), "10");
    await user.click(
      screen.getAllByRole("button", {
        name: "Create volume",
      })[0] as HTMLElement,
    );
    expect(
      (
        await screen.findAllByText(
          "tank already has a file system or volume named vm-disk. Choose another name.",
          {},
          LONG,
        )
      ).length,
    ).toBeGreaterThan(0);
    expect(params("Zfs.addObject")).toEqual([]);
  });
});

describe("a volume's size", () => {
  it("only grows, and sends the new size marked modified", async () => {
    const { user } = await renderApp({
      signedIn: true,
      path: "/storage/zfs/volumes/tank/vm-disk",
    });
    const size = await screen.findByRole("textbox", { name: "Size" }, LONG);
    expect(size).toHaveValue("20");
    await user.clear(size);
    await user.type(size, "10");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(
      await screen.findByText(
        "Type a size larger than 20.0 GiB. A volume only grows here.",
        {},
        LONG,
      ),
    ).toBeVisible();
    expect(params("Zfs.setProperties")).toEqual([]);
    await user.clear(size);
    await user.type(size, "30");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Saved.", {}, LONG)).toBeVisible();
    expect(params("Zfs.setProperties")).toEqual([
      {
        type: "Volume",
        name: "tank/vm-disk",
        properties: [{ property: "volsize", value: "30G", modified: true }],
      },
    ]);
    await waitFor(() => expect(size).toHaveValue("30"), LONG);
  });
});

describe("deleting a volume", () => {
  it("is refused while it has snapshots, and says so before the reader tries", async () => {
    await renderApp({
      signedIn: true,
      scenario: "zfsVolume",
      path: "/storage/zfs/volumes/tank/vm1",
    });
    const button = await screen.findByRole(
      "button",
      { name: "Delete volume…" },
      LONG,
    );
    await waitFor(
      () => expect(button).toHaveAttribute("aria-disabled", "true"),
      LONG,
    );
    expect(
      screen.getByText(
        "It has 1 snapshot, and ZFS deletes a volume only when it has none.",
      ),
    ).toBeVisible();
    expect(params("Zfs.deleteObjectBg")).toEqual([]);
  });

  it("is typed, and sends the type and the name", async () => {
    const { user } = await renderApp({
      signedIn: true,
      path: "/storage/zfs/volumes/tank/vm-disk",
    });
    const button = await screen.findByRole(
      "button",
      { name: "Delete volume…" },
      LONG,
    );
    await waitFor(
      () => expect(button).not.toHaveAttribute("aria-disabled", "true"),
      LONG,
    );
    await user.click(button);
    const dialog = await screen.findByRole("alertdialog");
    expect(
      await within(dialog).findByText(/This cannot be undone\./, {}, LONG),
    ).toBeVisible();
    const confirm = await within(dialog).findByRole(
      "button",
      { name: "Delete volume" },
      LONG,
    );
    expect(confirm).toHaveAttribute("aria-disabled", "true");
    await user.type(within(dialog).getByRole("textbox"), "tank/vm-disk");
    await user.click(confirm);
    expect(
      await screen.findByText("Volume tank/vm-disk is deleted.", {}, RUN),
    ).toBeVisible();
    expect(params("Zfs.deleteObjectBg")).toEqual([
      { type: "Volume", name: "tank/vm-disk" },
    ]);
  });
});
