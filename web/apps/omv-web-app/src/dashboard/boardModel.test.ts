// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import { PLUGIN_INDEX } from "../mocks/pluginScenarios.ts";
import {
  BOARD_KEY,
  boardOf,
  boardValue,
  CLASSIC_BOARD_KEY,
  moveItem,
  movePlugin,
  moveSection,
  newOffers,
  offersOf,
  readBoardChoice,
  sameBoard,
  showItem,
  shownElsewhereOf,
  shownPlugins,
  showSection,
  withAllSeen,
} from "./boardModel.ts";

const QNAP_TILES = "b8d2e95b-2403-47d2-b795-3887b3f4ad96";
const COMPOSE_TABLE = "33ebe908-8878-11ec-991b-f356096873ad";
const UPS_GAUGE = "16b7007d-1585-4920-8893-073af0e3356c";
const OMV_OWN = "bb8fa1b6-df13-11ea-9ef7-933dec0aeaf3";

const offers = offersOf(PLUGIN_INDEX, "admin");
const stored = (value: unknown) => ({ [BOARD_KEY]: JSON.stringify(value) });

describe("the dashboard items on offer", () => {
  it("lists each plugin with items for the role, by name, figures first", () => {
    expect(offers.map((o) => o.title)).toEqual([
      "Compose",
      "QNAP",
      "UPS",
      "ZFS",
    ]);
    const qnap = offers.find((o) => o.plugin.id === "qnap");
    const kinds = qnap?.items.map((i) => i.kind) ?? [];
    expect(kinds.indexOf("gauge")).toBe(0);
    expect(kinds.lastIndexOf("graph")).toBe(kinds.length - 1);
  });

  it("leaves out an item that reads a call of Atrium UI's own contract", () => {
    const zfs = offers.find((o) => o.plugin.id === "zfs");
    expect(zfs?.items.map((i) => i.title)).toEqual(["ZFS Pool Health"]);
    const plugin = PLUGIN_INDEX.plugins.find((p) => p.id === "zfs");
    expect(
      plugin ? shownElsewhereOf(plugin, "admin").map((i) => i.title) : [],
    ).toEqual(["ZFS Pool Status"]);
  });

  it("gives a normal user only the items their role may read", () => {
    const user = offersOf(PLUGIN_INDEX, "user");
    expect(user.map((o) => o.title)).toEqual(["Compose"]);
    expect(offersOf(null, "admin")).toEqual([]);
  });
});

