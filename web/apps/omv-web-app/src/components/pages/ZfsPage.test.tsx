// SPDX-License-Identifier: GPL-3.0-or-later
// Storage > ZFS and a pool's page through the whole app on MSW (phase 5 ZFS design 0.11, 1, 2): the
// menu item only when the plugin answers, the not-installed state, the list with its states worst
// first, a pool's page with its disks' roles and file systems, the poll only while a check or rebuild
// runs (P13), and what is refused, each in words.
import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { ScenarioName } from "../../mocks/scenarios.ts";
import { answerPlugins } from "../../test/plugins.ts";
import { renderApp } from "../../test/renderApp.tsx";
import { callNames, seenCalls } from "../../test/server.ts";
import { pinZfsClock } from "../../test/zfsClock.ts";

const LONG = { timeout: 15000 };

// zfsDegraded keeps the captures' time (test/zfsClock.ts).
pinZfsClock();

async function open(scenario: ScenarioName, path = "/storage/zfs") {
  const app = await renderApp({ signedIn: true, scenario, path });
  return app;
}
const calls = (call: string) => seenCalls.filter((c) => c.call === call);

describe("the ZFS menu item and the not-installed state (0.11)", () => {
  it("is not in the menu when the plugin answers 404, and the page says what to install", async () => {
    // The default story has the plugin (journal, 2026-12-23); zfsNoPlugin is the NAS without it.
    await open("zfsNoPlugin");
    expect(
      await screen.findByText(
        "ZFS needs the openmediavault-zfs plugin.",
        {},
        LONG,
      ),
    ).toBeVisible();
    const nav = screen.getByRole("navigation", { name: "Main navigation" });
    expect(within(nav).queryByRole("link", { name: "ZFS" })).toBeNull();
    // Nothing but the probe and the list read asked ZFS.
    expect(
      callNames().filter(
        (c) =>
          c.startsWith("Zfs.") &&
          c !== "Zfs.listCompressionTypes" &&
          c !== "Zfs.listPools",
      ),
    ).toEqual([]);
  });

  it("is in the menu, after RAID, once the plugin answers", async () => {
    await open("zfsMirror");
    const nav = await screen.findByRole("navigation", {
      name: "Main navigation",
    });
    expect(
      await within(nav).findByRole("link", { name: "ZFS" }, LONG),
    ).toHaveAttribute("href", "/ui/storage/zfs");
  });
});

describe("the pools list (1)", () => {
  it("shows a healthy mirror with its layout, space and last check, and does not poll", async () => {
    await open("zfsMirror");
    const table = await screen.findByRole("table", { name: "ZFS pools" }, LONG);
    const row = await within(table).findByRole("row", { name: /tank/ }, LONG);
    expect(
      within(row).getByRole("link", { name: "Open pool tank" }),
    ).toHaveAttribute("href", "/ui/storage/zfs/pools/tank");
    expect(
      await within(row).findAllByText("Mirror, 2 disks", {}, LONG),
    ).not.toHaveLength(0);
    // What it holds, by name; the row opens the pool, whose page links each (style guide 5.2).
    expect(row).toHaveTextContent("media");
    expect(
      within(row)
        .getAllByRole("link")
        .map((a) => a.getAttribute("href")),
    ).toEqual(["/ui/storage/zfs/pools/tank"]);
    expect(screen.queryByText(/Updated every 30 seconds/)).toBeNull();
    // The summary answers first: one pool, and it is fine.
    const summary = await screen.findByText("1 pool.", {}, LONG);
    expect(summary.closest("[role=status]")).toHaveTextContent(
      "1 pool. It is working and protected.",
    );
    expect(screen.queryByText(/needs? you/)).toBeNull();
  });

  it("puts a degraded pool first in the summary, with the reason in words", async () => {
    await open("zfsDegraded");
    const summary = await screen.findByText("1 pool.", {}, LONG);
    await waitFor(() =>
      expect(summary.closest("[role=status]")).toHaveTextContent(
        "1 pool. tank has a disk offline.",
      ),
    );
    expect(
      (await screen.findAllByText(/A disk is missing or failed\./, {}, LONG))
        .length,
    ).toBeGreaterThan(0);
    // Its captured scrub ended two days before the pinned clock.
    expect(screen.getByText("Last scrub about 2 days ago")).toBeVisible();
    expect(screen.queryByText("Scrub overdue")).toBeNull();
  });

  it("says a check is under way and polls while it runs (P13)", async () => {
    await open("zfsChecking");
    expect(
      (await screen.findAllByText(/is being scrubbed/, {}, LONG)).length,
    ).toBeGreaterThan(0);
    expect(
      await screen.findByText("Updated every 30 seconds while a pool is busy."),
    ).toBeVisible();
  });

  it("offers Create pool from the empty list", async () => {
    await open("zfsNone");
    expect(
      await screen.findByText(/There are no ZFS pools/, {}, LONG),
    ).toBeVisible();
    expect(
      screen.getAllByRole("link", { name: "Create pool" })[0],
    ).toHaveAttribute("href", "/ui/storage/zfs/create");
  });

  it("renders hostile names as text", async () => {
    await open("zfsHostile");
    await screen.findByRole("table", { name: "ZFS pools" }, LONG);
    await waitFor(() =>
      expect(calls("Zfs.listPools").length).toBeGreaterThan(0),
    );
    expect(document.querySelector("img")).toBeNull();
    expect(document.querySelector("script:not([src])")).toBeNull();
  });
});

