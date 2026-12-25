// SPDX-License-Identifier: GPL-3.0-or-later
// The address schemas (UI-4): each route's parameters through its valibot schema, as the router reads
// an address. Bad, missing, too long and encoded values never throw; they select nothing.
import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";
import { isDiskName } from "../disks/diskWords.ts";
import { createAppRouter } from "../router.ts";
import { createSessionStore } from "../session/sessionStore.ts";
import { isFsAddress, isPoolAddress } from "../zfs/zfsModel.ts";
import {
  MAX_PARAM_LENGTH,
  objectParam,
  routeParams,
  segmentParam,
} from "./routeParams.ts";

const UUID = "0f4c3b8e-2c1d-4a8e-9b1f-1a2b3c4d5e6f";

describe("routeParams", () => {
  const disk = routeParams({ disk: objectParam(isDiskName) });
  const fs = routeParams({ _splat: segmentParam(isFsAddress) });

  it.each([
    { name: "a disk's name", raw: "sda", expected: "sda" },
    { name: "a slash (decoded %2F)", raw: "sd/a", expected: null },
    { name: "a percent sign (double encoding)", raw: "sd%61", expected: null },
    { name: "an empty value", raw: "", expected: null },
    { name: "a parent folder", raw: "..", expected: null },
    { name: "markup", raw: "<img src=x>", expected: null },
    { name: "too long", raw: `s${"a".repeat(40)}`, expected: null },
  ])("an object parameter: $name", ({ raw, expected }) => {
    expect(disk.parse({ disk: raw })).toEqual({ disk: expected });
  });

  it("a missing parameter is null, and anything else in the address is dropped", () => {
    expect(disk.parse({} as Record<string, string>)).toEqual({ disk: null });
    expect(disk.parse({ disk: "sdb", service: "Rpc", method: "x" })).toEqual({
      disk: "sdb",
    });
  });

  it("never reads past its own length cap, whatever the name's rule allows", () => {
    const any = routeParams({ value: segmentParam(() => true) });
    expect(
      any.parse({ value: "a".repeat(MAX_PARAM_LENGTH) }).value,
    ).toHaveLength(MAX_PARAM_LENGTH);
    expect(any.parse({ value: "a".repeat(MAX_PARAM_LENGTH + 1) })).toEqual({
      value: "",
    });
  });

  it("writes null back as an empty segment for links", () => {
    expect(disk.stringify({ disk: null })).toEqual({ disk: "" });
    expect(disk.stringify({ disk: "sdc" })).toEqual({ disk: "sdc" });
  });

  // The ZFS names of slice 20: a space is a name character, "%" and "/" in a pool never are.
  it.each([
    { raw: "tank", pool: "tank", fs: "tank" },
    { raw: "my pool", pool: "my pool", fs: "my pool" },
    { raw: "tank/media", pool: null, fs: "tank/media" },
    { raw: "tank/my media/2026", pool: null, fs: "tank/my media/2026" },
    { raw: "tank/../etc", pool: null, fs: "" },
    { raw: "tank/.hidden", pool: null, fs: "" },
    { raw: "tank/ lead", pool: null, fs: "" },
    { raw: "tank%2Fmedia", pool: null, fs: "" },
    { raw: "1tank", pool: null, fs: "" },
    { raw: "tank/", pool: null, fs: "" },
    { raw: `t${"a".repeat(255)}`, pool: null, fs: "" },
    {
      raw: ["tank", ...Array.from({ length: 51 }, () => "a")].join("/"),
      pool: null,
      fs: "",
    },
  ])("a ZFS name: $raw", ({ raw, pool, fs: expectedFs }) => {
    const poolParams = routeParams({ pool: objectParam(isPoolAddress) });
    expect(poolParams.parse({ pool: raw })).toEqual({ pool });
    expect(fs.parse({ _splat: raw })).toEqual({ _splat: expectedFs });
  });
});

describe("the routes read their address through the schemas", () => {
  const router = createAppRouter({
    queryClient: new QueryClient(),
    session: createSessionStore(),
  });
  /** The checked parameters of the deepest route an address matches. */
  const paramsOf = (href: string) => {
    const matches = router.matchRoutes(href);
    return matches[matches.length - 1]?.params as Record<string, unknown>;
  };

  it.each([
    ["/storage/disks/sda", { disk: "sda" }],
    ["/storage/disks/sd%2Fa", { disk: null }],
    ["/storage/disks/%3Cb%3E", { disk: null }],
    [`/storage/shared-folders/${UUID}`, { folder: UUID }],
    ["/storage/shared-folders/not-a-uuid", { folder: null }],
    ["/storage/md/md0", { array: "md0" }],
    ["/storage/md/md0x", { array: null }],
    ["/storage/zfs/pools/my%20pool", { pool: "my pool" }],
    ["/storage/zfs/pools/my%25pool", { pool: null }],
    ["/storage/zfs/fs/tank/media", { _splat: "tank/media" }],
    ["/storage/zfs/fs/tank/..", { _splat: "" }],
    [`/system/cron/${UUID}`, { uuid: UUID }],
    ["/system/cron/x", { uuid: null }],
    [`/services/rsync/jobs/${UUID}`, { job: UUID }],
    ["/usermgmt/users/admin", { name: "admin" }],
    ["/usermgmt/users/a%2Fb", { name: null }],
    ["/usermgmt/groups/users", { group: "users" }],
    ["/network/interfaces/eth0", { iface: "eth0" }],
    ["/network/interfaces/..", { iface: null }],
  ])("%s", (href, expected) => {
    expect(paramsOf(href)).toMatchObject(expected);
  });

  it("checks a plugin page's segments as the index writes them", () => {
    expect(paramsOf("/add-ons/ftp/shares")).toMatchObject({
      plugin: "ftp",
      page: "shares",
    });
    expect(paramsOf("/add-ons/FTP/shares")).toMatchObject({ plugin: "" });
    expect(paramsOf(`/add-ons/ftp/share/${UUID}`)).toMatchObject({
      item: UUID,
    });
    expect(paramsOf("/add-ons/ftp/share/..%2F..")).toMatchObject({ item: "" });
    expect(paramsOf("/add-ons/ftp/page-setup")).toMatchObject({
      plugin: "ftp",
    });
  });

  it("checks the menu's two segments before the table is read", () => {
    expect(paramsOf("/storage/Smart%20X")).toMatchObject({
      group: "storage",
      item: "",
    });
  });
});
