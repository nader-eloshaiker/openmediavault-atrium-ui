// SPDX-License-Identifier: GPL-3.0-or-later
import { RpcError } from "@atrium-ui/react-api-omv/transport";
import { describe, expect, it } from "vitest";
import {
  isNoPluginIndex,
  pluginCounts,
  searchPlugins,
  sectionWord,
  shortName,
  splitPlugins,
} from "./pluginsModel.ts";

const plugin = (
  name: string,
  installed: boolean,
  more: Partial<{
    summary: string;
    extendeddescription: string;
    pluginsection: string;
  }> = {},
) => ({
  name,
  installed,
  summary: "",
  extendeddescription: "",
  pluginsection: "",
  ...more,
});

describe("isNoPluginIndex", () => {
  it("knows OMV's refusal before the package lists were refreshed", () => {
    expect(
      isNoPluginIndex(
        new RpcError({
          status: 500,
          code: 0,
          operationId: "pluginGetList",
          message:
            "The index of available plugins does not exist. Please re-synchronize the package index files from their sources.",
        }),
      ),
    ).toBe(true);
  });

  it("is false for any other failure", () => {
    expect(
      isNoPluginIndex(
        new RpcError({
          status: 500,
          code: 0,
          message: "Something else.",
          operationId: "pluginGetList",
        }),
      ),
    ).toBe(false);
    expect(isNoPluginIndex(new Error("The index of available plugins"))).toBe(
      false,
    );
  });
});

describe("shortName", () => {
  it.each([
    ["openmediavault-zfs", "zfs"],
    ["openmediavault-luksencryption", "luksencryption"],
    ["openmediavault-", "openmediavault-"],
    ["other-package", "other-package"],
  ])("%s gives %s", (name, short) => {
    expect(shortName(name)).toBe(short);
  });
});

describe("sectionWord", () => {
  it.each([
    ["filesystems", "Filesystems"],
    ["  network ", "Network"],
    ["", null],
    ["   ", null],
  ])("%j reads %j", (section, word) => {
    expect(sectionWord(section)).toBe(word);
  });
});

describe("pluginCounts and splitPlugins", () => {
  const list = [
    plugin("openmediavault-zfs", false),
    plugin("openmediavault-nut", true),
    plugin("openmediavault-ftp", false),
    plugin("openmediavault-md", true),
  ];

  it("counts the installed plugins and the ones on offer", () => {
    expect(pluginCounts(list)).toEqual({ installed: 2, available: 2 });
    expect(pluginCounts([])).toEqual({ installed: 0, available: 0 });
  });

  it("puts the installed ones apart from the available ones, each by name", () => {
    const { installed, available } = splitPlugins(list);
    expect(installed.map((p) => p.name)).toEqual([
      "openmediavault-md",
      "openmediavault-nut",
    ]);
    expect(available.map((p) => p.name)).toEqual([
      "openmediavault-ftp",
      "openmediavault-zfs",
    ]);
  });
});

describe("searchPlugins", () => {
  const list = [
    plugin("openmediavault-zfs", false, {
      summary: "openmediavault ZFS plugin",
      pluginsection: "filesystems",
    }),
    plugin("openmediavault-nut", true, {
      extendeddescription: "Watches a UPS and shuts the NAS down.",
      pluginsection: "services",
    }),
  ];

  it("shows every plugin for an empty search", () => {
    expect(searchPlugins(list, "  ")).toHaveLength(2);
  });

  it("matches every word in the name, summary, description or section, case ignored", () => {
    expect(searchPlugins(list, "ZFS").map((p) => p.name)).toEqual([
      "openmediavault-zfs",
    ]);
    expect(searchPlugins(list, "ups services").map((p) => p.name)).toEqual([
      "openmediavault-nut",
    ]);
    expect(searchPlugins(list, "filesystems")).toHaveLength(1);
    expect(searchPlugins(list, "ups filesystems")).toEqual([]);
  });
});
