// SPDX-License-Identifier: GPL-3.0-or-later
// The contract's examples of every command output the interface draws as a report (slice 17), read
// by parseTextReport: smartctl, mdadm, zpool and zfs, dumpe2fs, omv-sysinfo, OpenSSL and smbstatus.
import { CONTRACT_EXAMPLES } from "@atrium-ui/react-api-omv/examples";
import { describe, expect, it } from "vitest";
import {
  parseTextReport,
  type ReportRow,
  type ReportSection,
  type ReportTable,
  type TextReport,
} from "./textReport.ts";

const text = (value: unknown): string => String(value);

function read(value: unknown): TextReport {
  const report = parseTextReport(text(value));
  expect(report).not.toBeNull();
  return report ?? { sections: [] };
}

const titles = (r: TextReport) => r.sections.map((s) => s.title);
const section = (r: TextReport, title: string): ReportSection | undefined =>
  r.sections.find((s) => s.title === title);
const rows = (r: TextReport): ReportRow[] => r.sections.flatMap((s) => s.rows);
const pair = (r: TextReport, label: string) =>
  rows(r).find(
    (row): row is Extract<ReportRow, { kind: "pair" }> =>
      row.kind === "pair" && row.label === label,
  );
const tables = (r: TextReport): ReportTable[] =>
  rows(r).flatMap((row) => (row.kind === "table" ? [row.table] : []));
const names = (t: ReportTable | undefined) => t?.columns.map((c) => c.name);

describe("smartctl's report", () => {
  it("reads a SATA disk's sections, values and tables", () => {
    const r = read(CONTRACT_EXAMPLES.smartGetExtendedInformation.ata.value);
    expect(titles(r).slice(0, 4)).toEqual([
      null,
      "Information",
      "Read SMART data",
      "General SMART Values",
    ]);
    // The banner before the first heading stays as its lines.
    expect(r.sections[0]?.rows[0]).toMatchObject({ kind: "text" });
    expect(section(r, "General SMART Values")?.sub).toBe(true);
    expect(pair(r, "Serial Number")?.value.figures).toEqual([
      "EXAMPLE-SERIAL-0010",
    ]);
    expect(
      pair(r, "SMART overall-health self-assessment test result")?.value
        .figures,
    ).toEqual(["PASSED"]);
    // A label smartctl breaks over two lines is one label; "(   0)" loses its padding.
    expect(
      pair(r, "Total time to complete Offline data collection")?.value.figures,
    ).toEqual(["(44400) seconds."]);
    expect(pair(r, "Self-test execution status")?.value.figures).toEqual([
      "(0) The previous self-test routine completed without error or no self-test has ever been run.",
    ]);
    const attributes = tables(r).find(
      (t) => t.title === "Vendor Specific SMART Attributes with Thresholds",
    );
    expect(names(attributes)).toEqual([
      "ID#",
      "ATTRIBUTE_NAME",
      "FLAGS",
      "VALUE",
      "WORST",
      "THRESH",
      "FAIL",
      "RAW_VALUE",
    ]);
    expect(attributes?.columns.map((c) => c.numeric)).toEqual([
      true,
      false,
      false,
      true,
      true,
      true,
      false,
      true,
    ]);
    expect(attributes?.rows).toHaveLength(17);
    expect(attributes?.rows[0]?.cells).toEqual([
      "1",
      "Raw_Read_Error_Rate",
      "POSR-K",
      "200",
      "200",
      "051",
      "-",
      "0",
    ]);
    // The key to the FLAGS column stays under the table, as printed.
    expect(attributes?.notes?.[0]).toBe("||||||_ K auto-keep");
    const tests = tables(r).find((t) => names(t)?.[0] === "Num");
    expect(tests?.rows[0]?.cells).toEqual([
      "# 1",
      "Short offline",
      "Completed without error",
      "00%",
      "21450",
      "-",
    ]);
  });

  it("reads an NVMe disk's power states and its health log", () => {
    const r = read(CONTRACT_EXAMPLES.smartGetExtendedInformation.nvme.value);
    const power = tables(r).find((t) => t.title === "Supported Power States");
    expect(power?.columns).toHaveLength(11);
    expect(power?.rows[0]?.cells.slice(0, 3)).toEqual(["0", "+", "0.00W"]);
    expect(
      section(r, "SMART/Health Information (NVMe Log 0x02)")?.rows,
    ).toHaveLength(15);
    expect(pair(r, "Available Spare")?.value.percent).toEqual({
      text: "100%",
      value: 100,
    });
    expect(rows(r)).toContainEqual({
      kind: "label",
      depth: 0,
      label: "Error Information (NVMe Log 0x01, 4 of 4 entries)",
    });
  });
});