describe("the board", () => {
  it("shows every section and no plugin item when nothing is stored", () => {
    const board = boardOf({}, offers);
    expect(board.from).toBe("none");
    expect(board.sections.map((s) => [s.id, s.shown])).toEqual([
      ["live", true],
      ["map", true],
      ["temperatures", true],
      ["addons", true],
      ["shortcuts", true],
    ]);
    expect(shownPlugins(board)).toEqual([]);
    expect(newOffers(board).map((o) => o.title)).toEqual([
      "Compose",
      "QNAP",
      "UPS",
      "ZFS",
    ]);
  });

  it("starts from the classic interface's choice, its own widgets left out", () => {
    const board = boardOf(
      {
        [CLASSIC_BOARD_KEY]: JSON.stringify([
          OMV_OWN,
          QNAP_TILES.toUpperCase(),
          UPS_GAUGE,
        ]),
      },
      offers,
    );
    expect(board.from).toBe("classic");
    expect(
      shownPlugins(board).map((p) => [
        p.offer.plugin.id,
        p.items.map((i) => i.id),
      ]),
    ).toEqual([
      ["qnap", [QNAP_TILES]],
      ["nut", [UPS_GAUGE]],
    ]);
    expect(board.seen.has(QNAP_TILES)).toBe(true);
    expect(board.seen.has(OMV_OWN)).toBe(false);
  });

  it("shows nothing of the plugins and names nothing new while the store has not answered", () => {
    const board = boardOf(undefined, offers);
    expect(shownPlugins(board)).toEqual([]);
    expect(board.from).toBe("none");
  });

  it("keeps a choice through a write and a read", () => {
    let board = boardOf({}, offers);
    board = showItem(board, COMPOSE_TABLE, true);
    board = showItem(board, UPS_GAUGE, true);
    board = movePlugin(board, "nut", -1);
    board = movePlugin(board, "nut", -1);
    board = moveSection(board, "addons", -1);
    board = showSection(board, "temperatures", false);
    board = withAllSeen(board);
    const again = boardOf({ [BOARD_KEY]: boardValue(board) }, offers);
    expect(again.from).toBe("stored");
    expect(sameBoard(again, board)).toBe(true);
    expect(again.sections.map((s) => s.id)).toEqual([
      "live",
      "map",
      "addons",
      "temperatures",
      "shortcuts",
    ]);
    expect(again.sections.find((s) => s.id === "temperatures")?.shown).toBe(
      false,
    );
    expect(shownPlugins(again).map((p) => p.offer.plugin.id)).toEqual([
      "nut",
      "compose",
    ]);
    expect(newOffers(again)).toEqual([]);
  });

  it("moves an item within its plugin and stops at the ends", () => {
    const board = boardOf({}, offers);
    const compose = board.plugins.find((p) => p.offer.plugin.id === "compose");
    const [first, second] = compose?.items.map((i) => i.item.id) ?? [];
    const moved = moveItem(board, first as string, 1);
    expect(
      moved.plugins
        .find((p) => p.offer.plugin.id === "compose")
        ?.items.map((i) => i.item.id)
        .slice(0, 2),
    ).toEqual([second, first]);
    expect(sameBoard(moveItem(board, first as string, -1), board)).toBe(true);
    expect(sameBoard(moveSection(board, "live", -1), board)).toBe(true);
  });

  it("never turns off the Add-ons area itself", () => {
    const board = showSection(boardOf({}, offers), "addons", false);
    expect(board.sections.find((s) => s.id === "addons")?.shown).toBe(true);
  });

  it("keeps the choice of a plugin that is not installed now", () => {
    const gone = "0f0f0f0f-0000-4000-8000-000000000001";
    const board = boardOf(
      stored({
        v: 1,
        order: ["plugin:gone", gone],
        hide: [],
        show: [gone],
        seen: [gone],
      }),
      offers,
    );
    const value = JSON.parse(boardValue(board)) as {
      order: string[];
      show: string[];
    };
    expect(value.order).toContain("plugin:gone");
    expect(value.show).toEqual([gone]);
  });

  it("reads no value that is not this version's or holds anything but ids", () => {
    expect(readBoardChoice({})).toBeNull();
    expect(readBoardChoice({ [BOARD_KEY]: "not json" })).toBeNull();
    expect(
      readBoardChoice(
        stored({ v: 2, order: [], hide: [], show: [], seen: [] }),
      ),
    ).toBeNull();
    expect(
      readBoardChoice(
        stored({ v: 1, order: ["<b>x</b>"], hide: [], show: [], seen: [] }),
      ),
    ).toBeNull();
    expect(
      readBoardChoice(
        stored({ v: 1, order: [], hide: ["plugin:qnap"], show: [], seen: [] }),
      ),
    ).toBeNull();
    expect(
      readBoardChoice(
        stored({ v: 1, order: [], hide: [], show: ["qnap"], seen: [] }),
      ),
    ).toBeNull();
    expect(boardOf(stored({ v: 9 }), offers).from).toBe("none");
  });

  it("stores only ids: no name, reading or backend text", () => {
    const board = withAllSeen(showItem(boardOf({}, offers), QNAP_TILES, true));
    const value = boardValue(board);
    expect(value).not.toMatch(/QNAP|Compose|UPS|Fan|RPM/u);
    const parsed = JSON.parse(value) as Record<string, string[]>;
    for (const list of ["order", "hide", "show", "seen"]) {
      for (const id of parsed[list] ?? []) {
        expect(id).toMatch(
          /^(?:atrium:[a-z]+|plugin:[a-z0-9+.-]+|[0-9a-f-]{36})$/u,
        );
      }
    }
  });
});
