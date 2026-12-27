// SPDX-License-Identifier: GPL-3.0-or-later
// Plugin calls through the transport (plugin contracts, section 8; UI-4, UI-10): the index is read
// once with GET from its fixed path; a missing or invalid one means no plugin pages; a call is sent
// only when it is in the index, is not a picker's core call, and matches its request schema; the
// service and method come from the index; and a write is followed by OMV's pending changes.
import type {
  PluginIndex,
  PluginIndexCall,
  PluginIndexDashboardItem,
  PluginIndexPage,
} from "@atrium-ui/ts-api-omv";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from "vitest";
import { execGetOutput } from "../generated/omv/exec/exec.ts";
import {
  checkPluginIndex,
  forgetPluginIndex,
  itemMakesContractCall,
  loadPluginIndex,
  pageMakesContractCall,
  PLUGIN_INDEX_PATH,
  pluginCall,
  PluginCallRefused,
  pluginTaskReply,
} from "./plugins.ts";
import { onPendingChanges } from "./rpcClient.ts";

const UUID =
  "^[a-fA-F0-9]{8}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{12}$";

const call = (
  service: string,
  method: string,
  more: Partial<PluginIndexCall> = {},
): PluginIndexCall => ({
  service,
  method,
  role: "admin",
  readonly: method.startsWith("get"),
  task: false,
  destructive: null,
  request: { type: "object", additionalProperties: false, properties: {} },
  picker: null,
  usedBy: [],
  from: {},
  ...more,
});

const INDEX: PluginIndex = {
  format: 1,
  generator: "omv-atrium-ui-plugins 8.0.0",
  omvVersion: "8.6.2-1",
  plugins: [
    {
      id: "example",
      package: "openmediavault-example",
      version: "1.0.0",
      source: "generated",
      corrected: false,
      menu: [],
      pages: [],
      serviceStatus: null,
      calls: {
        "Example.getSettings": call("Example", "getSettings", {
          omit: ["secret"],
          int64: ["size"],
        }),
        "Example.setSettings": call("Example", "setSettings", {
          request: {
            type: "object",
            required: ["uuid", "enable"],
            properties: {
              uuid: { type: "string", pattern: UUID },
              enable: { type: "boolean" },
            },
          },
        }),
        "Example.execute": call("Example", "execute", { task: true }),
        "Example.getListBg": call("Example", "getListBg", {
          task: true,
          omit: ["data[].secret"],
          int64: ["data[].size"],
        }),
        "ShareMgmt.enumerateSharedFolders": call(
          "ShareMgmt",
          "enumerateSharedFolders",
          { picker: "sharedFolder" },
        ),
        "Config.applyChanges": call("Config", "applyChanges"),
        "config.applyChanges": call("config", "applyChanges"),
        "CONFIG.applyChanges": call("CONFIG", "applyChanges"),
        "zfs.getScrubJobList": call("zfs", "getScrubJobList"),
      },
    },
    {
      id: "zfs",
      package: "openmediavault-zfs",
      version: "8.1.7",
      source: "generated",
      corrected: false,
      menu: [],
      pages: [],
      serviceStatus: null,
      calls: {
        "zfs.getPoolStatus": call("zfs", "getPoolStatus"),
        "ZFS.GETPOOLSTATUS": call("ZFS", "GETPOOLSTATUS"),
        "zfs.getScrubJobList": call("zfs", "getScrubJobList"),
      },
    },
  ],
};

const server = setupServer();
const seen: {
  method: string;
  path: string;
  body: unknown;
  credentials: string;
}[] = [];
const replies = new Map<string, unknown>();

beforeAll(() => {
  server.listen({ onUnhandledFrame: "error" });
  server.events.on("request:start", async ({ request }) => {
    seen.push({
      method: request.method,
      path: new URL(request.url).pathname,
      credentials: request.credentials,
      body: request.method === "POST" ? await request.clone().json() : null,
    });
  });
});
beforeEach(() => {
  forgetPluginIndex();
  replies.clear();
  server.use(
    http.get(`*${PLUGIN_INDEX_PATH}`, () => HttpResponse.json(INDEX)),
    http.post("*/rpc.php", async ({ request }) => {
      const body = (await request.json()) as {
        service: string;
        method: string;
      };
      const key = `${body.service}.${body.method}`;
      return HttpResponse.json({
        response: replies.has(key) ? replies.get(key) : null,
        error: null,
      });
    }),
  );
});
afterEach(() => {
  server.resetHandlers();
  seen.length = 0;
});
afterAll(() => server.close());

const settle = () => new Promise((r) => setTimeout(r, 0));

