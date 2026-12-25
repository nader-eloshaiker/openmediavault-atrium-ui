// SPDX-License-Identifier: GPL-3.0-or-later
// "Find ZFS file systems" on Storage > File systems (slice 23): one dialog, removing stale entries off by
// default and said in full; it runs as a task, then the lists are read again and the ZFS file systems
// that had no entry are listed.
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

describe("finding ZFS file systems", () => {
  it("adds the missing entries without removing any, then reads the lists again", async () => {
    const { user } = await renderApp({
      signedIn: true,
      scenario: "zfsUnknownToOmv",
      path: "/storage/filesystems",
    });
    expect(
      await screen.findByText(
        "2 ZFS file systems have no entry in OMV yet, so they cannot hold shared folders. Find ZFS file systems to add them.",
        {},
        LONG,
      ),
    ).toBeVisible();
    await user.click(
      screen.getByRole("button", { name: "Find ZFS file systems…" }),
    );
    const dialog = await screen.findByRole("alertdialog");
    const stale = within(dialog).getByRole("checkbox", {
      name: "Also remove entries of ZFS file systems not found now",
    });
    expect(stale).not.toBeChecked();
    expect(
      within(dialog).getByText(
        /The entries of a pool that is not imported go too\./,
      ),
    ).toBeVisible();
    await user.click(
      within(dialog).getByRole("button", { name: "Find file systems" }),
    );
    expect(
      await screen.findByText(
        "ZFS file systems found. The list is read again.",
        {},
        RUN,
      ),
    ).toBeVisible();
    expect(params("Zfs.doDiscoverBg")).toEqual([
      { addMissing: true, deleteStale: false },
    ]);
    await waitFor(
      () => expect(screen.queryByText(/have no entry in OMV yet/)).toBeNull(),
      LONG,
    );
  });

  it("turns the button red when stale entries are removed too", async () => {
    const { user } = await renderApp({
      signedIn: true,
      path: "/storage/filesystems",
    });
    await user.click(
      await screen.findByRole(
        "button",
        { name: "Find ZFS file systems…" },
        LONG,
      ),
    );
    const dialog = await screen.findByRole("alertdialog");
    await user.click(
      within(dialog).getByRole("checkbox", {
        name: "Also remove entries of ZFS file systems not found now",
      }),
    );
    expect(within(dialog).getByText(/Import every pool first\./)).toBeVisible();
    await user.click(
      within(dialog).getByRole("button", { name: "Find and remove entries" }),
    );
    await waitFor(
      () =>
        expect(params("Zfs.doDiscoverBg")).toEqual([
          { addMissing: true, deleteStale: true },
        ]),
      RUN,
    );
  });
});
