// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import { isoDay, reportFileName, reportLines } from "./reportFile.ts";

const DAY = new Date(2026, 11, 8, 23, 59);

describe("reportFileName", () => {
  it.each([
    { host: "nas", want: "omv-report-nas-2026-12-08.txt" },
    {
      host: "NAS.example.org",
      want: "omv-report-nas.example.org-2026-12-08.txt",
    },
    { host: "my nas/../x", want: "omv-report-my-nas-..-x-2026-12-08.txt" },
    { host: "-.nas.-", want: "omv-report-nas-2026-12-08.txt" },
    { host: "", want: "omv-report-2026-12-08.txt" },
    { host: "***", want: "omv-report-2026-12-08.txt" },
    { host: undefined, want: "omv-report-2026-12-08.txt" },
  ])("names the file for the host $host", ({ host, want }) => {
    expect(reportFileName(host, DAY)).toBe(want);
  });

  it("uses the local date with two-digit month and day", () => {
    expect(isoDay(new Date(2027, 0, 5, 0, 1))).toBe("2027-01-05");
  });
});

describe("reportLines", () => {
  it.each([
    { text: "a\nb", want: ["a", "b"] },
    { text: "a\nb\n", want: ["a", "b"] },
    { text: "a\n\nb", want: ["a", "", "b"] },
    { text: "", want: [""] },
  ])("splits $text", ({ text, want }) => {
    expect(reportLines(text)).toEqual(want);
  });
});
