// SPDX-License-Identifier: GPL-3.0-or-later
// What the dashboard shows, and in which order (journal 2026-12-23, slice 12): Atrium UI's own
// sections and the plugins' dashboard items the person turned on, kept in OMV's per-user store
// (WebGui.setLocalStorageItem) under one key. The value holds only ids and their order: no reading,
// no name from the backend, no handle or secret (UI-13). Pure.
//
// The stored value: {"v":1,"order":[ids],"hide":[section ids],"show":[item ids],"seen":[item ids]}.
//   - order: Atrium UI's sections ("atrium:map"), the plugins ("plugin:qnap") and the items (their
//     OMV widget uuid), each list read by its own kind, so one list keeps all three orders;
//   - hide: Atrium UI's sections turned off (each is on until turned off);
//   - show: the plugins' items turned on (each is off until turned on);
//   - seen: the items the person has been shown in the chooser or the notice, so an item a plugin
//     adds later is new.
// A value this version does not read is no value: the dashboard then shows its first look. Ids of
// a plugin that is not installed now are kept when the value is written again, so a plugin taken
// off and put back keeps the choice.
//
// The first look, with no value stored: every section of Atrium UI, and the plugin items that the
// person chose in the classic interface's dashboard settings (`dashboard_widgets`, a JSON list of
// widget ids). Nothing is written until the person saves or dismisses (UI-4).
import type {
  PluginIndex,
  PluginIndexDashboardItem,
  PluginIndexPlugin,
} from "@atrium-ui/react-api-omv/generated";
import { itemMakesContractCall } from "@atrium-ui/react-api-omv/plugins";
import { pluginTitle } from "../plugins/pluginIndex.ts";

/** Atrium UI's key in the store. No dot: OMV would read one as a path. */
export const BOARD_KEY = "atriumui_dashboard";
/** The classic interface's own choice of dashboard widgets, read once to seed the first look. */
export const CLASSIC_BOARD_KEY = "dashboard_widgets";

const VERSION = 1;
/** The most ids any list of the value keeps: far more than a NAS offers, so it only bounds the file. */
export const MAX_IDS = 512;

/** Atrium UI's own sections of the dashboard that the person can move and turn off. */
export const SECTIONS = [
  "live",
  "map",
  "temperatures",
  "addons",
  "shortcuts",
] as const;
export type Section = (typeof SECTIONS)[number];

/** The Add-ons area holds the plugin items: it moves, but it has no switch of its own. */
export const FIXED_SECTIONS: ReadonlySet<Section> = new Set(["addons"]);

const ITEM_ID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/u;
const PLUGIN_ID = /^plugin:[a-z0-9][a-z0-9+.-]{0,63}$/u;
const SECTION_ID = new RegExp(`^atrium:(?:${SECTIONS.join("|")})$`, "u");

const sectionId = (s: Section) => `atrium:${s}`;
const pluginKey = (plugin: string) => `plugin:${plugin}`;

/** The value as stored, after it has been checked. */
export interface BoardChoice {
  order: string[];
  hide: string[];
  show: string[];
  seen: string[];
}

/** One plugin's items on offer for the person's role, in the plugin's order. */
export interface PluginOffer {
  plugin: PluginIndexPlugin;
  /** The plugin's name: "QNAP". */
  title: string;
  items: readonly PluginIndexDashboardItem[];
}

/** The dashboard as the person chose it, against what is on offer now. */
export interface Board {
  sections: { id: Section; shown: boolean }[];
  plugins: {
    offer: PluginOffer;
    items: { item: PluginIndexDashboardItem; shown: boolean }[];
  }[];
  /** The ids of the items on offer that the person has been shown. */
  seen: ReadonlySet<string>;
  /** Where the board came from: the stored value, the classic choice, or neither. */
  from: "stored" | "classic" | "none";
  /** The stored ids of plugins not installed now, kept when the value is written again. */
  kept: BoardChoice;
}

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/** A list of ids that all pass `ok`, without repeats; null when it is not one. */
function idList(value: unknown, ok: (id: string) => boolean): string[] | null {
  if (!Array.isArray(value) || value.length > MAX_IDS * 3) {
    return null;
  }
  const out: string[] = [];
  for (const id of value) {
    if (typeof id !== "string" || !ok(id)) {
      return null;
    }
    if (!out.includes(id)) {
      out.push(id);
    }
  }
  return out;
}

const anyId = (id: string) =>
  ITEM_ID.test(id) || PLUGIN_ID.test(id) || SECTION_ID.test(id);