describe("a pool's page (2)", () => {
  it("lists the disks with their roles, the file systems, and the actions allowed", async () => {
    await open("zfsMirror", "/storage/zfs/pools/tank");
    expect(
      await screen.findByRole(
        "heading",
        { level: 1, name: "ZFS pool tank" },
        LONG,
      ),
    ).toBeVisible();
    const disks = await screen.findByRole(
      "table",
      { name: "Disks in pool tank" },
      LONG,
    );
    expect(within(disks).getAllByText("Working")).toHaveLength(2);
    expect(
      within(disks).getByRole("button", {
        name: "Replace /dev/sdb in pool tank",
      }),
    ).toBeVisible();
    expect(
      within(disks).getByRole("button", {
        name: "Take offline /dev/sdb from pool tank",
      }),
    ).toBeVisible();
    const fs = screen.getByRole("table", { name: "File systems on pool tank" });
    expect(
      within(fs).getByRole("link", { name: "Open file system tank/media" }),
    ).toHaveAttribute("href", "/ui/storage/zfs/fs/tank/media");
    // The pool holds a file system: it cannot be deleted yet, and says which.
    expect(
      screen.getByRole("button", { name: "Delete pool…" }),
    ).toHaveAttribute("aria-disabled", "true");
    expect(
      screen.getByText(/It holds the file systems tank\/media\./),
    ).toBeVisible();
    expect(callNames()).toContain("Zfs.getPoolDevices");
    expect(callNames()).not.toContain("Zfs.getEmptyCandidates");
  });

  it("shows a replacement in progress as one place, and refuses another change", async () => {
    await open("zfsRebuilding", "/storage/zfs/pools/tank");
    const disks = await screen.findByRole(
      "table",
      { name: "Disks in pool tank" },
      LONG,
    );
    expect(
      await within(disks).findByText(/is taking the place of/, {}, LONG),
    ).toBeVisible();
    expect(
      within(disks).queryByRole("button", { name: /^Replace / }),
    ).toBeNull();
    expect(screen.getByRole("heading", { name: "Rebuilding" })).toBeVisible();
  });

  it("offers bringing back an offline disk", async () => {
    await open("zfsDegraded", "/storage/zfs/pools/tank");
    expect(
      await screen.findByRole("heading", { name: "A disk is offline" }, LONG),
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Bring it back…" }),
    ).toBeVisible();
  });

  it("refuses to change the disks of a pool ZFS names by kernel names (item 9)", async () => {
    await open("zfsKernelNames", "/storage/zfs/pools/tank");
    expect(
      await screen.findByText("Its disks cannot be changed here", {}, LONG),
    ).toBeVisible();
    expect(screen.queryByRole("button", { name: /^Replace / })).toBeNull();
    expect(screen.queryByRole("button", { name: /offline$/ })).toBeNull();
  });

  it("fails closed when the report cannot be read", async () => {
    await open("zfsReportFails", "/storage/zfs/pools/tank");
    expect(
      (await screen.findAllByText("Cannot read its state.", {}, LONG)).length,
    ).toBeGreaterThan(0);
    expect(screen.queryByRole("button", { name: /^Replace / })).toBeNull();
  });

  it("shows the not-found state for a name outside the pattern, without a pool call", async () => {
    await open("zfsMirror", "/storage/zfs/pools/-rf");
    expect(
      await screen.findByText(/No pool has this name/, {}, LONG),
    ).toBeVisible();
    expect(callNames()).not.toContain("Zfs.getObjectDetails");
    expect(callNames()).not.toContain("Zfs.getPoolDevices");
  });

  it("takes a disk offline after a red confirmation, re-reading the pool first", async () => {
    const { user } = await open("zfsMirror", "/storage/zfs/pools/tank");
    await user.click(
      await screen.findByRole(
        "button",
        { name: "Take offline /dev/sdb from pool tank" },
        LONG,
      ),
    );
    const dialog = await screen.findByRole("alertdialog");
    expect(within(dialog).getByText(/keeps working without it/)).toBeVisible();
    const before = calls("Zfs.getObjectDetails").length;
    await user.click(
      within(dialog).getByRole("button", { name: "Take offline" }),
    );
    await waitFor(
      () => expect(calls("Zfs.deviceOffline")).toHaveLength(1),
      LONG,
    );
    expect(calls("Zfs.getObjectDetails").length).toBeGreaterThan(before);
    expect(
      await screen.findByRole("heading", { name: "A disk is offline" }, LONG),
    ).toBeVisible();
  });
});

