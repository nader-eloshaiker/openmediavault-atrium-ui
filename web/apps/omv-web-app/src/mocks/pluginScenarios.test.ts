// SPDX-License-Identifier: GPL-3.0-or-later
// The mock backend of the plugin pages (pluginScenarios.ts): the committed index passes the
// transport's check, and the answers remember what is written, page and sort lists as OMV's
// rpc.common.getlist does, answer Exec only for the backup task's handle and Podman's, and leave a
// write's module pending. Podman reads its lists as background tasks and pulls an image as one.
// Kubernetes answers kubectl's lists, text and manifests, and its pages open in the index. Compose
// reads its lists in the background with its HTML columns, and a stop changes the file's status.
import { checkPluginIndex } from "@atrium-ui/react-api-omv/mocks";
import { describe, expect, it } from "vitest";
import {
  NEW_OBJECT_UUID,
  newPluginMockState,
  PLUGIN_INDEX,
  pluginAnswer,
  USB_BACKUP_HANDLE,
} from "./pluginScenarios.ts";

const ALL = {
  start: 0,
  limit: null,
  sortfield: null,
  sortdir: null,
  search: null,
};

const valueOf = (answer: ReturnType<typeof pluginAnswer>) => {
  expect(answer?.status).toBe(200);
  return (answer as { value: unknown }).value;
};