/** The stored value in the store's reply, checked; null when there is none or it is not one. */
export function readBoardChoice(items: unknown): BoardChoice | null {
  const raw = isObject(items) ? items[BOARD_KEY] : undefined;
  if (typeof raw !== "string" || raw.length > 200_000) {
    return null;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isObject(parsed) || parsed.v !== VERSION) {
    return null;
  }
  const order = idList(parsed.order, anyId);
  const hide = idList(parsed.hide, (id) => SECTION_ID.test(id));
  const show = idList(parsed.show, (id) => ITEM_ID.test(id));
  const seen = idList(parsed.seen, (id) => ITEM_ID.test(id));
  if (order === null || hide === null || show === null || seen === null) {
    return null;
  }
  return { order, hide, show, seen };
}

/** The ids of the classic interface's dashboard choice; null when it has none. */
export function readClassicChoice(items: unknown): string[] | null {
  const raw = isObject(items) ? items[CLASSIC_BOARD_KEY] : undefined;
  if (typeof raw !== "string" || raw.length > 200_000) {
    return null;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!Array.isArray(parsed)) {
    return null;
  }
  return parsed
    .filter((id): id is string => typeof id === "string")
    .map((id) => id.toLowerCase())
    .filter((id) => ITEM_ID.test(id));
}

/** The order an item takes when the person has not placed it: figures first, then lists, then graphs. */
const KIND_RANK: Readonly<Record<PluginIndexDashboardItem["kind"], number>> = {
  gauge: 0,
  value: 1,
  tiles: 2,
  table: 3,
  live: 4,
  graph: 5,
};

/** The plugins' items on offer for a role, by plugin name; each plugin's items figures first. */
export function offersOf(
  index: PluginIndex | null | undefined,
  role: "admin" | "user",
): PluginOffer[] {
  const out: PluginOffer[] = [];
  for (const plugin of index?.plugins ?? []) {
    const items = (plugin.dashboard?.items ?? [])
      .filter(
        (item) =>
          item.roles.includes(role) && !itemMakesContractCall(plugin, item),
      )
      .map((item, i) => ({ item, i }))
      .sort(
        (a, b) => KIND_RANK[a.item.kind] - KIND_RANK[b.item.kind] || a.i - b.i,
      )
      .map(({ item }) => item);
    if (items.length > 0) {
      out.push({ plugin, title: pluginTitle(plugin), items });
    }
  }
  return out.sort((a, b) => a.title.localeCompare(b.title));
}

/**
 * A plugin's items for a role that the board does not offer because they make a call of the built
 * contract (itemMakesContractCall): Atrium UI shows that information on its own pages.
 */
export function shownElsewhereOf(
  plugin: PluginIndexPlugin,
  role: "admin" | "user",
): PluginIndexDashboardItem[] {
  return (plugin.dashboard?.items ?? []).filter(
    (item) => item.roles.includes(role) && itemMakesContractCall(plugin, item),
  );
}

/** `items` in the order `order` gives them, those it does not name after, in their own order. */
function ordered<T>(
  items: readonly T[],
  keyOf: (t: T) => string,
  order: readonly string[],
): T[] {
  const rank = new Map(order.map((id, i) => [id, i]));
  return items
    .map((t, i) => ({ t, i, r: rank.get(keyOf(t)) }))
    .sort((a, b) => {
      if (a.r !== undefined && b.r !== undefined) {
        return a.r - b.r;
      }
      if (a.r !== undefined) {
        return -1;
      }
      if (b.r !== undefined) {
        return 1;
      }
      return a.i - b.i;
    })
    .map(({ t }) => t);
}

/**
 * The board from the store's reply and what is on offer: the stored value when there is one, else
 * the first look, seeded from the classic interface's choice. `items` undefined (the store did not
 * answer): the first look, with no plugin item on, and nothing seen.
 */
export function boardOf(items: unknown, offers: readonly PluginOffer[]): Board {
  const stored = items === undefined ? null : readBoardChoice(items);
  const classic =
    stored === null && items !== undefined ? readClassicChoice(items) : null;
  const choice: BoardChoice = stored ?? {
    order: [],
    hide: [],
    show: classic ?? [],
    seen: classic ?? [],
  };
  const offered = new Set(
    offers.flatMap((o) => [
      pluginKey(o.plugin.id),
      ...o.items.map((i) => i.id),
    ]),
  );
  const show = new Set(choice.show);
  const hide = new Set(choice.hide);
  const sections = ordered(SECTIONS, sectionId, choice.order).map((id) => ({
    id,
    shown: FIXED_SECTIONS.has(id) || !hide.has(sectionId(id)),
  }));
  const plugins = ordered(
    offers,
    (o) => pluginKey(o.plugin.id),
    choice.order,
  ).map((offer) => ({
    offer,
    items: ordered(offer.items, (i) => i.id, choice.order).map((item) => ({
      item,
      shown: show.has(item.id),
    })),
  }));
  const notOffered = (id: string) => !offered.has(id) && !SECTION_ID.test(id);
  return {
    sections,
    plugins,
    seen: new Set(choice.seen.filter((id) => offered.has(id))),
    from: stored !== null ? "stored" : classic !== null ? "classic" : "none",
    kept: {
      order: choice.order.filter(notOffered),
      hide: [],
      show: choice.show.filter(notOffered),
      seen: choice.seen.filter(notOffered),
    },
  };
}

