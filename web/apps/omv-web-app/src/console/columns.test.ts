// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import { isEmptyHeader, isHeaderLine, readTable } from "./columns.ts";

describe("isHeaderLine", () => {
  it.each([
    "ID# ATTRIBUTE_NAME          FLAGS    VALUE WORST THRESH FAIL RAW_VALUE",
    "    Number   Major   Minor   RaidDevice State",
    "NAME        PROPERTY                VALUE                                 SOURCE",
    "||/ Name                    Version                 Architecture Description",
    "Filesystem     Type     1024-blocks       Used  Available Capacity Mounted on",
  ])("takes %j as a header", (line) => {
    expect(isHeaderLine(line)).toBe(true);
  });

  it.each([
    // A label and a value, or a list of them aligned in two columns.
    "Model Number:                       VMware Virtual NVMe Disk",
    "monitoring status            Monitored",
    "Linux 6.12.0-0-amd64                                            2.3.1-1",
    "ZFS Subsystem Report                            Thu Dec 24 09:00:00 2026",
    "Prefetches issued                                        981.2k",
    "No Errors Logged",
  ])("does not take %j as a header", (line) => {
    expect(isHeaderLine(line)).toBe(false);
  });

  it("knows an empty table's header", () => {
    expect(
      isEmptyHeader("target     prot opt source               destination"),
    ).toBe(true);
    expect(isEmptyHeader("NAME  USED  AVAIL  REFER")).toBe(true);
    expect(isEmptyHeader("Supported Power States")).toBe(false);
  });
});

describe("readTable", () => {
  it("reads columns from where every line is blank, so cells keep their spaces", () => {
    const lines = [
      "Service      pid     Machine       Connected at                     Encryption   Signing",
      "---------------------------------------------------------------------------------------",
      "media        4321    192.0.2.10    Sat Nov 21 10:15:02 AM 2026 UTC  -            -",
      "",
      "after",
    ];
    const found = readTable(lines, 0);
    expect(found?.end).toBe(3);
    expect(found?.table.columns).toEqual([
      { name: "Service", numeric: false },
      { name: "pid", numeric: true },
      { name: "Machine", numeric: false },
      { name: "Connected at", numeric: false },
      { name: "Encryption", numeric: false },
      { name: "Signing", numeric: false },
    ]);
    expect(found?.table.rows[0]?.cells[3]).toBe(
      "Sat Nov 21 10:15:02 AM 2026 UTC",
    );
  });

  it("joins a name with nothing under it to the name before it", () => {
    const found = readTable(
      [
        "PID     Username     Protocol Version  Signing",
        "4321    example-user SMB3_11           partial(AES-128-GMAC)",
      ],
      0,
    );
    expect(found?.table.columns.map((c) => c.name)).toEqual([
      "PID",
      "Username",
      "Protocol Version",
      "Signing",
    ]);
  });

  it("indents a tree's names by depth, and takes later rows with no figure", () => {
    const found = readTable(
      [
        "        NAME        STATE     READ WRITE CKSUM",
        "        tank        ONLINE       0     0     0",
        "          mirror-0  ONLINE       0     0     0",
        "            sdb     ONLINE       0     0     0",
        "        spares",
        "          sdd       AVAIL",
      ],
      0,
    );
    expect(
      found?.table.rows.map((r) => [r.level, r.cells[0], r.cells[1]]),
    ).toEqual([
      [0, "tank", "ONLINE"],
      [1, "mirror-0", "ONLINE"],
      [2, "sdb", "ONLINE"],
      [0, "spares", ""],
      [1, "sdd", "AVAIL"],
    ]);
  });

  it("stops at a second header of capital names", () => {
    const found = readTable(
      [
        "NAME        TYPE         USED  AVAIL",
        "tank/media  filesystem  5.00G  1020M",
        "NAME        PROPERTY  VALUE       SOURCE",
        "tank/media  type      filesystem  -",
      ],
      0,
    );
    expect(found?.end).toBe(2);
    expect(readTable(["", "NAME  PROPERTY  VALUE", "a  b  1"], 1)?.end).toBe(3);
  });

  it.each([
    ["a header with no rows", ["NAME  USED  AVAIL", ""]],
    [
      "a line of words over a line of words",
      ["Supported LBA Sizes (NSID 0x1)", "Id Fmt  Data  Metadt  Rel_Perf"],
    ],
    [
      "labels and values",
      ["Machine: nas (x86_64)   2.3.1-1", "Linux  6.12.0  2.3.1-1"],
    ],
  ])("gives null for %s", (_name, lines) => {
    expect(readTable(lines, 0)).toBeNull();
  });
});
