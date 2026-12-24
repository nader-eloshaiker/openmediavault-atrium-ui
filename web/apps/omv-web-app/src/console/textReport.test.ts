// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import { ARC_SUMMARY_TEXT } from "../mocks/arcSummaryText.ts";
import {
  pairOf,
  parseTextReport,
  valueOf,
  type ReportSection,
} from "./textReport.ts";

const section = (report: { sections: ReportSection[] }, title: string) =>
  report.sections.find((s) => s.title === title);

describe("valueOf", () => {
  it.each([
    ["48.2 %    7.5 GiB", { text: "48.2 %", value: 48.2 }, ["7.5 GiB"]],
    ["< 0.1 %    1.1 MiB", { text: "< 0.1 %", value: 0.1 }, ["1.1 MiB"]],
    ["97%", { text: "97%", value: 97 }, []],
    ["187.3 %   14.0 GiB", null, ["187.3 %", "14.0 GiB"]],
    ["16:1   15.6 GiB", null, ["16:1", "15.6 GiB"]],
    ["nas (x86_64)     2.3.1-1", null, ["nas (x86_64)", "2.3.1-1"]],
    ["used 50% of it", null, ["used 50% of it"]],
  ])("reads %j", (text, percent, figures) => {
    expect(valueOf(text)).toEqual({ percent, figures });
  });
});

describe("pairOf", () => {
  it.each([
    [
      "ARC size (current):   48.2 %  7.5 GiB",
      "ARC size (current)",
      "48.2 %  7.5 GiB",
    ],
    ["ARC hash breakdown:", "ARC hash breakdown", null],
    [
      'LogFile = "/var/log/clamav/clamav.log"',
      "LogFile",
      '"/var/log/clamav/clamav.log"',
    ],
    ["spl_hostid_path        /etc/hostid", "spl_hostid_path", "/etc/hostid"],
    [
      "Expires: Sun Dec 20 09:22:44 2026",
      "Expires",
      "Sun Dec 20 09:22:44 2026",
    ],
    [
      "ZFS Subsystem Report    Thu Dec 24 09:00:00 2026",
      "ZFS Subsystem Report",
      "Thu Dec 24 09:00:00 2026",
    ],
  ])("reads %j as a label and a value", (line, label, value) => {
    expect(pairOf(line)).toEqual({ label, value });
  });

  it.each([
    "L2ARC not detected, skipping section",
    "/srv/data/Photos/beach.jpg: OK",
    "see http://example.org/x for more",
    "09:12:44",
    "up for 2 days,  3 hrs 14 min",
  ])("reads %j as text", (line) => {
    expect(pairOf(line)).toBeNull();
  });
});