/** The plugins with an item on offer that the person has not been shown, by name. */
export const newOffers = (board: Board): PluginOffer[] =>
  board.plugins
    .filter((p) => p.items.some(({ item }) => !board.seen.has(item.id)))
    .map((p) => p.offer);

/** The board with every item on offer marked as shown to the person. */
export const withAllSeen = (board: Board): Board => ({
  ...board,
  seen: new Set(board.plugins.flatMap((p) => p.items.map((i) => i.item.id))),
});

/** The value to store for a board. Ids of plugins not installed now are kept, the oldest dropped first. */
export function boardValue(board: Board): string {
  const order = [
    ...board.sections.map((s) => sectionId(s.id)),
    ...board.plugins.map((p) => pluginKey(p.offer.plugin.id)),
    ...board.plugins.flatMap((p) => p.items.map((i) => i.item.id)),
  ];
  const show = board.plugins.flatMap((p) =>
    p.items.filter((i) => i.shown).map((i) => i.item.id),
  );
  const hide = board.sections
    .filter((s) => !s.shown && !FIXED_SECTIONS.has(s.id))
    .map((s) => sectionId(s.id));
  const keep = (own: string[], kept: string[]) =>
    [...kept, ...own].slice(-MAX_IDS);
  return JSON.stringify({
    v: VERSION,
    order: keep(order, board.kept.order).slice(-MAX_IDS * 3),
    hide,
    show: keep(show, board.kept.show),
    seen: keep([...board.seen], board.kept.seen),
  });
}

/** `list` with the entry at `from` moved one step (`step` -1 up, 1 down); the same list at an end. */
function moved<T>(list: readonly T[], from: number, step: -1 | 1): T[] {
  const to = from + step;
  if (from < 0 || to < 0 || to >= list.length) {
    return [...list];
  }
  const out = [...list];
  const [entry] = out.splice(from, 1);
  out.splice(to, 0, entry as T);
  return out;
}

export const moveSection = (
  board: Board,
  id: Section,
  step: -1 | 1,
): Board => ({
  ...board,
  sections: moved(
    board.sections,
    board.sections.findIndex((s) => s.id === id),
    step,
  ),
});

export const movePlugin = (
  board: Board,
  plugin: string,
  step: -1 | 1,
): Board => ({
  ...board,
  plugins: moved(
    board.plugins,
    board.plugins.findIndex((p) => p.offer.plugin.id === plugin),
    step,
  ),
});

export const moveItem = (board: Board, id: string, step: -1 | 1): Board => ({
  ...board,
  plugins: board.plugins.map((p) => ({
    ...p,
    items: moved(
      p.items,
      p.items.findIndex((i) => i.item.id === id),
      step,
    ),
  })),
});

export const showSection = (
  board: Board,
  id: Section,
  shown: boolean,
): Board => ({
  ...board,
  sections: board.sections.map((s) =>
    s.id === id && !FIXED_SECTIONS.has(id) ? { ...s, shown } : s,
  ),
});

export const showItem = (board: Board, id: string, shown: boolean): Board => ({
  ...board,
  plugins: board.plugins.map((p) => ({
    ...p,
    items: p.items.map((i) => (i.item.id === id ? { ...i, shown } : i)),
  })),
});

/** Whether two boards show the same things in the same order (the chooser's unsaved changes). */
export const sameBoard = (a: Board, b: Board): boolean =>
  boardValue({
    ...a,
    seen: new Set(),
    kept: { order: [], hide: [], show: [], seen: [] },
  }) ===
  boardValue({
    ...b,
    seen: new Set(),
    kept: { order: [], hide: [], show: [], seen: [] },
  });

/** The plugins' cards the dashboard shows: each plugin with an item turned on, with those items. */
export const shownPlugins = (
  board: Board,
): { offer: PluginOffer; items: PluginIndexDashboardItem[] }[] =>
  board.plugins
    .map((p) => ({
      offer: p.offer,
      items: p.items.filter((i) => i.shown).map((i) => i.item),
    }))
    .filter((p) => p.items.length > 0);