describe("mdadm --detail", () => {
  it("reads right-aligned keys at one depth and the device table", () => {
    const r = read(CONTRACT_EXAMPLES.mdMgmtGetDetail.mirrorDegraded.value);
    expect(titles(r).every((t) => t === null)).toBe(true);
    expect(rows(r).every((row) => row.depth === 0)).toBe(true);
    expect(pair(r, "Raid Level")?.value.figures).toEqual(["raid1"]);
    expect(pair(r, "State")?.value.figures).toEqual(["clean, degraded"]);
    const devices = tables(r)[0];
    expect(names(devices)).toEqual([
      "Number",
      "Major",
      "Minor",
      "RaidDevice",
      "State",
      "",
    ]);
    expect(devices?.rows.map((row) => row.cells)).toEqual([
      ["-", "0", "0", "0", "removed", ""],
      ["1", "8", "32", "1", "active sync", "/dev/sdc"],
    ]);
  });
});

describe("zpool status and zfs", () => {
  it("reads a pool's state, its sentences and its tree", () => {
    const r = read(CONTRACT_EXAMPLES.zfsGetObjectDetails.mirrorDegraded.value);
    expect(titles(r)[0]).toBe("Pool status (zpool status -v)");
    expect(pair(r, "state")?.value.figures).toEqual(["DEGRADED"]);
    expect(pair(r, "status")?.value.figures).toEqual([
      "One or more devices has been taken offline by the administrator. Sufficient replicas exist for the pool to continue functioning in a degraded state.",
    ]);
    const tree = tables(r)[0];
    expect(tree?.title).toBe("config");
    expect(names(tree)).toEqual(["NAME", "STATE", "READ", "WRITE", "CKSUM"]);
    expect(tree?.rows.map((row) => [row.level, row.cells[1]])).toEqual([
      [0, "DEGRADED"],
      [1, "DEGRADED"],
      [2, "ONLINE"],
      [2, "OFFLINE"],
    ]);
    expect(pair(r, "errors")?.value.figures).toEqual(["No known data errors"]);
  });

  it("reads zfs get's rows as properties with where each value comes from", () => {
    const r = read(CONTRACT_EXAMPLES.zfsGetObjectDetails.filesystem.value);
    expect(titles(r)).toEqual([
      "Filesystem status (zfs list)",
      "Filesystem details (zfs get all)",
    ]);
    expect(names(tables(r)[0])).toContain("MOUNTPOINT");
    expect(pair(r, "quota")).toEqual({
      kind: "pair",
      depth: 0,
      label: "quota",
      value: { percent: null, figures: ["6G"] },
      note: "local",
    });
    expect(pair(r, "atime")?.note).toBe("inherited from tank");
    expect(pair(r, "used")?.note).toBeUndefined();
  });
});

