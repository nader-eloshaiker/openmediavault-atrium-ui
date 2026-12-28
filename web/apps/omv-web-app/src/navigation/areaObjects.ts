// SPDX-License-Identifier: GPL-3.0-or-later
// The objects of the two storage areas in the index (owner, 2026-12-29: moving between pools was
// "laborious"): the ZFS pools under "ZFS", the RAID arrays under "RAID", by name, while the reader is
// in that area. Read from the rows the list pages already read; this file only names and orders
// them, and says which one the page shown is on. A name is the reader's own: shown as text (UI-2),
// and only a name that passes its address rule becomes a link (UI-4).
import type { MdArray, ZfsObject } from "@atrium-ui/react-api-omv/generated";
import { arrayAddress } from "../raid/raidModel.ts";
import { isPoolAddress, pools } from "../zfs/zfsModel.ts";

/** By name, a number in it read as a number: md2 before md10. */
const byName = new Intl.Collator("en", { numeric: true }).compare;

/** The pools of Zfs.listPools's rows that have a page, by name. */
export function poolNames(rows: readonly ZfsObject[] | undefined): string[] {
  return rows === undefined
    ? []
    : pools(rows)
        .map((r) => r.path)
        .filter(isPoolAddress)
        .sort(byName);
}

/** The arrays of MdMgmt.enumerateDevices's rows that have a page ("md0"), by name. */
export function arrayNames(rows: readonly MdArray[] | undefined): string[] {
  return (rows ?? [])
    .map(arrayAddress)
    .filter((a): a is string => a !== null)
    .sort(byName);
}

/** The checked parameters of the page shown that name a storage object (routing/routeParams.ts). */
export interface ObjectParams {
  pool?: unknown;
  array?: unknown;
  _splat?: unknown;
}

/**
 * The pool the page shown is on: its own page and every page under it (its file systems and volumes,
 * the add and replace forms). Null elsewhere, and for an address that failed its check.
 */
export function poolHere(
  pathname: string,
  params: ObjectParams,
): string | null {
  if (pathname.startsWith("/storage/zfs/pools/")) {
    return typeof params.pool === "string" && params.pool !== ""
      ? params.pool
      : null;
  }
  if (
    pathname.startsWith("/storage/zfs/fs/") ||
    pathname.startsWith("/storage/zfs/volumes/")
  ) {
    const pool =
      typeof params._splat === "string" ? params._splat.split("/")[0] : "";
    return pool !== undefined && isPoolAddress(pool) ? pool : null;
  }
  return null;
}

/** The array the page shown is on: its own page and its "Add a disk" form. */
export function arrayHere(
  pathname: string,
  params: ObjectParams,
): string | null {
  return pathname.startsWith("/storage/md/") &&
    typeof params.array === "string" &&
    params.array !== ""
    ? params.array
    : null;
}