describe("ZFS's note on a pool that reads ONLINE (zfsNote.ts)", () => {
  const poolRow = async () => {
    const table = await screen.findByRole("table", { name: "ZFS pools" }, LONG);
    return within(table).findByRole("row", { name: /tank/ }, LONG);
  };

  it("features: own words on the page, calm, without ZFS's upgrade advice", async () => {
    await open("zfsNoteFeatures", "/storage/zfs/pools/tank");
    const notice = (
      await screen.findByRole(
        "heading",
        { name: "New ZFS features available" },
        LONG,
      )
    ).closest("section");
    expect(notice).toHaveAttribute("data-tone", "neutral");
    expect(notice).toHaveTextContent(
      "Atrium UI does not turn them on because this cannot be undone and older ZFS versions then cannot import the pool.",
    );
    // ZFS's words are in the technical details' raw report only, not in the notice.
    expect(notice).not.toHaveTextContent("zpool upgrade");
    expect(notice).not.toHaveTextContent("Some supported and requested");
  });

  it("features: the list marks the row calmly and keeps the pool fine", async () => {
    await open("zfsNoteFeatures");
    const row = await poolRow();
    expect(
      (await within(row).findAllByText("New ZFS features", {}, LONG))[0],
    ).toBeVisible();
    const summary = await screen.findByText("1 pool.", {}, LONG);
    expect(summary.closest("[role=status]")).toHaveTextContent(
      "1 pool. It is working and protected.",
    );
  });

  it("block size: own words, calm", async () => {
    await open("zfsNoteBlockSize", "/storage/zfs/pools/tank");
    const notice = (
      await screen.findByRole(
        "heading",
        { name: "Non-native block size" },
        LONG,
      )
    ).closest("section");
    expect(notice).toHaveAttribute("data-tone", "neutral");
    expect(notice).toHaveTextContent(
      "Writes can be slower but the pool needs no action now.",
    );
  });

  it("hostid: a warning in own words with ZFS's words quoted, the address not a link", async () => {
    await open("zfsNoteHostid", "/storage/zfs/pools/tank");
    const notice = (
      await screen.findByRole(
        "heading",
        { name: "Last used by another system" },
        LONG,
      )
    ).closest("section");
    expect(notice).toHaveAttribute("data-tone", "warning");
    expect(notice).toHaveTextContent(
      "Mismatch between pool hostid and system hostid on imported pool. This pool was previously imported",
    );
    expect(notice).toHaveTextContent(
      "Export this pool on all systems on which it is imported. Then import it to correct the mismatch.",
    );
    // The see: address is in the technical details' raw report only, as text, never a link (UI-3).
    expect(notice).not.toHaveTextContent("openzfs-docs");
    expect(document.querySelector('a[href*="openzfs"]')).toBeNull();
  });

  it("hostid: the list marks the row as a warning", async () => {
    await open("zfsNoteHostid");
    const row = await poolRow();
    const mark = (
      await within(row).findAllByText("Host ID mismatch", {}, LONG)
    )[0];
    expect(mark?.closest(".text-warning-label")).toBeTruthy();
  });

  it("scrub: own words and the scrub's button", async () => {
    const { user } = await open("zfsNoteScrub", "/storage/zfs/pools/tank");
    const notice = (
      await screen.findByRole("heading", { name: "Scrub recommended" }, LONG)
    ).closest("section");
    expect(notice).not.toBeNull();
    await user.click(
      within(notice as HTMLElement).getByRole("button", { name: "Scrub now…" }),
    );
    expect(
      await screen.findByRole(
        "alertdialog",
        { name: "Scrub pool tank now?" },
        LONG,
      ),
    ).toBeVisible();
  });

  it("other: ZFS's status and action quoted under a heading of its own", async () => {
    await open("zfsNoteOther", "/storage/zfs/pools/tank");
    const notice = (
      await screen.findByRole(
        "heading",
        { name: "ZFS has a note about this pool" },
        LONG,
      )
    ).closest("section");
    expect(notice).toHaveAttribute("data-tone", "warning");
    expect(
      within(notice as HTMLElement).getByText("What ZFS reports"),
    ).toBeVisible();
    expect(notice).toHaveTextContent(
      "One or more features are enabled on the pool despite not being requested by the 'compatibility' property.",
    );
    expect(notice).toHaveTextContent(
      "/etc/zfs/compatibility.d or /usr/share/zfs/compatibility.d.",
    );
  });

  it("other: the list marks the row as a warning", async () => {
    await open("zfsNoteOther");
    const row = await poolRow();
    const mark = (
      await within(row).findAllByText("Note from ZFS", {}, LONG)
    )[0];
    expect(mark?.closest(".text-warning-label")).toBeTruthy();
  });

  it("a note no ZFS version writes: shown as inert text, never as markup or a link", async () => {
    await open("zfsNoteUnknown", "/storage/zfs/pools/tank");
    await screen.findByRole(
      "heading",
      { name: "ZFS has a note about this pool" },
      LONG,
    );
    // The note, outside the pool's report (which shows zpool's own lines too, as text).
    const outsideReport = (text: string) =>
      screen
        .getAllByText(text)
        .filter((el) => el.closest("[data-slot=text-report]") === null);
    const [note] = outsideReport(
      "A condition that no ZFS version reports <img src=x onerror=alert(1)>. It is written by hand for this mock.",
    );
    expect(note).toBeVisible();
    const [action] = outsideReport(
      'Read <a href="javascript:alert(1)">the notes</a> first.',
    );
    expect(action).toBeVisible();
    expect(document.querySelector("img[onerror]")).toBeNull();
    expect(document.querySelector('a[href^="javascript:"]')).toBeNull();
    expect(document.querySelector('a[href*="example.invalid"]')).toBeNull();
  });

  it("adds no note where the state already says it: error counts, an offline disk", async () => {
    await open("zfsErrors", "/storage/zfs/pools/tank");
    expect(
      await screen.findByRole(
        "heading",
        { name: "A disk has reported errors" },
        LONG,
      ),
    ).toBeVisible();
    expect(
      screen.queryByRole("heading", { name: "ZFS has a note about this pool" }),
    ).toBeNull();
  });

  it("the list row of a pool with error counts is marked a warning, with no note mark", async () => {
    await open("zfsErrors");
    const row = await poolRow();
    expect(await within(row).findByText("Warning", {}, LONG)).toBeVisible();
    expect(within(row).queryByText("Note from ZFS")).toBeNull();
  });

  it("adds no note to a degraded pool", async () => {
    await open("zfsDegraded", "/storage/zfs/pools/tank");
    await screen.findByRole("heading", { name: "A disk is offline" }, LONG);
    expect(
      screen.queryByRole("heading", { name: "ZFS has a note about this pool" }),
    ).toBeNull();
  });
});