describe("the plugin index", () => {
  it("is read once, with GET from its fixed path, same-origin (UI-10)", async () => {
    const first = await loadPluginIndex();
    const second = await loadPluginIndex();
    await settle();
    expect(first?.plugins[0]?.id).toBe("example");
    expect(second).toBe(first);
    expect(seen).toEqual([
      {
        method: "GET",
        path: "/ui/plugins/index.json",
        credentials: "same-origin",
        body: null,
      },
    ]);
  });

  it.each([
    ["missing", () => new HttpResponse(null, { status: 404 })],
    [
      "missing, as the nginx snippet answers it",
      () =>
        new HttpResponse("Not found\n", {
          status: 404,
          headers: { "Content-Type": "text/plain" },
        }),
    ],
    [
      "the interface's index.html",
      () =>
        new HttpResponse("<!doctype html><html></html>", {
          status: 200,
          headers: { "Content-Type": "text/html" },
        }),
    ],
    ["not JSON", () => new HttpResponse("<html>", { status: 200 })],
    ["another format", () => HttpResponse.json({ ...INDEX, format: 2 })],
    [
      "not the schema's shape",
      () => HttpResponse.json({ ...INDEX, plugins: [{ id: "x" }] }),
    ],
  ])("means no plugin pages when it is %s", async (_name, reply) => {
    server.use(http.get(`*${PLUGIN_INDEX_PATH}`, reply));
    expect(await loadPluginIndex()).toBeNull();
  });

  it("passes the index the slice-1 tool writes as it is", () => {
    expect(checkPluginIndex(INDEX)).toBe(true);
  });
});

