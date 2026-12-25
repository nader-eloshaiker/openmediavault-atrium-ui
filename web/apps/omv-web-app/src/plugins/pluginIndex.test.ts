// SPDX-License-Identifier: GPL-3.0-or-later
import type {
  PluginIndexPage,
  PluginIndexPlugin,
} from "@atrium-ui/react-api-omv/generated";
import { QueryClient } from "@tanstack/react-query";
import * as v from "valibot";
import { describe, expect, it } from "vitest";
import { PLUGIN_INDEX as index } from "../mocks/pluginScenarios.ts";
import { createAppRouter } from "../router.ts";
import { isOwnPage } from "../session/ownPage.ts";
import { createSessionStore } from "../session/sessionStore.ts";
import { confirmationOf } from "./confirmModel.ts";
import {
  childEntries,
  classicHref,
  elsewhereEntries,
  findPage,
  findPlugin,
  itemFits,
  linkStands,
  linkTarget,
  PageQuerySchema,
  placeOf,
  pluginGroupOf,
  pluginNav,
  queryFits,
  sectionOf,
  sectionPagesOf,
  topEntries,
} from "./pluginIndex.ts";
import { rowNameOf, sortRows, storeParams } from "./tableModel.ts";

const ftp = findPlugin(index, "ftp");
const router = createAppRouter({
  queryClient: new QueryClient(),
  session: createSessionStore(),
});
const ownPage = (href: string) => isOwnPage(router, href);
const path = (...p: (string | number)[]) => ({
  template: [{ out: { path: p } }],
});
const UUID = "0f4c3b8e-2c1d-4a8e-9b1f-1a2b3c4d5e6f";