describe("other reports", () => {
  it("reads dumpe2fs as one list of values", () => {
    const r = read(CONTRACT_EXAMPLES.fileSystemMgmtGetDetails.ext4.value);
    expect(pair(r, "Filesystem state")?.value.figures).toEqual(["clean"]);
    expect(
      rows(r).filter((row) => row.kind === "pair").length,
    ).toBeGreaterThanOrEqual(60);
  });

  it("keeps dumpe2fs's block groups as their lines under their headings", () => {
    const groups = [
      "Block size:               4096",
      "Inode count:              524288",
      "Block count:              2096891",
      "Free blocks:              2037865",
      "Free inodes:              524276",
      "First block:              0",
      "Inode size:               256",
      "Journal inode:            8",
      "",
      "Group 0: (Blocks 0-32767) csum 0x1d2e [ITABLE_ZEROED]",
      "  Primary superblock at 0, Group descriptors at 1-1",
      "  Reserved GDT blocks at 2-1024",
      "  Block bitmap at 1025 (+1025), csum 0x12345678",
      "  23513 free blocks, 8181 free inodes, 2 directories, 8181 unused inodes",
      "  Free blocks: 9255-32767",
      "Group 1: (Blocks 32768-65535) csum 0x3f4a [INODE_UNINIT]",
      "  Backup superblock at 32768, Group descriptors at 32769-32769",
      "  Reserved GDT blocks at 32770-33792",
      "  31743 free blocks, 8192 free inodes, 0 directories, 8192 unused inodes",
    ].join("\n");
    const r = read(groups);
    const group = section(r, "Group 0");
    expect(group?.value?.figures).toEqual([
      "(Blocks 0-32767) csum 0x1d2e [ITABLE_ZEROED]",
    ]);
    expect(group?.rows).toEqual([
      {
        kind: "block",
        depth: 0,
        lines: [
          "Primary superblock at 0, Group descriptors at 1-1",
          "Reserved GDT blocks at 2-1024",
          "Block bitmap at 1025 (+1025), csum 0x12345678",
          "23513 free blocks, 8181 free inodes, 2 directories, 8181 unused inodes",
          "Free blocks: 9255-32767",
        ],
      },
    ]);
  });

  it("reads OpenSSL's report with values on the line under their label", () => {
    const r = read(CONTRACT_EXAMPLES.certificateMgmtGetDetail.selfSigned.value);
    expect(titles(r)).toEqual(["Certificate", "Fingerprints"]);
    expect(pair(r, "Serial Number")?.value.figures).toEqual([
      "0a:1b:2c:3d:4e:5f:60:71:82:93:a4:b5:c6:d7:e8:f9:0a:1b:2c:3d",
    ]);
    expect(pair(r, "Not Before")?.value.figures).toEqual([
      "Jan 1 00:00:00 2026 GMT",
    ]);
    expect(pair(r, "SHA1 Fingerprint")?.value.figures).toEqual([
      "0A:1B:2C:3D:4E:5F:60:71:82:93:A4:B5:C6:D7:E8:F9:0A:1B:2C:3D",
    ]);
    expect(rows(r)).toContainEqual({
      kind: "label",
      depth: 1,
      label: "Validity",
    });
  });

  it("reads smbstatus's three tables by their columns", () => {
    const r = read(CONTRACT_EXAMPLES.smbGetStats.connected.value);
    const [sessions, shares, locks] = tables(r);
    expect(names(sessions)).toEqual([
      "PID",
      "Username",
      "Group",
      "Machine",
      "Protocol Version",
      "Encryption",
      "Signing",
    ]);
    expect(sessions?.rows[0]?.cells[3]).toBe(
      "192.0.2.10 (ipv4:192.0.2.10:51234)",
    );
    expect(shares?.rows[0]?.cells[3]).toBe("Sat Nov 21 10:15:02 AM 2026 UTC");
    expect(locks?.title).toBe("Locked files");
    // The names over a wider cell go to the cells beside it.
    expect(locks?.rows[0]?.cells.slice(-3)).toEqual([
      "/srv/dev-disk-by-uuid-00000000-0000-4000-8000-000000000001/media",
      "photos/holiday.jpg",
      "Sat Nov 21 10:16:40 2026",
    ]);
    // The version line is a line of its own, not the first table's name.
    expect(sessions?.title).toBeNull();
  });
});

describe("OMV's diagnostic report", () => {
  const r = read(CONTRACT_EXAMPLES.systemGetDiagnosticReport.report.value);

  it("takes its ruled headings as sections and their underlined parts as parts", () => {
    expect(titles(r).slice(0, 3)).toEqual([
      "OS/Debian information",
      "openmediavault information",
      "Date",
    ]);
    const parts = r.sections.filter((s) => s.sub === true).map((s) => s.title);
    expect(parts).toContain("Interface information enp2s0");
    expect(parts).toContain("IPv4");
    // An empty part is left out.
    expect(parts).not.toContain("/etc/apt/sources.list");
  });

  it("draws values and tables where a part reads so, and keeps the rest as its lines", () => {
    expect(section(r, "OS/Debian information")?.rows[0]).toMatchObject({
      kind: "pair",
      label: "Distributor ID",
      value: { figures: ["Debian"] },
    });
    expect(section(r, "Date")?.rows).toEqual([
      { kind: "block", depth: 0, lines: ["Fri Dec 18 09:41:12 UTC 2026"] },
    ]);
    expect(section(r, "IPv4")?.rows[0]?.kind).toBe("block");
    const connections = section(r, "Network connections")?.rows[0];
    expect(
      connections?.kind === "table" ? names(connections.table)?.[0] : null,
    ).toBe("Netid");
    expect(section(r, "Monit status")?.rows).toContainEqual({
      kind: "pair",
      depth: 1,
      label: "status",
      value: { percent: null, figures: ["OK"] },
    });
    expect(
      section(r, "Static information about the file systems")?.rows[0]?.kind,
    ).toBe("block");
  });
});