describe("plugin calls", () => {
  it("sends the service and method the index gives, with the parameters", async () => {
    replies.set("Example.setSettings", { ok: true });
    const params = {
      uuid: "fa4b1c66-ef79-11e5-87a0-0002b3a176b4",
      enable: true,
    };
    await expect(
      pluginCall("example", "Example.setSettings", params),
    ).resolves.toEqual({
      ok: true,
    });
    await settle();
    expect(seen.at(-1)).toEqual({
      method: "POST",
      path: "/rpc.php",
      credentials: "same-origin",
      body: { service: "Example", method: "setSettings", params },
    });
  });

  it.each([
    ["a plugin not in the index", "other", "Example.getSettings", "notInIndex"],
    [
      "a call not in the index",
      "example",
      "Example.deleteEverything",
      "notInIndex",
    ],
    ["an inherited name", "example", "toString", "notInIndex"],
    [
      "a picker's core call",
      "example",
      "ShareMgmt.enumerateSharedFolders",
      "picker",
    ],
    [
      "a service of the built contract",
      "example",
      "Config.applyChanges",
      "core",
    ],
    // OMV finds a service whatever its case, so another case is the same service.
    [
      "a service of the built contract in lower case",
      "example",
      "config.applyChanges",
      "core",
    ],
    [
      "a service of the built contract in upper case",
      "example",
      "CONFIG.applyChanges",
      "core",
    ],
    // The plugin's own service: a call the contract has stays the contract's, in any case.
    [
      "a call of the built contract on the plugin's own service",
      "zfs",
      "zfs.getPoolStatus",
      "core",
    ],
    [
      "a call of the built contract in another case",
      "zfs",
      "ZFS.GETPOOLSTATUS",
      "core",
    ],
    [
      "another plugin's call to a service of the built contract",
      "example",
      "zfs.getScrubJobList",
      "core",
    ],
  ])(
    "refuses %s before sending anything (UI-4)",
    async (_name, plugin, key, refusal) => {
      const error = await pluginCall(plugin, key, {}).catch((e: unknown) => e);
      expect(error).toBeInstanceOf(PluginCallRefused);
      expect((error as PluginCallRefused).refusal).toBe(refusal);
      await settle();
      expect(seen.filter((s) => s.method === "POST")).toEqual([]);
    },
  );

  it("sends a call of the plugin's own service that the contract does not have", async () => {
    replies.set("zfs.getScrubJobList", { ok: true });
    await expect(pluginCall("zfs", "zfs.getScrubJobList", {})).resolves.toEqual(
      { ok: true },
    );
    await settle();
    expect(seen.at(-1)?.body).toEqual({
      service: "zfs",
      method: "getScrubJobList",
      params: {},
    });
  });

  it("refuses parameters that do not match the call's request schema", async () => {
    const error = await pluginCall("example", "Example.setSettings", {
      uuid: "not-a-uuid",
      enable: "yes",
    }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(PluginCallRefused);
    expect((error as PluginCallRefused).refusal).toBe("request");
    expect((error as PluginCallRefused).kind).toBe("rejected");
    expect((error as PluginCallRefused).problems).toEqual([
      "$.uuid: does not match the pattern",
      "$.enable: expected boolean, got string",
    ]);
    await settle();
    expect(seen.filter((s) => s.method === "POST")).toEqual([]);
  });

  it("drops the index's omitted fields and turns int64 fields into text (UI-6)", async () => {
    replies.set("Example.getSettings", {
      secret: "hunter2",
      size: 42,
      name: "a",
    });
    await expect(
      pluginCall("example", "Example.getSettings", {}),
    ).resolves.toEqual({
      size: "42",
      name: "a",
    });
  });

  it("reads OMV's pending changes again after a write, not after a read", async () => {
    let pending = 0;
    const off = onPendingChanges(() => pending++);
    replies.set("Example.getSettings", {});
    await pluginCall("example", "Example.getSettings", {});
    expect(pending).toBe(0);
    await pluginCall("example", "Example.setSettings", {
      uuid: "fa4b1c66-ef79-11e5-87a0-0002b3a176b4",
      enable: false,
    });
    expect(pending).toBe(1);
    off();
  });

  it("keeps the handle of a task it started, for the task helper only (UI-5)", async () => {
    replies.set("Example.execute", "/tmp/bgstatusexample");
    replies.set("Exec.getOutput", {
      filename: "/tmp/bgstatusexample",
      pos: 0,
      output: "",
      running: false,
      pendingOutput: false,
    });
    await expect(
      execGetOutput({ filename: "/tmp/bgstatusexample", pos: 0 }),
    ).rejects.toThrow(/only with a handle/);
    const handle = await pluginCall<string>("example", "Example.execute", {});
    expect(handle).toBe("/tmp/bgstatusexample");
    await expect(
      execGetOutput({ filename: handle, pos: 0 }),
    ).resolves.toMatchObject({
      running: false,
    });
  });

  it("reads a list a background task wrote as its output, with the index's fixes (UI-6)", async () => {
    await expect(
      pluginTaskReply(
        "example",
        "Example.getListBg",
        JSON.stringify({
          total: 1,
          data: [{ name: "a", size: 42, secret: "hunter2" }],
        }),
      ),
    ).resolves.toEqual({ total: 1, data: [{ name: "a", size: "42" }] });
    await expect(
      pluginTaskReply("example", "Example.getListBg", "plain words\n"),
    ).resolves.toBe("plain words\n");
    await expect(
      pluginTaskReply("example", "Example.notThere", "{}"),
    ).rejects.toBeInstanceOf(PluginCallRefused);
  });
});

describe("pageMakesContractCall", () => {
  const zfs = INDEX.plugins[1] as PluginIndex["plugins"][number];
  const page = (config: unknown) =>
    ({ slug: "p", opensHere: true, config }) as unknown as PluginIndexPage;

  it("is true for a page that makes a call of the built contract, in any case", () => {
    expect(
      pageMakesContractCall(
        zfs,
        page({ fields: [{ options: { call: "zfs.getPoolStatus" } }] }),
      ),
    ).toBe(true);
    expect(
      pageMakesContractCall(zfs, page({ store: { get: "ZFS.GETPOOLSTATUS" } })),
    ).toBe(true);
  });

  it("is false for the plugin's own calls, a picker's call and a longer name", () => {
    expect(
      pageMakesContractCall(
        zfs,
        page({ store: { get: "zfs.getScrubJobList" } }),
      ),
    ).toBe(false);
    const example = INDEX.plugins[0] as PluginIndex["plugins"][number];
    expect(
      pageMakesContractCall(
        example,
        page({
          fields: [{ options: { call: "ShareMgmt.enumerateSharedFolders" } }],
        }),
      ),
    ).toBe(false);
    expect(
      pageMakesContractCall(zfs, page({ text: "zfs.getPoolStatusLater" })),
    ).toBe(false);
    expect(pageMakesContractCall(zfs, page(undefined))).toBe(false);
  });
});

describe("itemMakesContractCall", () => {
  const zfs = INDEX.plugins[1] as PluginIndex["plugins"][number];
  const item = (call: string) =>
    ({
      id: "d66db954-5d68-4fb6-889b-cfbbd3632ffd",
      kind: "table",
      config: { store: { call, params: {} } },
    }) as unknown as PluginIndexDashboardItem;

  it("is true for an item that reads a call of the built contract", () => {
    expect(itemMakesContractCall(zfs, item("zfs.getPoolStatus"))).toBe(true);
  });

  it("is false for an item that reads the plugin's own call", () => {
    expect(itemMakesContractCall(zfs, item("zfs.getScrubJobList"))).toBe(false);
  });
});
