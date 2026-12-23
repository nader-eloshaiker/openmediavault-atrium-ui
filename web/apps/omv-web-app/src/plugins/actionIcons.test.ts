// SPDX-License-Identifier: GPL-3.0-or-later
import type { PluginIndexAction } from "@atrium-ui/react-api-omv/generated";
import { describe, expect, it } from "vitest";
import { PLUGIN_INDEX } from "../mocks/pluginScenarios.ts";
import { ACTION_GLYPHS } from "./actionGlyphs.tsx";
import {
  ACTION_MARKS,
  markOfIcon,
  marksOf,
  verbOf,
  type ActionMarkInput,
} from "./actionIcons.ts";
import { methodOf, plainWordsOf, tableMarks } from "./actionMarks.ts";

describe("markOfIcon", () => {
  it.each([
    ["mdi:play", "play"],
    ["mdi:play-box-outline", "play"],
    ["start", "play"],
    ["stop", "stop"],
    ["mdi:stop-circle-outline", "stop"],
    ["mdi:lightbulb-on-outline", "lightOn"],
    ["mdi:lightbulb-off-outline", "lightOff"],
    ["mdi:restart", "restart"],
    ["mdi:restore", "restore"],
    ["restore", "restore"],
    ["mdi:delete-outline", "delete"],
    ["delete", "delete"],
    ["mdi:pencil", "edit"],
    ["edit", "edit"],
    ["show", "show"],
    ["details", "details"],
    ["search", "search"],
    ["expand", "expand"],
    ["collapse", "collapse"],
    ["mdi:download", "download"],
    ["mdi:upload", "upload"],
    ["mdi:content-copy", "copy"],
    ["mdi:content-paste", "paste"],
    ["mdi:arrow-up-circle-outline", "up"],
    ["mdi:arrow-down-circle-outline", "down"],
    ["mdi:lan-connect", "connect"],
    ["mdi:lan-disconnect", "disconnect"],
    ["mdi:login", "login"],
    ["mdi:logout", "logout"],
    ["mdi:file-document-refresh-outline", "logsFollow"],
    ["mdi:file-document-outline", "logs"],
    ["mdi:broom", "eraser"],
  ] as const)("%s is %s", (name, mark) => {
    expect(markOfIcon(name)).toBe(mark);
  });

  it("knows no other name", () => {
    expect(markOfIcon("mdi:rocket-launch")).toBeNull();
    expect(markOfIcon("")).toBeNull();
    expect(markOfIcon(null)).toBeNull();
    expect(markOfIcon(undefined)).toBeNull();
  });
});

describe("verbOf", () => {
  it.each([
    ["Locate (the light blinks red for 10 minutes)", "locate", "locate"],
    ["Stop Locate", "stop-locate", "locateOff"],
    ["Stop identify", "stop-locate", "locateOff"],
    ["Identify", "locate", "locate"],
    ["Start without cache", "start", "play"],
    ["Run now", "start", "play"],
    ["stop", "stop", "stop"],
    ["Restart", "restart", "restart"],
    ["Refresh", "refresh", "refresh"],
    ["Remove a missing sensor from your map", "delete", "delete"],
    ["Delete", "delete", "delete"],
    ["Edit", "edit", "edit"],
    ["Download log", "download", "download"],
    ["Upload", "upload", "upload"],
    ["Enable", "enable", "turnOn"],
    ["Disable", "disable", "turnOff"],
    ["Check", "check", "check"],
    ["Test", "check", "check"],
    ["Repair", "repair", "wrench"],
    ["up", "up", "up"],
    ["down and remove orphans", "down", "down"],
    ["follow logs", "follow-logs", "logsFollow"],
    ["Use the built-in map", "restore", "restore"],
    ["Copy map", "copy", "copy"],
    ["Paste map", "paste", "paste"],
  ] as const)("%s is %s", (words, verb, mark) => {
    expect(verbOf(words)).toEqual({ verb, mark });
  });

  it("reads the method name when the words say no verb", () => {
    expect(verbOf("Bay light", "locate")).toEqual({
      verb: "locate",
      mark: "locate",
    });
    expect(verbOf("", "runScrubJob")).toEqual({ verb: "start", mark: "play" });
    expect(verbOf("", "stopLocate")).toEqual({
      verb: "stop-locate",
      mark: "locateOff",
    });
  });

  it("knows no verb in other words", () => {
    expect(verbOf("Autocompose")).toBeNull();
    expect(verbOf("")).toBeNull();
  });
});