describe("the plugin routes", () => {
  it("select only pages of the index that open here", () => {
    expect(findPage(ftp, "shares")?.kind).toBe("table");
    expect(findPage(ftp, "nope")).toBeUndefined();
    expect(findPage(findPlugin(index, "k8s"), "settings")).toBeUndefined();
    expect(findPlugin(index, "unknown")).toBeUndefined();
  });

  it("leave out a plugin page that makes a call of the built contract (owner, 2026-12-24)", () => {
    const zfs = findPlugin(index, "zfs");
    // The ZFS plugin's jobs, reports and settings make only its own calls.
    for (const slug of [
      "arcstats",
      "scrubjobs",
      "snapshotjobs-create",
      "settings",
    ]) {
      expect(findPage(zfs, slug)?.slug).toBe(slug);
    }
    // Its pool pages make calls the contract has (zfs.addPool, zfs.deviceReplace, ...).
    for (const slug of [
      "pools-create",
      "pools-device-replace",
      "pools-device-offline",
      "pools-expand",
      "pools-add-vdev",
      "pools-device-attach",
      "pools-device-detach",
    ]) {
      expect(findPage(zfs, slug)).toBeUndefined();
    }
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

describe("the values of a page's address query", () => {
  // A page that shows one object of a namespace: the address carries the namespace, and the page
  // holds the kind, which every link to it gives as the same literal.
  const describePage: PluginIndexPage = {
    slug: "resources-describe",
    component: "omv-services-delta-describe-text-page",
    classicUrl: null,
    title: "Describe",
    kind: "text",
    param: "name",
    query: ["namespace"],
    fixed: { kind: "thing" },
    opensHere: true,
    roles: ["admin"],
    from: {},
    config: { get: { call: "Delta.describe", params: {} } },
  };
  const delta: PluginIndexPlugin = {
    ...(ftp as PluginIndexPlugin),
    id: "delta",
    pages: [describePage],
    menu: [],
  };
  it("keeps only names with a name or a number as their value", () => {
    expect(
      v.parse(PageQuerySchema, {
        namespace: "default",
        n: 1,
        "bad name": "x",
        obj: { a: 1 },
        list: ["a"],
        nan: Number.NaN,
        on: true,
      }),
    ).toEqual({ namespace: "default", n: "1" });
  });

  it("never refuses a query: anything that is not an object reads as none", () => {
    expect(v.parse(PageQuerySchema, "?namespace=default")).toEqual({});
    expect(v.parse(PageQuerySchema, null)).toEqual({});
    expect(v.parse(PageQuerySchema, {})).toEqual({});
  });

  it("drops a name longer than 64 characters or starting with a digit", () => {
    expect(
      v.parse(PageQuerySchema, {
        [`a${"b".repeat(64)}`]: "x",
        "1a": "x",
      }),
    ).toEqual({});
  });

  it("opens no page for a query the index does not name, such as an address to go to", () => {
    const query = v.parse(PageQuerySchema, {
      namespace: "default",
      go: "https://example.org/",
    });
    expect(queryFits(describePage, query)).toBe(false);
  });

  it("fits a page only with exactly the values the index names, each a name", () => {
    expect(queryFits(describePage, { namespace: "default" })).toBe(true);
    expect(queryFits(describePage, {})).toBe(false);
    expect(queryFits(describePage, { namespace: "../x" })).toBe(false);
    expect(queryFits(describePage, { namespace: "a/b" })).toBe(false);
    expect(
      queryFits(describePage, { namespace: "default", kind: "secret" }),
    ).toBe(false);
    const list = findPage(ftp, "shares");
    expect(list && queryFits(list, {})).toBe(true);
    expect(list && queryFits(list, { a: "b" })).toBe(false);
  });

  it("gives the templates the address's values, and the page's own that no address changes", () => {
    const place = placeOf(delta, describePage, "web", { namespace: "default" });
    expect(place.scope._routeQueryParams).toEqual({
      namespace: "default",
      kind: "thing",
    });
    expect(place.scope._routeParams).toEqual({ name: "web" });
  });

  it("follows a link with the row's values, and nowhere when one does not fit", () => {
    const link = {
      page: "resources-describe",
      item: path("_selected", 0, "name"),
      query: { namespace: path("_selected", 0, "namespace") },
    };
    expect(
      linkTarget(
        delta,
        link,
        { _selected: [{ name: "web", namespace: "default" }] },
        ownPage,
      ),
    ).toEqual({
      kind: "page",
      page: "resources-describe",
      item: "web",
      query: { namespace: "default" },
    });
    expect(
      linkTarget(
        delta,
        link,
        { _selected: [{ name: "web", namespace: "" }] },
        ownPage,
      ),
    ).toBeNull();
    expect(
      linkTarget(
        delta,
        link,
        { _selected: [{ name: "web", namespace: "a/b" }] },
        ownPage,
      ),
    ).toBeNull();
  });
});

describe("links to the interface's own pages (UI-3)", () => {
  const plugin = findPlugin(index, "ftp") as PluginIndexPlugin;

  it("opens a core page that the route tree knows", () => {
    expect(
      linkTarget(plugin, { core: "/system/workbench" }, {}, ownPage),
    ).toEqual({ kind: "core", href: "/system/workbench" });
    expect(linkTarget(plugin, { core: "/" }, {}, ownPage)).toEqual({
      kind: "core",
      href: "/",
    });
  });

  it("fills a route's one value with the row's, checked as a route parameter is", () => {
    const link = {
      core: "/usermgmt/users/$name",
      item: path("_selected", 0, "name"),
    };
    expect(
      linkTarget(plugin, link, { _selected: [{ name: "alex" }] }, ownPage),
    ).toEqual({ kind: "core", href: "/usermgmt/users/alex" });
    for (const name of ["", "../sign-in", "a/b", "x?y=1", "//evil.example"]) {
      expect(
        linkTarget(plugin, link, { _selected: [{ name }] }, ownPage),
      ).toBeNull();
    }
  });

  it("drops a link the route tree does not know, and never builds another address", () => {
    for (const core of [
      "/account",
      "/no/such/page",
      "/sign-in",
      "//evil.example",
      "https://evil.example/",
      "/system/workbench?x=1",
      "/system/workbench#top",
      "/storage/disks/..",
    ]) {
      expect(linkTarget(plugin, { core }, {}, ownPage)).toBeNull();
      expect(linkStands({ core }, ownPage)).toBe(false);
    }
    // A value for a route that takes none, or none for one that does.
    expect(
      linkTarget(plugin, { core: "/system/workbench", item: "x" }, {}, ownPage),
    ).toBeNull();
    expect(
      linkTarget(plugin, { core: "/usermgmt/users/$name" }, {}, ownPage),
    ).toBeNull();
  });

  it("lets a link stand when its route is known, whatever the row gives", () => {
    expect(linkStands({ core: "/usermgmt/users/$name" }, ownPage)).toBe(true);
    expect(linkStands({ core: "/system/workbench" }, ownPage)).toBe(true);
    expect(linkStands({ page: "home", item: null }, ownPage)).toBe(true);
    expect(linkStands({ core: "/system/workbench" }, () => false)).toBe(false);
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

describe("a plugin's own pages in the navigation", () => {
  const topOf = (id: string, path: string) => {
    const plugin = findPlugin(index, id);
    const top = plugin && topEntries(plugin).find((m) => m.path === path);
    if (plugin === undefined || top === undefined) {
      throw new Error(`no ${path} in the index`);
    }
    return { plugin, top };
  };

  it("lists the pages under the home that open here, in the menu's order", () => {
    const { plugin, top } = topOf("ftp", "services.ftp");
    expect(sectionPagesOf(plugin, top).map((p) => p.page)).toEqual([
      "settings",
      "tls-settings",
      "ban-rules",
      "shares",
    ]);
  });

  it("leaves out an entry that opens nowhere here", () => {
    const { plugin, top } = topOf("k8s", "services.k8s");
    const pages = sectionPagesOf(plugin, top).map((p) => p.text);
    expect(pages).toContain("Resources");
    expect(pages).not.toContain("Manifest");
    expect(pages).not.toContain("Settings");
  });

  it("finds the page a reader is in: the home, a page, its add and edit pages, a page under it", () => {
    const ftpTop = topOf("ftp", "services.ftp");
    expect(sectionOf(ftpTop.plugin, ftpTop.top, "home")).toBe("home");
    expect(sectionOf(ftpTop.plugin, ftpTop.top, "shares")).toBe("shares");
    expect(sectionOf(ftpTop.plugin, ftpTop.top, "shares-edit")).toBe("shares");
    expect(sectionOf(ftpTop.plugin, ftpTop.top, "ban-rules-create")).toBe(
      "ban-rules",
    );
    const k8s = topOf("k8s", "services.k8s");
    expect(sectionOf(k8s.plugin, k8s.top, "resources-pod")).toBe("resources");
    expect(sectionOf(k8s.plugin, k8s.top, "resources-pod-logs")).toBe(
      "resources",
    );
  });

  it("finds no page of the home for a page under another top entry", () => {
    const { plugin, top } = topOf("ftp", "services.ftp");
    expect(sectionOf(plugin, top, "diagnostics-services-ftp")).toBeNull();
    expect(sectionOf(plugin, top, "nope")).toBeNull();
  });
});

describe("the plugin tables and confirmations", () => {
  const shares = findPage(ftp, "shares");
  const config = shares?.config as Parameters<typeof rowNameOf>[0];

  it("read every row of a list call and order them on the page", () => {
    expect(
      storeParams(config.store, ftp?.calls["FTP.getShareList"], config.sorters),
    ).toEqual({
      // What the classic datatable page sends: every row (slice 16).
      start: 0,
      limit: -1,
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
