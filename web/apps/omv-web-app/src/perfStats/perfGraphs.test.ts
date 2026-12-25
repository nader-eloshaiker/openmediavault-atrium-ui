// SPDX-License-Identifier: GPL-3.0-or-later
// The graph names of Performance statistics, as the classic pages make them (OMV 8.9.4), and the
// transport's refusal of a name it does not send (UI-10).
import { graphImageAddress } from "@atrium-ui/react-api-omv/plugins";
import { describe, expect, it } from "vitest";
import {
  FIXED_GRAPHS,
  fileSystemGraphName,
  fileSystemGraphs,
  interfaceGraphName,
  interfaceGraphs,
  shownItem,
} from "./perfGraphs.ts";

describe("fileSystemGraphName", () => {
  it("names the root file system df-root", () => {
    expect(fileSystemGraphName("/")).toBe("df-root");
  });

  it("drops the first slash and makes every other one a dash", () => {
    expect(
      fileSystemGraphName(
        "/srv/dev-disk-by-uuid-00000000-0000-4000-8000-000000000001",
      ),
    ).toBe("df-srv-dev-disk-by-uuid-00000000-0000-4000-8000-000000000001");
    expect(fileSystemGraphName("/tank/media/photos")).toBe(
      "df-tank-media-photos",
    );
  });

  it("gives a name the transport sends for OMV's own mount folders", () => {
    const name = fileSystemGraphName(
      "/srv/dev-disk-by-uuid-00000000-0000-4000-8000-000000000001",
    );
    expect(graphImageAddress(name, "day", 1)).not.toBeNull();
  });
});

describe("interfaceGraphName", () => {
  it("keeps the interface's name unchanged", () => {
    expect(interfaceGraphName("enp2s0")).toBe("interface-enp2s0");
    expect(interfaceGraphName("bond0.10")).toBe("interface-bond0.10");
  });

  it("is refused by the transport when the name has a dot (a VLAN), so no address is built", () => {
    expect(graphImageAddress(interfaceGraphName("bond0.10"), "day", 1)).toBe(
      null,
    );
    expect(
      graphImageAddress(interfaceGraphName("enp2s0"), "day", 1),
    ).not.toBeNull();
  });

  it("is refused for a mount point the transport does not send", () => {
    expect(
      graphImageAddress(fileSystemGraphName("/srv/my.disk"), "day", 1),
    ).toBeNull();
    expect(
      graphImageAddress(fileSystemGraphName("/srv/a b"), "day", 1),
    ).toBeNull();
  });
});

describe("the fixed graphs", () => {
  it("are the classic pages' four names, each one the transport sends", () => {
    expect(FIXED_GRAPHS).toEqual({
      cpu: "cpu-0",
      load: "load",
      memory: "memory",
      uptime: "uptime",
    });
    for (const name of Object.values(FIXED_GRAPHS)) {
      expect(graphImageAddress(name, "year", 1)).not.toBeNull();
    }
  });
});

describe("interfaceGraphs", () => {
  it("lists each interface once, by name in natural order", () => {
    expect(
      interfaceGraphs([
        { devicename: "eth10" },
        { devicename: "eth2" },
        { devicename: "eth2" },
        { devicename: "" },
      ]),
    ).toEqual([
      { graph: "interface-eth2", label: "eth2" },
      { graph: "interface-eth10", label: "eth10" },
    ]);
  });
});

describe("fileSystemGraphs", () => {
  const nameOf = (row: { mountpoint: string; label: string }) =>
    row.mountpoint === "/" ? "System" : row.label;

  it("puts the system drive first, then the others by name, and skips repeats and unmounted rows", () => {
    expect(
      fileSystemGraphs(
        [
          { mountpoint: "/srv/b", label: "media" },
          { mountpoint: "/", label: "" },
          { mountpoint: "/srv/a", label: "backup" },
          { mountpoint: "/srv/a", label: "backup" },
          { mountpoint: "", label: "lost" },
        ],
        nameOf,
      ),
    ).toEqual([
      {
        graph: "df-root",
        label: "System",
        mountpoint: "/",
        system: true,
      },
      { graph: "df-srv-a", label: "backup", mountpoint: "/srv/a" },
      { graph: "df-srv-b", label: "media", mountpoint: "/srv/b" },
    ]);
  });

  it("gives nothing for no file system", () => {
    expect(fileSystemGraphs([], nameOf)).toEqual([]);
  });
});

describe("shownItem", () => {
  const items = [
    { graph: "interface-a", label: "a" },
    { graph: "interface-b", label: "b" },
  ];

  it("shows the chosen item while it is listed, else the first", () => {
    expect(shownItem(items, "interface-b")?.label).toBe("b");
    expect(shownItem(items, "interface-gone")?.label).toBe("a");
    expect(shownItem(items, undefined)?.label).toBe("a");
    expect(shownItem([], undefined)).toBeUndefined();
  });
});
