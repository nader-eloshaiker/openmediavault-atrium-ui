// SPDX-License-Identifier: GPL-3.0-or-later
// The reads that run smartctl and can wake a sleeping disk, and the one kind of them a page may make
// without a press: a disk's kind (useDriveKinds, journal 2026-11-27 and 2026-11-28), read once for a
// disk that DiskMgmt.getList reports awake, so the drawings show the right drive. Anything else, or a
// second read of the same disk, is a waking read the reader did not ask for.
import { expect } from "@playwright/test";
import type { RpcMock } from "./rpcMock.ts";

export const WAKING = new Set([
  "Smart.getListBg",
  "Smart.getInformation",
  "Smart.getAttributes",
  "Smart.getSelfTestLogs",
  "Smart.getExtendedInformation",
  "Smart.executeScheduledTest",
  "Smart.enumerateDevices",
  "Smart.enumerateMonitoredDevices",
]);

const deviceOf = (params: unknown): string =>
  typeof params === "object" &&
  params !== null &&
  typeof (params as { devicefile?: unknown }).devicefile === "string"
    ? (params as { devicefile: string }).devicefile
    : "";

/** The waking calls from request `from` on, as `Service.method`. */
export function wakingCalls(rpc: RpcMock, from = 0): string[] {
  return rpc.requests
    .slice(from)
    .map((r) => r.call)
    .filter((c) => WAKING.has(c));
}

/** Every waking read so far is a disk's kind: Smart.getInformation, at most once for each disk. */
export function expectOnlyKindReads(rpc: RpcMock, from = 0): void {
  const waking = rpc.requests.slice(from).filter((r) => WAKING.has(r.call));
  expect(
    waking.filter((r) => r.call !== "Smart.getInformation").map((r) => r.call),
    "no waking read but a disk's kind",
  ).toEqual([]);
  const disks = waking.map((r) => deviceOf(r.params));
  expect(
    disks.filter((d, i) => disks.indexOf(d) !== i),
    "each disk's kind is read once",
  ).toEqual([]);
}
