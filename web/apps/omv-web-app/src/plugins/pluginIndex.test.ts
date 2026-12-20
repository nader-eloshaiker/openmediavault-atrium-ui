// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import { PLUGIN_INDEX as index } from "../mocks/pluginScenarios.ts";
import { confirmationOf } from "./confirmModel.ts";
import {
  childEntries,
  classicHref,
  elsewhereEntries,
  findPage,
  findPlugin,
  itemFits,
  pluginGroupOf,
  pluginNav,
  topEntries,
} from "./pluginIndex.ts";
import { rowNameOf, sortRows, storeParams } from "./tableModel.ts";

const ftp = findPlugin(index, "ftp");
const UUID = "0f4c3b8e-2c1d-4a8e-9b1f-1a2b3c4d5e6f";

describe("the plugin routes", () => {
  it("select only pages of the index that open here", () => {
    expect(findPage(ftp, "shares")?.kind).toBe("table");
    expect(findPage(ftp, "nope")).toBeUndefined();
    expect(findPage(findPlugin(index, "clamav"), "scans")).toBeUndefined();
    expect(findPlugin(index, "unknown")).toBeUndefined();
  });

  it("never look up a segment that is not an id", () => {
    expect(findPlugin(index, "../ftp")).toBeUndefined();
    expect(findPlugin(index, "FTP")).toBeUndefined();
    expect(findPage(ftp, "shares/x")).toBeUndefined();
    expect(findPage(ftp, "constructor")).toBeUndefined();
  });

  it("let the item fill only the page's one parameter, a uuid as a uuid", () => {
    const edit = findPage(ftp, "shares-edit");
    const list = findPage(ftp, "shares");
    expect(edit && itemFits(edit, UUID)).toBe(true);
    expect(edit && itemFits(edit, "not-a-uuid")).toBe(false);
    expect(edit && itemFits(edit, undefined)).toBe(false);
    expect(list && itemFits(list, UUID)).toBe(false);
    expect(list && itemFits(list, undefined)).toBe(true);
  });

  it("give a classic address only as a literal path", () => {
    expect(classicHref("/services/ftp/shares")).toBe("/#/services/ftp/shares");
    expect(classicHref("//elsewhere.example")).toBeNull();
    expect(classicHref("https://elsewhere.example")).toBeNull();
    expect(classicHref("/a?b=1")).toBeNull();
    expect(classicHref(null)).toBeNull();
  });
});

describe("the plugin menu", () => {
  it("puts each plugin's top entry in its group, for the roles it names", () => {
    const nav = pluginNav(index, "admin");
    expect(nav.map((n) => `${n.group}:${n.plugin}/${n.page}`)).toEqual(
      expect.arrayContaining([
        "services:ftp/home",
        "diagnostics:ftp/diagnostics-services-ftp",
        "services:usbbackup/home",
        "services:clamav/home",
      ]),
    );
    expect(pluginNav(index, "user")).toEqual([]);
  });

  it("lists the pages under the plugin's home in their order", () => {
    const top = ftp && topEntries(ftp).find((m) => m.path === "services.ftp");
    expect(ftp && top && childEntries(ftp, top).map((m) => m.text)).toEqual([
      "Settings",
      "SSL/TLS Settings",
      "Ban Rules",
      "Shares",
    ]);
    expect(ftp && top && elsewhereEntries(ftp, top).map((m) => m.path)).toEqual(
      ["diagnostics.services.ftp"],
    );
  });

  it("places a plugin page in its menu group, an add page with its list", () => {
    expect(pluginGroupOf(index, "/add-ons/ftp/shares-create")).toBe("services");
    expect(pluginGroupOf(index, "/add-ons/ftp/diagnostics-services-ftp")).toBe(
      "diagnostics",
    );
    expect(pluginGroupOf(index, "/add-ons/ftp/nope")).toBeNull();
    expect(pluginGroupOf(index, "/add-ons")).toBeNull();
  });
});

describe("the plugin tables and confirmations", () => {
  const shares = findPage(ftp, "shares");
  const config = shares?.config as Parameters<typeof rowNameOf>[0];

  it("read every row of a list call and order them on the page", () => {
    expect(
      storeParams(config.store, ftp?.calls["FTP.getShareList"], config.sorters),
    ).toEqual({
      start: 0,
      limit: null,
      sortfield: "sharedfoldername",
      sortdir: "asc",
    });
    expect(
      sortRows([{ n: "b" }, { n: "A" }, { n: "c10" }, { n: "c9" }], {
        prop: "n",
        dir: "asc",
      }).map((r) => r.n),
    ).toEqual(["A", "b", "c9", "c10"]);
  });

  it("name a row by the plugin's own template", () => {
    expect(rowNameOf(config, { sharedfoldername: "media" })).toBe("media");
  });

  it("confirm settings removal plainly and data removal by the typed name", () => {
    const share = confirmationOf(
      ftp?.calls["FTP.deleteShare"],
      undefined,
      { sharedfoldername: "media" },
      "media",
      "FTP",
    );
    expect(share).toMatchObject({
      kind: "plain",
      object: "media",
      lost: "Only its settings are removed.",
    });
    const usb = findPlugin(index, "usbbackup");
    const job = confirmationOf(
      usb?.calls["UsbBackup.delete"],
      undefined,
      { sharedfoldername: "photos" },
      "photos",
      "USB Backup",
    );
    expect(job).toMatchObject({ kind: "typed", typeName: "photos" });
    const noRow = confirmationOf(
      usb?.calls["UsbBackup.execute"],
      undefined,
      null,
      "",
      "USB Backup",
    );
    expect(noRow).toMatchObject({ kind: "typed", typeName: "USB Backup" });
    expect(
      confirmationOf(ftp?.calls["FTP.setShare"], undefined, null, "", "FTP"),
    ).toEqual({ kind: "none" });
  });
});
