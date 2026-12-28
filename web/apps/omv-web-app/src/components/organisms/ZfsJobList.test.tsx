// SPDX-License-Identifier: GPL-3.0-or-later
// A pool's and a file system's own scheduled jobs (slice 31) through the whole app on the mock: the
// ZFS plugin's scrub, snapshot and replication jobs that act on the object, read with the plugin
// page's own read, each row as on the plugin's page, the empty words, the link to add one, and the
// link of before when the plugin's pages do not open here.
import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  newPluginMockState,
  type PluginMockState,
} from "../../mocks/pluginScenarios.ts";
import type { ScenarioName } from "../../mocks/scenarios.ts";
import { answerPlugins } from "../../test/plugins.ts";
import { renderApp } from "../../test/renderApp.tsx";
import { seenCalls } from "../../test/server.ts";

const LONG = { timeout: 15000 };

async function open(
  scenario: ScenarioName,
  path: string,
  state: PluginMockState | null = newPluginMockState(),
) {
  const app = await renderApp({ signedIn: true, scenario, path });
  if (state !== null) {
    answerPlugins({ state, session: app.mock });
  }
  return app;
}

const params = (call: string) =>
  seenCalls.filter((c) => c.call === call).map((c) => c.params);

const sectionOf = async (name: string) =>
  (await screen.findByRole("heading", { name }, LONG)).closest(
    "section",
  ) as HTMLElement;

describe("a pool's scrub jobs", () => {
  it("lists the jobs of this pool and of all pools, each opening its edit page, then Add", async () => {
    const state = newPluginMockState();
    state.zfs.scrubJobs.push(
      {
        uuid: "00000000-0000-4000-8000-0000000005c2",
        enable: false,
        pool: "*",
        execution: "weekly",
        comment: "Weekly check of every pool",
      },
      {
        uuid: "00000000-0000-4000-8000-0000000005c3",
        enable: true,
        pool: "backup",
        execution: "monthly",
        comment: "Monthly check of backup",
      },
    );
    await open("zfsMirror", "/storage/zfs/pools/tank", state);
    const list = await screen.findByRole(
      "list",
      { name: "Scrub jobs of tank" },
      LONG,
    );
    expect(
      within(list).getByRole("link", { name: "Monthly check of tank" }),
    ).toHaveAttribute(
      "href",
      "/ui/add-ons/zfs/scrubjobs-edit/00000000-0000-4000-8000-0000000005c1",
    );
    expect(
      within(list).getByRole("link", { name: "Weekly check of every pool" }),
    ).toBeVisible();
    expect(within(list).queryByText("Monthly check of backup")).toBeNull();
    // The rows act as on the plugin's page: their own run and delete.
    expect(
      within(list).getByRole("button", {
        name: "Delete Monthly check of tank",
      }),
    ).toBeVisible();
    // The section's own heading and Add; not the table's count, Add or the old link.
    const section = await sectionOf("Scrub jobs");
    expect(
      within(section).getByRole("link", { name: "Add a scrub job" }),
    ).toHaveAttribute("href", "/ui/add-ons/zfs/scrubjobs-create");
    expect(within(section).queryByText(/entries$/u)).toBeNull();
    expect(within(section).queryByRole("link", { name: "Add" })).toBeNull();
    expect(
      screen.queryByRole("link", { name: /^Schedule scrubs/u }),
    ).toBeNull();
    // The plugin page's own read: one cache entry for both.
    expect(params("zfs.getScrubJobList").at(-1)).toEqual({
      start: 0,
      limit: -1,
    });
  });

  it("says so when no scrub job covers the pool, and offers Add", async () => {
    const state = newPluginMockState();
    state.zfs.scrubJobs = [];
    await open("zfsMirror", "/storage/zfs/pools/tank", state);
    expect(
      await screen.findByText("No scheduled scrub covers tank.", {}, LONG),
    ).toBeVisible();
    expect(
      screen.getByRole("link", { name: "Add a scrub job" }),
    ).toHaveAttribute("href", "/ui/add-ons/zfs/scrubjobs-create");
  });

  it("keeps the link to the classic scrub jobs when the plugin's pages do not open here", async () => {
    await open("zfsMirror", "/storage/zfs/pools/tank", null);
    expect(
      await screen.findByRole("link", { name: /^Schedule scrubs/u }, LONG),
    ).toHaveAttribute("href", "/#/storage/zfs/scrubjobs");
    expect(screen.queryByRole("heading", { name: "Scrub jobs" })).toBeNull();
  });
});