describe("the last scrub's age (zfsScrubAge.ts)", () => {
  const rowOf = async (pool: RegExp) => {
    const table = await screen.findByRole("table", { name: "ZFS pools" }, LONG);
    return within(table).findByRole("row", { name: pool }, LONG);
  };

  it("the list marks an overdue scrub as a warning and leaves a recent one alone", async () => {
    await open("zfsScrubOverdue");
    const tank = await rowOf(/tank/);
    expect(
      await within(tank).findByText(/^Last scrub about/, {}, LONG),
    ).toBeVisible();
    const mark = within(tank).getByText("Scrub overdue");
    expect(mark.closest(".text-warning-label")).toBeTruthy();
    const backup = await rowOf(/backup/);
    expect(within(backup).getByText(/^Last scrub about/)).toBeVisible();
    expect(within(backup).queryByText("Scrub overdue")).toBeNull();
  });

  it("the default story's list marks backup's scrub as overdue and leaves tank's alone", async () => {
    await open("admin");
    const backup = await rowOf(/backup/);
    expect(
      await within(backup).findByText("Scrub overdue", {}, LONG),
    ).toBeVisible();
    const tank = await rowOf(/tank/);
    expect(within(tank).getByText(/^Last scrub about/)).toBeVisible();
    expect(within(tank).queryByText("Scrub overdue")).toBeNull();
  });

  it("the pool's page says the scrub is overdue beside Last scrub and Scrub now…", async () => {
    await open("zfsScrubOverdue", "/storage/zfs/pools/tank");
    const section = (
      await screen.findByRole("heading", { name: "Scrub this pool" }, LONG)
    ).closest("section") as HTMLElement;
    const mark = await within(section).findByText("Scrub overdue", {}, LONG);
    expect(mark.closest(".text-warning-label")).toBeTruthy();
    expect(section).toHaveTextContent(/Last scrub about .*Scrub overdue/);
    expect(section).toHaveTextContent("Scrub it monthly.");
    expect(
      within(section).getByRole("button", { name: "Scrub now…" }),
    ).toBeEnabled();
  });

  it("a pool never scrubbed reads neutrally, never as overdue", async () => {
    await open("zfsMirror", "/storage/zfs/pools/tank");
    const section = (
      await screen.findByRole("heading", { name: "Scrub this pool" }, LONG)
    ).closest("section") as HTMLElement;
    expect(
      await within(section).findByText("Not scrubbed yet", {}, LONG),
    ).toBeVisible();
    expect(within(section).queryByText("Scrub overdue")).toBeNull();
  });
});