describe("the plugin mock", () => {
  it("serves an index that passes the transport's check", () => {
    expect(() => checkPluginIndex(PLUGIN_INDEX)).not.toThrow();
    expect(PLUGIN_INDEX.plugins.map((p) => p.id).sort()).toEqual([
      "clamav",
      "compose",
      "filebrowser",
      "ftp",
      "k8s",
      "nut",
      "podman",
      "qnap",
      "usbbackup",
      "wbprefs",
      "zfs",
    ]);
  });

  it("checks the ZFS plugin's list reads as rpc.common.getlist does, and joins its report as the plugin does", () => {
    const state = newPluginMockState();
    expect(pluginAnswer(state, "zfs", "getSnapshotJobList", {})).toEqual({
      status: 500,
      message:
        "Failed to validate JSON. Errors:\n: Missing 'required' attribute 'start'.",
    });
    expect(
      valueOf(
        pluginAnswer(state, "zfs", "getSnapshotJobList", {
          start: 0,
          limit: -1,
        }),
      ),
    ).toMatchObject({ total: 2, data: [{ dataset: "tank/media" }, {}] });
    expect(
      valueOf(
        pluginAnswer(state, "zfs", "getSnapshotJobList", {
          start: 1,
          limit: 1,
        }),
      ),
    ).toMatchObject({ total: 2, data: [{ dataset: "backup" }] });
    const report = valueOf(pluginAnswer(state, "zfs", "getArcStats", {}));
    expect(typeof report === "string" && report.includes("\n\r")).toBe(true);
  });

  it("opens the UPS graphs, and the wallpaper page with its link back to the web interface page", () => {
    const nut = PLUGIN_INDEX.plugins.find((p) => p.id === "nut");
    expect(
      nut?.pages.find(
        (p) => p.slug === "diagnostics-performance-statistics-nut",
      ),
    ).toMatchObject({
      opensHere: true,
      kind: "graph",
      config: {
        graphs: [
          { name: "nut-charge", label: "Charge" },
          { name: "nut-load", label: "Load" },
          { name: "nut-temperature", label: "Temperature" },
          { name: "nut-voltage", label: "Voltage" },
        ],
      },
    });
    const wbprefs = PLUGIN_INDEX.plugins.find((p) => p.id === "wbprefs");
    const page = wbprefs?.pages.find((p) => p.slug === "workbench-wallpaper");
    expect(page?.opensHere).toBe(true);
    expect(JSON.stringify(page?.config)).toContain(
      '"to":{"core":"/system/workbench"}',
    );
  });

  it("keeps the UPS settings it is given, and leaves the UPS pending", () => {
    const state = newPluginMockState();
    const answer = pluginAnswer(state, "Nut", "set", {
      ...(valueOf(pluginAnswer(state, "Nut", "get", {})) as object),
      comment: "Rack UPS",
    });
    expect(answer).toMatchObject({ status: 200, dirty: { nut: "UPS." } });
    expect(valueOf(pluginAnswer(state, "Nut", "get", {}))).toMatchObject({
      comment: "Rack UPS",
    });
  });

  it("opens the Kubernetes pages that read a namespace of their address, and its code pages", () => {
    const k8s = PLUGIN_INDEX.plugins.find((p) => p.id === "k8s");
    const page = (slug: string) => k8s?.pages.find((p) => p.slug === slug);
    expect(page("resources-service")?.opensHere).toBe(true);
    expect(page("resources-service-describe")).toMatchObject({
      opensHere: true,
      param: "name",
      query: ["namespace"],
      fixed: { type: "service" },
    });
    expect(page("resources-configmap-get")).toMatchObject({
      opensHere: true,
      config: { code: "yaml" },
    });
  });

  it("lists kubectl's objects of one kind, in one namespace or all, and deletes one", () => {
    const state = newPluginMockState();
    const all = valueOf(
      pluginAnswer(state, "Kubectl", "getList", { type: "services" }),
    ) as { total: number; data: { metadata: { name: string } }[] };
    expect(all.total).toBe(4);
    const media = valueOf(
      pluginAnswer(state, "Kubectl", "getList", {
        type: "services",
        namespace: "media",
      }),
    ) as { total: number };
    expect(media.total).toBe(1);
    valueOf(
      pluginAnswer(state, "Kubectl", "delete", {
        type: "service",
        name: "jellyfin",
        namespace: "media",
      }),
    );
    expect(
      (
        valueOf(
          pluginAnswer(state, "Kubectl", "getList", { type: "services" }),
        ) as { total: number }
      ).total,
    ).toBe(3);
  });

  it("answers kubectl's text for describe and logs, and a manifest in YAML for get", () => {
    const state = newPluginMockState();
    const ask = {
      type: "configmap",
      name: "coredns",
      namespace: "kube-system",
    };
    expect(valueOf(pluginAnswer(state, "Kubectl", "describe", ask))).toMatch(
      /^Name: +coredns\nNamespace: +kube-system/,
    );
    const got = valueOf(
      pluginAnswer(state, "Kubectl", "get", { ...ask, format: "yaml" }),
    ) as { manifest: string };
    expect(got.manifest).toMatch(/^apiVersion: v1\nkind: ConfigMap\n/);
    expect(got.manifest).toContain("  Corefile: |\n    .:53 {");
    expect(
      valueOf(
        pluginAnswer(state, "Kubectl", "get", { ...ask, name: "nothing" }),
      ),
    ).toMatchObject({ manifest: expect.stringContaining("NotFound") });
    expect(
      valueOf(
        pluginAnswer(state, "Kubectl", "logs", {
          name: "jellyfin-7c9f6b8d5-r2t6w",
          namespace: "media",
        }),
      ),
    ).toContain("Startup complete");
  });

  it("adds a share with the new-object uuid, reads it back, and names its folder in the list", () => {
    const state = newPluginMockState();
    const stored = valueOf(
      pluginAnswer(state, "FTP", "setShare", {
        uuid: NEW_OBJECT_UUID,
        enable: true,
        sharedfolderref: "00000000-0000-4000-8000-000000000001",
        comment: "new",
        extraoptions: "",
      }),
    ) as { uuid: string };
    expect(stored.uuid).not.toBe(NEW_OBJECT_UUID);
    expect(
      valueOf(pluginAnswer(state, "FTP", "getShare", { uuid: stored.uuid })),
    ).toMatchObject({ comment: "new", enable: true });
    const list = valueOf(pluginAnswer(state, "FTP", "getShareList", ALL)) as {
      total: number;
      data: { uuid: string; sharedfoldername: string }[];
    };
    expect(list.total).toBe(3);
    expect(
      list.data.find((r) => r.uuid === stored.uuid)?.sharedfoldername,
    ).toBe("a4share");
  });

  it("replaces a stored object on a set with its uuid, and refuses an unknown one", () => {
    const state = newPluginMockState();
    const [rule] = state.ftp.banRules;
    valueOf(
      pluginAnswer(state, "FTP", "setModBanRule", { ...rule, occurrence: 7 }),
    );
    expect(
      valueOf(
        pluginAnswer(state, "FTP", "getModBanRule", { uuid: rule?.uuid }),
      ),
    ).toMatchObject({ occurrence: 7 });
    expect(
      pluginAnswer(state, "FTP", "getModBanRule", {
        uuid: "00000000-0000-4000-8000-00000000ffff",
      }),
    ).toMatchObject({ status: 500 });
  });

  it("deletes an object", () => {
    const state = newPluginMockState();
    const uuid = state.clamav.onAccess[0]?.uuid;
    expect(
      valueOf(pluginAnswer(state, "ClamAV", "deleteOnAccessPath", { uuid })),
    ).toBeNull();
    expect(
      valueOf(pluginAnswer(state, "ClamAV", "getOnAccessPathList", ALL)),
    ).toEqual({ total: 0, data: [] });
    expect(
      pluginAnswer(state, "ClamAV", "getOnAccessPath", { uuid }),
    ).toMatchObject({ status: 500 });
  });

  it("sorts and pages a list, with the total of all rows", () => {
    const state = newPluginMockState();
    const page = (params: object) =>
      valueOf(
        pluginAnswer(state, "UsbBackup", "getList", { ...ALL, ...params }),
      ) as {
        total: number;
        data: { devicefile: string }[];
      };
    const desc = page({ sortfield: "devicefile", sortdir: "DESC" });
    expect(desc.data.map((r) => r.devicefile)).toEqual([
      "/dev/disk/by-id/usb-Example_Disk_0002-0:0-part1",
      "/dev/disk/by-id/usb-Example_Disk_0001-0:0-part1",
    ]);
    const second = page({
      sortfield: "devicefile",
      sortdir: "ASC",
      start: 1,
      limit: 1,
    });
    expect(second.total).toBe(2);
    expect(second.data.map((r) => r.devicefile)).toEqual([
      "/dev/disk/by-id/usb-Example_Disk_0002-0:0-part1",
    ]);
    expect(page({ limit: -1 }).data).toHaveLength(2);
  });

  it("answers Exec only for the backup task's handle, and ends the task after its output", () => {
    const state = newPluginMockState();
    expect(
      pluginAnswer(state, "Exec", "getOutput", {
        filename: USB_BACKUP_HANDLE,
        pos: 0,
      }),
    ).toBeUndefined();
    const uuid = state.usbBackup.jobs[0]?.uuid;
    expect(valueOf(pluginAnswer(state, "UsbBackup", "execute", { uuid }))).toBe(
      USB_BACKUP_HANDLE,
    );
    expect(
      pluginAnswer(state, "Exec", "getOutput", {
        filename: "/tmp/bgstatusOTHER",
        pos: 0,
      }),
    ).toBeUndefined();
    expect(pluginAnswer(state, "Config", "isDirty", null)).toBeUndefined();
    const first = valueOf(
      pluginAnswer(state, "Exec", "getOutput", {
        filename: USB_BACKUP_HANDLE,
        pos: 0,
      }),
    ) as {
      pos: number;
      output: string;
      running: boolean;
      pendingOutput: boolean;
    };
    expect(first.running).toBe(true);
    expect(first.output).toContain("Please wait, syncing");
    const polls = [first];
    while (polls.at(-1)?.running === true && polls.length < 5) {
      polls.push(
        valueOf(
          pluginAnswer(state, "Exec", "getOutput", {
            filename: USB_BACKUP_HANDLE,
            pos: polls.at(-1)?.pos,
          }),
        ) as typeof first,
      );
    }
    const last = polls.at(-1);
    expect(polls.length).toBeLessThanOrEqual(3);
    expect(last).toMatchObject({ running: false, pendingOutput: false });
    expect(polls.map((p) => p.output).join("")).toContain(
      "The synchronisation has completed successfully.",
    );
    expect(
      valueOf(
        pluginAnswer(state, "Exec", "isRunning", {
          filename: USB_BACKUP_HANDLE,
        }),
      ),
    ).toEqual({ filename: USB_BACKUP_HANDLE, running: false });
  });

  it("leaves the plugin's module pending after a write, and not after a read", () => {
    const state = newPluginMockState();
    expect(
      pluginAnswer(state, "ClamAV", "getSettings", null),
    ).not.toHaveProperty("dirty");
    expect(state.dirty).toEqual({});
    const answer = pluginAnswer(state, "ClamAV", "setSettings", {
      ...state.clamav.settings,
      checks: 12,
    });
    expect(answer).toMatchObject({
      status: 200,
      dirty: { clamav: "Antivirus." },
    });
    expect(state.dirty).toEqual({ clamav: "Antivirus." });
    pluginAnswer(state, "FTP", "deleteShare", {
      uuid: state.ftp.shares[0]?.uuid,
    });
    expect(Object.keys(state.dirty).sort()).toEqual(["clamav", "ftp"]);
    expect(
      valueOf(pluginAnswer(state, "ClamAV", "getSettings", null)),
    ).toMatchObject({
      checks: 12,
    });
  });

  it("reads Podman's lists as background tasks whose output is the list", () => {
    const state = newPluginMockState();
    const handle = valueOf(pluginAnswer(state, "Podman", "imageListBg", {}));
    expect(handle).toMatch(/^\/tmp\/bgstatus-podman-/u);
    const poll = valueOf(
      pluginAnswer(state, "Exec", "getOutput", { filename: handle, pos: 0 }),
    ) as { output: string; running: boolean };
    expect(poll.running).toBe(false);
    const list = JSON.parse(poll.output) as { total: number; data: unknown[] };
    expect(list.total).toBe(state.podman.images.length);
    expect(
      pluginAnswer(state, "Exec", "getOutput", {
        filename: "/tmp/other",
        pos: 0,
      }),
    ).toBeUndefined();
  });

  it("pulls an image the registry has, and ends a pull of a tag it does not have with podman's error", () => {
    const state = newPluginMockState();
    const before = state.podman.images.length;
    const poll = (filename: unknown) =>
      pluginAnswer(state, "Exec", "getOutput", { filename, pos: 0 });
    const good = valueOf(
      pluginAnswer(state, "Podman", "imagePullBg", {
        source: "docker.io/library/nginx:1.27-alpine",
      }),
    );
    let last = valueOf(poll(good)) as { running: boolean; output: string };
    while (last.running) {
      last = valueOf(poll(good)) as typeof last;
    }
    expect(last.output).toContain("Writing manifest to image destination");
    expect(state.podman.images).toHaveLength(before + 1);
    expect(state.podman.images.at(-1)).toMatchObject({
      Repository: "docker.io/library/nginx",
      Tag: "1.27-alpine",
      _used: false,
    });
    const bad = valueOf(
      pluginAnswer(state, "Podman", "imagePullBg", {
        source: "docker.io/library/nginx:9.99",
      }),
    );
    let answer = poll(bad);
    while (
      answer !== undefined &&
      "value" in answer &&
      (answer.value as { running: boolean }).running
    ) {
      answer = poll(bad);
    }
    expect(answer).toMatchObject({
      status: 500,
      message: expect.stringContaining("manifest unknown") as unknown,
    });
    expect(state.podman.images).toHaveLength(before + 1);
    expect(
      valueOf(
        pluginAnswer(state, "Podman", "imageTags", {
          name: "docker.io/library/nginx",
        }),
      ),
    ).toContain("1.27-alpine");
  });

  it("opens 28 of compose's 29 pages, and leaves the example page classic", () => {
    const compose = PLUGIN_INDEX.plugins.find((p) => p.id === "compose");
    const pages = compose?.pages ?? [];
    expect(pages).toHaveLength(29);
    expect(pages.filter((p) => !p.opensHere).map((p) => p.slug)).toEqual([
      "files-example",
    ]);
  });

  const compose = (
    state: ReturnType<typeof newPluginMockState>,
    method: string,
    params: unknown = {},
  ) => {
    const handle = valueOf(pluginAnswer(state, "Compose", method, params));
    expect(handle).toMatch(/^\/tmp\/bgstatus-compose-/u);
    let output = "";
    for (let i = 0; i < 20; i += 1) {
      const poll = valueOf(
        pluginAnswer(state, "Exec", "getOutput", {
          filename: handle,
          pos: output.length,
        }),
      ) as { output: string; running: boolean };
      output += poll.output;
      if (!poll.running) {
        return output;
      }
    }
    throw new Error("the task did not end");
  };

  it("reads compose's files in the background, with the plugin's HTML in the ports column", () => {
    const state = newPluginMockState();
    const list = JSON.parse(compose(state, "getFileListBg")) as {
      total: number;
      data: { name: string; status: string; ports: string; body?: unknown }[];
    };
    expect(list.total).toBe(state.compose.files.length);
    const web = list.data.find((r) => r.name === "web");
    expect(web?.status).toBe("UP");
    expect(web?.ports).toContain("<br/>");
    expect(web?.ports).toMatch(/^<a href="http:\/\/192\.0\.2\.10:8080"/u);
    expect(web).not.toHaveProperty("body");
  });

  it("stops a compose file, which then lists as stopped with no ports", () => {
    const state = newPluginMockState();
    const web = state.compose.files.find((f) => f.name === "web");
    expect(
      compose(state, "doCommand", {
        uuid: web?.uuid,
        command: "stop",
        command2: "",
      }),
    ).toContain("Container web-nginx  Stopped");
    const list = JSON.parse(compose(state, "getFileListBg")) as {
      data: { name: string; status: string; ports: string }[];
    };
    expect(list.data.find((r) => r.name === "web")).toMatchObject({
      status: "STOPPED",
      ports: "",
    });
  });

  it("saves a compose file's text and reads it back", () => {
    const state = newPluginMockState();
    const web = state.compose.files.find((f) => f.name === "web");
    valueOf(
      pluginAnswer(state, "Compose", "setFile", {
        ...web,
        body: "services: {}\n",
      }),
    );
    expect(
      valueOf(pluginAnswer(state, "Compose", "getFile", { uuid: web?.uuid })),
    ).toMatchObject({
      body: "services: {}\n",
    });
  });

  it("lists the folders below a path of the system drive, and none for '..'", () => {
    const state = newPluginMockState();
    const root = "79684322-3eac-11ea-a974-63a080abab18";
    expect(
      valueOf(
        pluginAnswer(state, "FolderBrowser", "get", {
          uuid: root,
          type: "mntent",
          path: "srv/compose/",
        }),
      ),
    ).toContain("portainer-old");
    expect(
      pluginAnswer(state, "FolderBrowser", "get", {
        uuid: root,
        type: "mntent",
        path: "srv/../etc/",
      })?.status,
    ).toBe(400);
  });
});