const run = (
  words: string,
  icon?: string,
  method?: string,
): ActionMarkInput => ({ words, icon, method, fallback: "play" });

describe("marksOf", () => {
  it("gives opposite actions different marks, from the plugin's own icons first", () => {
    expect(
      marksOf([
        run(
          "Locate (the light blinks red for 10 minutes)",
          "mdi:lightbulb-on-outline",
          "locate",
        ),
        run("Stop Locate", "mdi:lightbulb-off-outline", "locate"),
      ]),
    ).toEqual(["lightOn", "lightOff"]);
  });

  it("reads the verbs when the plugin gives no icon", () => {
    expect(
      marksOf([
        run("Locate", undefined, "locate"),
        run("Stop locate", undefined, "locate"),
        run("Check"),
        run("Repair"),
        run("Stop"),
      ]),
    ).toEqual(["locate", "locateOff", "check", "wrench", "stop"]);
  });

  it("never gives two different verbs one mark, even when the plugin does", () => {
    expect(
      marksOf([run("Locate", "mdi:play"), run("Stop locate", "mdi:play")]),
    ).toEqual(["play", "locateOff"]);
  });

  it("lets one verb keep one mark", () => {
    expect(
      marksOf([
        run("up", "mdi:arrow-up-circle-outline"),
        run("up and remove orphans", "mdi:arrow-up-circle-outline"),
      ]),
    ).toEqual(["up", "up"]);
  });

  it("keeps compose's three builds apart, and never falls back to a run", () => {
    expect(
      marksOf([
        run("Build", "mdi:wrench-outline"),
        run("Pull and Build", "mdi:wrench-cog-outline"),
        run("Build without cache", "mdi:hammer-wrench"),
      ]),
    ).toEqual(["wrench", "cloudDownload", "build"]);
    expect(
      marksOf([run("Build", "mdi:hammer"), run("Tag", "mdi:hammer")]),
    ).toEqual(["build", "tag"]);
  });

  it("gives actions with no known verb a spare mark rather than share one", () => {
    expect(marksOf([run("Frobnicate"), run("Twiddle"), run("Wobble")])).toEqual(
      ["play", "spareDot", "spareDiamond"],
    );
  });
});

describe("the glyphs", () => {
  it("draw each mark with a glyph of its own", () => {
    const glyphs = ACTION_MARKS.map((m) => ACTION_GLYPHS[m]);
    expect(new Set(glyphs).size).toBe(ACTION_MARKS.length);
  });
});

// Every table of the mock's plugins (OMV's FTP, USB backup, ClamAV, Podman, Kubernetes, UPS and
// wallpaper, omv-extras' compose and the QNAP plugin): no two different verbs share a mark on a page.
describe("the mock's plugin pages", () => {
  const tables: { where: string; actions: PluginIndexAction[] }[] = [];
  for (const plugin of PLUGIN_INDEX.plugins) {
    for (const page of plugin.pages) {
      const config = page.config as
        { actions?: PluginIndexAction[]; columns?: unknown } | undefined;
      if (config?.actions !== undefined && config.columns !== undefined) {
        tables.push({
          where: `${plugin.id}/${page.slug}`,
          actions: config.actions,
        });
      }
    }
  }

  it.each(tables)("$where: one mark for each verb", ({ actions }) => {
    const marks = tableMarks(actions);
    const byMark = new Map<string, Set<string>>();
    [...marks].forEach(([action, mark], i) => {
      const verb =
        action.kind === "delete"
          ? "delete"
          : (verbOf(plainWordsOf(action), methodOf(action.execute))?.verb ??
            `#${i}`);
      byMark.set(mark, (byMark.get(mark) ?? new Set()).add(verb));
    });
    for (const verbs of byMark.values()) {
      expect(verbs.size).toBe(1);
    }
  });
});