describe("a file system's snapshot and replication jobs", () => {
  it("lists tank/media's own snapshot job and the replication that copies it", async () => {
    await open("zfsMirror", "/storage/zfs/fs/tank/media");
    const snaps = await screen.findByRole(
      "list",
      { name: "Snapshot jobs of tank/media" },
      LONG,
    );
    const rows = within(snaps).getAllByRole("listitem");
    expect(rows).toHaveLength(1);
    expect(rows[0]).toHaveTextContent("Daily snapshots of tank/media");
    expect(rows[0]).toHaveTextContent("14");
    expect(
      within(await sectionOf("Snapshot jobs")).getByRole("link", {
        name: "Add a snapshot job",
      }),
    ).toHaveAttribute("href", "/ui/add-ons/zfs/snapshotjobs-create");

    const copies = await screen.findByRole(
      "list",
      { name: "Replication jobs of tank/media" },
      LONG,
    );
    expect(within(copies).getAllByRole("listitem")).toHaveLength(1);
    expect(
      within(copies).getByRole("link", {
        name: "tank/media to the backup pool",
      }),
    ).toHaveAttribute(
      "href",
      "/ui/add-ons/zfs/replicationjobs-edit/00000000-0000-4000-8000-0000000005b1",
    );
    // A pull job's dataset is on the other NAS: not this tank/media.
    expect(within(copies).queryByText("Photos from nas2")).toBeNull();
    expect(
      within(await sectionOf("Replication jobs")).getByRole("link", {
        name: "Add a replication job",
      }),
    ).toHaveAttribute("href", "/ui/add-ons/zfs/replicationjobs-create");
    expect(
      screen.queryByRole("link", { name: /^Schedule snapshots/u }),
    ).toBeNull();
  });

  it("lists a recursive job of the pool's root and a pull job into the file system", async () => {
    await open("admin", "/storage/zfs/fs/backup/archive");
    const snaps = await screen.findByRole(
      "list",
      { name: "Snapshot jobs of backup/archive" },
      LONG,
    );
    expect(snaps).toHaveTextContent("Weekly snapshots of backup and all in it");
    expect(snaps).not.toHaveTextContent("Daily snapshots of tank/media");
    const copies = await screen.findByRole(
      "list",
      { name: "Replication jobs of backup/archive" },
      LONG,
    );
    expect(copies).toHaveTextContent("Photos from nas2");
    // The plugin's own Dataset column: the other host and its dataset.
    expect(copies).toHaveTextContent("nas2.example.org:tank/photos");
    expect(copies).not.toHaveTextContent("tank/media to the backup pool");
  });

  it("says so when no job covers the file system", async () => {
    const state = newPluginMockState();
    state.zfs.snapshotJobs = [];
    state.zfs.replicationJobs = [];
    await open("zfsMirror", "/storage/zfs/fs/tank/media", state);
    expect(
      await screen.findByText("No snapshot job covers tank/media.", {}, LONG),
    ).toBeVisible();
    expect(
      await screen.findByText(
        "No replication job copies tank/media.",
        {},
        LONG,
      ),
    ).toBeVisible();
    expect(
      screen.getByRole("link", { name: "Add a replication job" }),
    ).toHaveAttribute("href", "/ui/add-ons/zfs/replicationjobs-create");
  });

  it("deletes a job from the file system's page after asking, as the plugin's page does", async () => {
    const state = newPluginMockState();
    const app = await open("zfsMirror", "/storage/zfs/fs/tank/media", state);
    const list = await screen.findByRole(
      "list",
      { name: "Snapshot jobs of tank/media" },
      LONG,
    );
    await app.user.click(
      within(list).getByRole("button", {
        // A snapshot job goes by its dataset, the plugin's first text column.
        name: "Delete tank/media",
      }),
    );
    const dialog = await screen.findByRole("alertdialog");
    expect(dialog).toHaveTextContent("Only its settings are removed.");
    await app.user.click(
      within(dialog).getByRole("button", { name: "Delete" }),
    );
    await waitFor(() => expect(state.zfs.snapshotJobs).toHaveLength(1));
    expect(
      await screen.findByText("No snapshot job covers tank/media.", {}, LONG),
    ).toBeVisible();
  });

  it("keeps the link to the classic snapshot jobs, and no replication part, without the plugin's pages here", async () => {
    await open("zfsMirror", "/storage/zfs/fs/tank/media", null);
    expect(
      await screen.findByRole("link", { name: /^Schedule snapshots/u }, LONG),
    ).toHaveAttribute("href", "/#/storage/zfs/snapshotjobs");
    expect(screen.queryByRole("heading", { name: "Snapshot jobs" })).toBeNull();
    expect(
      screen.queryByRole("heading", { name: "Replication jobs" }),
    ).toBeNull();
  });
});