describe("one ZFS entry with the ZFS plugin's pages (2026-12-24)", () => {
  it("lists ZFS once in the Storage index and reaches the plugin's pages from the ZFS page", async () => {
    await open("zfsMirror");
    answerPlugins();
    const nav = await screen.findByRole("navigation", {
      name: "Main navigation",
    });
    const section = await screen.findByRole(
      "list",
      { name: "Jobs, reports and settings" },
      LONG,
    );
    const jobs = within(section).getByRole("link", { name: "Snapshot Jobs" });
    expect(jobs).toHaveAttribute("href", "/ui/add-ons/zfs/snapshotjobs");
    expect(
      within(section).getByRole("link", { name: "ARC Stats" }),
    ).toHaveAttribute("href", "/ui/add-ons/zfs/arcstats");
    // The pages that stay classic are the interface's own work here.
    expect(within(section).queryByText("Pools")).toBeNull();
    const zfsLinks = within(nav)
      .getAllByRole("link")
      .filter((l) => /^zfs$/iu.test(l.textContent?.trim() ?? ""));
    expect(zfsLinks.map((l) => l.getAttribute("href"))).toEqual([
      "/ui/storage/zfs",
    ]);
  });

  it("goes back from a plugin page to the ZFS page, which holds the plugin's pages in the menu", async () => {
    await open("zfsMirror", "/add-ons/zfs/snapshotjobs");
    answerPlugins();
    const crumbs = await screen.findByRole(
      "navigation",
      { name: "Breadcrumb" },
      LONG,
    );
    expect(
      await within(crumbs).findByRole("link", { name: "ZFS" }, LONG),
    ).toHaveAttribute("href", "/ui/storage/zfs");
    // The bar under the title starts with the ZFS page too (slice 19).
    expect(
      within(
        screen.getByRole("navigation", { name: "Pages of ZFS" }),
      ).getAllByRole("link")[0],
    ).toHaveAttribute("href", "/ui/storage/zfs");
    // In the menu the ZFS page holds the plugin's pages, nested under it; the page shown is the
    // current one (owner, 2026-12-25).
    const nav = screen.getByRole("navigation", { name: "Main navigation" });
    const zfs = await within(nav).findByRole("link", { name: "ZFS" }, LONG);
    const nested = await within(nav).findByRole(
      "list",
      { name: "Pages under ZFS" },
      LONG,
    );
    expect(
      within(nested).getByRole("link", { name: "Snapshot Jobs" }),
    ).toHaveAttribute("aria-current", "page");
    expect(zfs).not.toHaveAttribute("aria-current");
    expect(zfs).toHaveAttribute("data-holds-current");
  });
});

