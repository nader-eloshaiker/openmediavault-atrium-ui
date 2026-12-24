// SPDX-License-Identifier: GPL-3.0-or-later
import { CONTRACT_EXAMPLES } from "@atrium-ui/react-api-omv/examples";
import { describe, expect, it } from "vitest";
import { nfsStatsReport, sshStatsReport } from "./serviceStats.ts";

const WHO = {
  user: "User",
  terminal: "Terminal",
  signedIn: "Signed in",
  idle: "Idle",
  process: "Process",
  from: "From",
};
const EXPORTS = { folder: "Folder", client: "Client", options: "Options" };

describe("sshStatsReport", () => {
  it("reads who's lines into a table and lsof's table under Connections", () => {
    const report = sshStatsReport(
      String(CONTRACT_EXAMPLES.sshGetStats.connected.value),
      WHO,
    );
    expect(report?.sections.map((s) => s.title)).toEqual([
      "Currently logged in users",
      "Connections",
    ]);
    const who = report?.sections[0]?.rows[0];
    expect(who?.kind === "table" ? who.table.rows[0]?.cells : null).toEqual([
      "example-user",
      "pts/0",
      "2026-11-21 10:15",
      ".",
      "4321",
      "192.0.2.10",
    ]);
    const lsof = report?.sections[1]?.rows[0];
    expect(
      lsof?.kind === "table" ? lsof.table.columns.map((c) => c.name) : null,
    ).toEqual([
      "COMMAND",
      "PID",
      "USER",
      "FD",
      "TYPE",
      "DEVICE",
      "SIZE/OFF",
      "NODE",
      "NAME",
    ]);
  });

  it("gives null when nobody is connected", () => {
    expect(
      sshStatsReport(
        String(CONTRACT_EXAMPLES.sshGetStats.noConnections.value),
        WHO,
      ),
    ).toBeNull();
  });
});

describe("nfsStatsReport", () => {
  it("reads one row per folder and client, its options spaced to wrap", () => {
    const report = nfsStatsReport(
      String(CONTRACT_EXAMPLES.nfsGetStats.exports.value),
      EXPORTS,
    );
    const table = report?.sections[0]?.rows[0];
    expect(table?.kind === "table" ? table.table.columns[2] : null).toEqual({
      name: "Options",
      numeric: false,
      wraps: true,
    });
    expect(table?.kind === "table" ? table.table.rows : null).toEqual([
      {
        level: 0,
        cells: [
          "/export/media",
          "192.0.2.0/24",
          "sync, wdelay, hide, no_subtree_check, fsid=1, sec=sys, rw, secure, root_squash, no_all_squash",
        ],
      },
      {
        level: 0,
        cells: [
          "/export",
          "192.0.2.0/24",
          "sync, wdelay, hide, crossmnt, no_subtree_check, fsid=0, sec=sys, ro, secure, root_squash, no_all_squash",
        ],
      },
    ]);
  });

  it("takes a long folder's clients from the next line", () => {
    const report = nfsStatsReport(
      "/export/a-very-long-folder-name\n\t\t192.0.2.0/24(rw,sync)\n",
      EXPORTS,
    );
    const table = report?.sections[0]?.rows[0];
    expect(table?.kind === "table" ? table.table.rows[0]?.cells : null).toEqual(
      ["/export/a-very-long-folder-name", "192.0.2.0/24", "rw, sync"],
    );
  });

  it.each(["Service disabled", "", "nothing here(x)"])(
    "gives null for %j",
    (text) => {
      expect(nfsStatsReport(text, EXPORTS)).toBeNull();
    },
  );
});