describe("parseTextReport", () => {
  it("reads an arc_summary report into its sections", () => {
    const report = parseTextReport(ARC_SUMMARY_TEXT);
    expect(report).not.toBeNull();
    if (report === null) {
      return;
    }
    // The lines before the first heading, without a title.
    expect(report.sections[0]).toMatchObject({ title: null });
    expect(report.sections[0]?.rows[0]).toEqual({
      kind: "pair",
      depth: 0,
      label: "ZFS Subsystem Report",
      value: { percent: null, figures: ["Thu Dec 24 09:00:00 2026"] },
    });
    const size = section(report, "ARC size (current)");
    expect(size?.value).toEqual({
      percent: { text: "48.2 %", value: 48.2 },
      figures: ["7.5 GiB"],
    });
    expect(size?.rows[0]).toEqual({
      kind: "pair",
      depth: 0,
      label: "Target size (adaptive)",
      value: { percent: { text: "50.0 %", value: 50 }, figures: ["7.8 GiB"] },
    });
    expect(section(report, "ARC status")?.value?.figures).toEqual(["HEALTHY"]);
    expect(section(report, "ARC hash breakdown")?.rows).toHaveLength(4);
    expect(section(report, "Tunables")?.rows[0]).toMatchObject({
      kind: "pair",
      label: "dbuf_cache_hiwater_pct",
      value: { figures: ["10"] },
    });
    // A line on its own after a blank line is text in a section of its own.
    expect(
      report.sections.some((s) =>
        s.rows.some(
          (r) =>
            r.kind === "text" &&
            r.text === "L2ARC not detected, skipping section",
        ),
      ),
    ).toBe(true);
  });

  it.each([
    ["\n", "\n"],
    ["\r\n", "\r\n"],
    ["\n\r (as the ZFS plugin joins its lines)", "\n\r"],
    ["\r", "\r"],
  ])("reads the same report with %s line ends", (_name, end) => {
    const plain = parseTextReport(ARC_SUMMARY_TEXT);
    expect(parseTextReport(ARC_SUMMARY_TEXT.split("\n").join(end))).toEqual(
      plain,
    );
  });

  it("nests rows by their indent", () => {
    const text = [
      "Database information",
      "--------------------",
      "  Directory: /var/lib/clamav",
      "  Files:",
      "      daily.cld: version 27500",
      "          sigs: 2071038",
      "      main.cvd: version 62",
      "  Total: 8718551",
      "",
      "Status:",
      "\tUp:  yes",
      "\tLoad:  23 %",
    ].join("\n");
    const report = parseTextReport(text);
    expect(report?.sections.map((s) => s.title)).toEqual([
      "Database information",
      "Status",
    ]);
    expect(
      section(
        report as { sections: ReportSection[] },
        "Database information",
      )?.rows.map((r) => [r.kind, r.depth]),
    ).toEqual([
      ["pair", 0],
      ["label", 0],
      ["pair", 1],
      ["pair", 2],
      ["pair", 1],
      ["pair", 0],
    ]);
    expect(
      section(report as { sections: ReportSection[] }, "Status")?.rows[1],
    ).toEqual({
      kind: "pair",
      depth: 0,
      label: "Load",
      value: { percent: { text: "23 %", value: 23 }, figures: [] },
    });
  });

  it("puts rows as far left as their underlined heading at the top", () => {
    const text = [
      "Checking configuration files in /etc/clamav",
      "",
      "Config file: clamd.conf",
      "-----------------------",
      'LogFile = "/var/log/clamav/clamav.log"',
      'MaxThreads = "12"',
      "",
      "Database information",
      "--------------------",
      "Database directory: /var/lib/clamav",
      "main.cvd: version 62, sigs: 6647427",
    ].join("\n");
    const report = parseTextReport(text);
    expect(report?.sections.map((s) => s.title)).toEqual([
      null,
      "Config file: clamd.conf",
      "Database information",
    ]);
    expect(report?.sections[0]?.rows).toEqual([
      {
        kind: "text",
        depth: 0,
        text: "Checking configuration files in /etc/clamav",
      },
    ]);
    expect(report?.sections[2]?.rows.map((r) => r.depth)).toEqual([0, 0]);
  });

  it("takes a title between rules and an ALL-CAPS line as headings", () => {
    const text = [
      "----------- SCAN SUMMARY -----------",
      "Infected files: 0",
      "Scanned files: 412",
      "",
      "ENGINE",
      "Version:  1.4.1",
      "Signatures:  8718551",
    ].join("\n");
    expect(parseTextReport(text)?.sections.map((s) => s.title)).toEqual([
      "SCAN SUMMARY",
      "ENGINE",
    ]);
  });

  it.each([
    ["empty text", ""],
    ["blank lines", "\n\n   \n"],
    [
      "one section of values",
      "battery.charge: 100\nups.load: 23\nups.status: OL\nups.temperature: 29.5\ninput.voltage: 231.0",
    ],
    [
      "a log that is mostly sentences",
      [
        "Currently logged in users:",
        "standalone FTP daemon [1042], up for 2 days,  3 hrs 14 min",
        "  1201 alex     [ 0m 42s]  0m 3s idle",
        "      client: 192.0.2.24 [192.0.2.24]",
        "  1207 sam      [ 5m 10s]  STOR holiday.mp4",
        "Ban statistics:",
        "Banned Hosts:",
        "  192.0.2.77",
        "Some words here and there.",
        "More words follow on this line.",
      ].join("\n"),
    ],
    ["two headings and too few values", "First:\n  a: 1\nSecond:\n  b: 2"],
  ])("gives null for %s", (_name, text) => {
    expect(parseTextReport(text)).toBeNull();
  });

  it("keeps markup and control characters as the text they are", () => {
    const hostile = [
      "Report:",
      '    <img src=x onerror="alert(1)">:  <script>x</script>',
      `    ${["java", "script:alert(1)"].join("")}  \u202Egnp.exe`,
      "    name:  one",
      "Other:",
      "    a:  1",
      "    b:  2",
    ].join("\n");
    const report = parseTextReport(hostile);
    const rows = report?.sections[0]?.rows ?? [];
    expect(rows[0]).toMatchObject({
      label: '<img src=x onerror="alert(1)">',
      value: { figures: ["<script>x</script>"] },
    });
    expect(rows[1]).toMatchObject({
      label: ["java", "script:alert(1)"].join(""),
      // The bidirectional override goes, as in the terminal block.
      value: { figures: ["gnp.exe"] },
    });
  });

  it("drops what a terminal would interpret before reading the lines", () => {
    const coloured = [
      "Status:",
      "    state:  \u001b[32mONLINE\u001b[0m",
      "    pool:   tank\u0007",
      "    scan:   none requested",
      "Other:",
      "    a:  1",
      "    b:  2",
    ].join("\n");
    const rows = parseTextReport(coloured)?.sections[0]?.rows ?? [];
    expect(
      rows.map((r) => (r.kind === "pair" ? r.value.figures : null)),
    ).toEqual([["ONLINE"], ["tank"], ["none requested"]]);
  });
});