describe("staying in this interface (slice 20)", () => {
  it("adds a scrub job on the plugin's page here (slice 31: the pool lists its own)", async () => {
    answerPlugins();
    await open("zfsMirror", "/storage/zfs/pools/tank");
    expect(
      await screen.findByRole("link", { name: "Add a scrub job" }, LONG),
    ).toHaveAttribute("href", "/ui/add-ons/zfs/scrubjobs-create");
  });

  it("opens a schedule in the classic interface when the plugin's page does not open here", async () => {
    await open("zfsMirror", "/storage/zfs/pools/tank");
    const link = await screen.findByRole(
      "link",
      { name: /^Schedule scrubs/u },
      LONG,
    );
    expect(link).toHaveAttribute("href", "/#/storage/zfs/scrubjobs");
  });

  it("gives a pool whose name has a space its own page", async () => {
    await open("zfsHostile");
    expect(
      await screen.findByRole("link", { name: /my pool/u }, LONG),
    ).toHaveAttribute("href", "/ui/storage/zfs/pools/my%20pool");
  });
});

describe("moving between pools (owner, 2026-12-29)", () => {
  const nav = () => screen.getByRole("navigation", { name: "Main navigation" });
  const nested = async () =>
    within(
      await screen.findByRole("navigation", { name: "Main navigation" }, LONG),
    ).findByRole("list", { name: "Pages under ZFS" }, LONG);
  const crumbLinks = () =>
    within(screen.getByRole("navigation", { name: "Breadcrumb" }))
      .getAllByRole("link")
      .map((a) => [a.textContent, a.getAttribute("href")]);
  /** The trail once the page has read its object (while it loads, the trail is "ZFS" alone). */
  const expectTrail = (trail: string[][]) =>
    waitFor(() => expect(crumbLinks()).toEqual(trail), LONG);

  it("nests the pools by name under ZFS on a pool's page, the pool marked, and the trail stops at ZFS", async () => {
    await open("admin", "/storage/zfs/pools/tank");
    const list = await nested();
    await waitFor(() =>
      expect(
        within(list)
          .getAllByRole("link")
          .map((a) => a.textContent),
      ).toEqual(["backup", "tank"]),
    );
    expect(within(list).getByRole("link", { name: "tank" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(within(list).getByRole("link", { name: "backup" })).toHaveAttribute(
      "href",
      "/ui/storage/zfs/pools/backup",
    );
    const zfs = within(nav()).getByRole("link", { name: "ZFS" });
    expect(zfs).not.toHaveAttribute("aria-current");
    expect(zfs).toHaveAttribute("data-holds-current");
    await expectTrail([["ZFS", "/ui/storage/zfs"]]);
  });

  it("plays the page's entrance again when another pool opens from the index, in the same page", async () => {
    const { user } = await open("admin", "/storage/zfs/pools/tank");
    await screen.findByRole(
      "heading",
      { level: 1, name: "ZFS pool tank" },
      LONG,
    );
    const page = () => document.querySelector('[data-slot="page"]');
    // The entrance of tank's page is over, and reading tank again does not play it.
    await waitFor(
      () => expect(page()).not.toHaveAttribute("data-entering"),
      LONG,
    );
    const list = await nested();
    await user.click(
      await within(list).findByRole("link", { name: "backup" }, LONG),
    );
    await screen.findByRole(
      "heading",
      { level: 1, name: "ZFS pool backup" },
      LONG,
    );
    // backup is another opening of the same page component: it enters again.
    expect(page()).toHaveAttribute("data-entering");
  });

  it("lists no pools outside ZFS, and none under ZFS on the list page is marked", async () => {
    await open("admin", "/storage/disks");
    await screen.findByRole("heading", { level: 1, name: "Disks" }, LONG);
    expect(
      within(nav()).queryByRole("list", { name: "Pages under ZFS" }),
    ).toBeNull();
  });

  it("keeps the pool marked on its file system's page, sets the plugin's pages apart, and shows the ZFS bar", async () => {
    answerPlugins();
    await open("zfsMirror", "/storage/zfs/fs/tank/media");
    await expectTrail([
      ["ZFS", "/ui/storage/zfs"],
      ["tank", "/ui/storage/zfs/pools/tank"],
    ]);
    const list = await nested();
    expect(
      await within(list).findByRole("link", { name: "tank" }, LONG),
    ).toHaveAttribute("aria-current", "page");
    const jobs = await within(list).findByRole(
      "link",
      { name: "Snapshot Jobs" },
      LONG,
    );
    expect(jobs).not.toHaveAttribute("aria-current");
    // One rule, before the first of the plugin's pages: the pools come first.
    const rules = list.querySelectorAll('[data-slot="nav-index-separator"]');
    expect(rules).toHaveLength(1);
    expect(jobs.closest("li")?.contains(rules[0] ?? null)).toBe(true);
    // The bar of the ZFS plugin's pages, the ZFS page first and holding this page.
    const bar = await screen.findByRole(
      "navigation",
      { name: "Pages of ZFS" },
      LONG,
    );
    const first = within(bar).getAllByRole("link")[0];
    expect(first).toHaveAttribute("href", "/ui/storage/zfs");
    expect(first).toHaveAttribute("aria-current", "true");
    expect(
      within(bar).getByRole("link", { name: "Snapshot Jobs" }),
    ).toHaveAttribute("href", "/ui/add-ons/zfs/snapshotjobs");
  });

  it("shows the ZFS bar on a pool's page too", async () => {
    answerPlugins();
    await open("zfsMirror", "/storage/zfs/pools/tank");
    const bar = await screen.findByRole(
      "navigation",
      { name: "Pages of ZFS" },
      LONG,
    );
    expect(within(bar).getAllByRole("link")[0]).toHaveAttribute(
      "aria-current",
      "true",
    );
  });

  it("gives a nested file system the whole trail", async () => {
    await open("zfsNested", "/storage/zfs/fs/tank/media/photos");
    await screen.findByRole("heading", { level: 2, name: "Snapshots" }, LONG);
    await expectTrail([
      ["ZFS", "/ui/storage/zfs"],
      ["tank", "/ui/storage/zfs/pools/tank"],
      ["tank/media", "/ui/storage/zfs/fs/tank/media"],
    ]);
  });

  it("gives a volume and a pool's form the trail to the pool", async () => {
    await open("zfsVolume", "/storage/zfs/volumes/tank/vm1");
    await expectTrail([
      ["ZFS", "/ui/storage/zfs"],
      ["tank", "/ui/storage/zfs/pools/tank"],
    ]);
  });

  it("marks the pool on its add form, with no ZFS bar there", async () => {
    answerPlugins();
    await open("zfsMirror", "/storage/zfs/pools/tank/add");
    await expectTrail([
      ["ZFS", "/ui/storage/zfs"],
      ["tank", "/ui/storage/zfs/pools/tank"],
    ]);
    const list = await nested();
    expect(
      await within(list).findByRole("link", { name: "tank" }, LONG),
    ).toHaveAttribute("aria-current", "page");
    await within(list).findByRole("link", { name: "Snapshot Jobs" }, LONG);
    expect(
      screen.queryByRole("navigation", { name: "Pages of ZFS" }),
    ).toBeNull();
  });
});
