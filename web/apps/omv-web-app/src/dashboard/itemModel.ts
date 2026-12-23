// SPDX-License-Identifier: GPL-3.0-or-later
// A plugin's dashboard item as data (plugin contracts, section 3.7): the read it makes, and what it
// shows from the reply: a gauge's level and words, a table's rows, the tiles and their states, one
// figure. Every text is plain text (UI-2): a template fills in text, an HTML value is read as its
// text, and a tile's classes are only looked up in a fixed table of OMV's colour classes. Pure.
import type {
  PluginIndexCall,
  PluginIndexDashboardGauge,
  PluginIndexDashboardTable,
  PluginIndexDashboardTiles,
  PluginIndexDashboardValue,
  PluginIndexValue,
} from "@atrium-ui/react-api-omv/generated";
import { holds } from "../plugins/constraint.ts";
import { sortRows, storeParams, type Row } from "../plugins/tableModel.ts";
import { paramsOf, textOf, valueOf } from "../plugins/template.ts";
import { isObject, rowsOf } from "../plugins/values.ts";

/** The most rows a table item and the most tiles a tiles item show; the rest are counted. */
export const MOST_ROWS = 12;

/** The reply with the item's `transform` applied: each named field filled in from the reply. */
export function withTransform(
  reply: unknown,
  transform: Readonly<Record<string, PluginIndexValue>> | undefined,
): unknown {
  if (transform === undefined || !isObject(reply)) {
    return reply;
  }
  const scope = reply;
  return {
    ...reply,
    ...Object.fromEntries(
      Object.entries(transform).map(([k, v]) => [k, valueOf(v, scope)]),
    ),
  };
}

/** The parameters of a gauge's or a figure's read. */
export const callParams = (
  config: PluginIndexDashboardGauge | PluginIndexDashboardValue,
): Record<string, unknown> => paramsOf(config.params, {});

/** The parameters of a table's or tiles' read, with the paging fields its call names. */
export const storeReadParams = (
  config: PluginIndexDashboardTable | PluginIndexDashboardTiles,
  call: PluginIndexCall | undefined,
): Record<string, unknown> =>
  storeParams(
    config.store,
    call,
    "sorters" in config ? config.sorters : undefined,
  );

const numberOf = (v: unknown): number | null => {
  if (typeof v === "number") {
    return Number.isFinite(v) ? v : null;
  }
  if (typeof v === "string" && v.trim() !== "") {
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  }
  return null;
};

export interface GaugePart {
  label: string;
  /** The reading; null when the reply has none. */
  value: number | null;
  /** The plugin's words for the reading ("41 °C"); empty when there is none. */
  figure: string;
}

export interface GaugeReading {
  /** The first part: the gauge's level. */
  main: GaugePart;
  /** The level from the gauge's own bottom, out of `span`; null with no reading. */
  level: number | null;
  span: number;
  /** The other parts, named beside the gauge ("Low 20%"). */
  others: GaugePart[];
}

/** A gauge's reading from the reply. */
export function gaugeReading(
  config: PluginIndexDashboardGauge,
  reply: unknown,
): GaugeReading {
  const data = withTransform(reply, config.transform);
  const values = isObject(data) ? data : {};
  const parts = config.parts.map((part): GaugePart => {
    const value = numberOf(values[part.prop]);
    return {
      label: textOf(part.label),
      value,
      figure:
        value === null
          ? ""
          : config.figure === null
            ? String(value)
            : textOf(config.figure, { value }),
    };
  });
  const main = parts[0] ?? { label: "", value: null, figure: "" };
  const span = config.max > config.min ? config.max - config.min : 100;
  const level =
    main.value === null
      ? null
      : Math.min(span, Math.max(0, main.value - config.min));
  return { main, level, span, others: parts.slice(1) };
}

/** A tile's state, from the fixed table of OMV's colour classes; null for any other class. */
export type TileTone = "ok" | "warning" | "critical";

const TONES: readonly [RegExp, TileTone][] = [
  [/^omv-(?:background-)?color-(?:pair-)?success$/u, "ok"],
  [/^omv-(?:background-)?color-(?:pair-)?warning$/u, "warning"],
  [/^omv-(?:background-)?color-(?:pair-)?(?:error|danger)$/u, "critical"],
  [/^omv-text-(?:success)$/u, "ok"],
  [/^omv-text-(?:warning)$/u, "warning"],
  [/^omv-text-(?:error|danger)$/u, "critical"],
];

/** The state a tile's classes name, read only against OMV's own colour classes. */
export function toneOf(classes: string): TileTone | null {
  for (const word of classes.split(/\s+/u)) {
    for (const [pattern, tone] of TONES) {
      if (pattern.test(word)) {
        return tone;
      }
    }
  }
  return null;
}

export interface Tile {
  key: string;
  /** The tile's name: its title, else its first line when it has more than one. */
  caption: string | null;
  /** What the tile says. */
  lines: string[];
  /** The tile's state and the plugin's words for it ("Running"), when its classes name one. */
  state: { tone: TileTone; words: string } | null;
}

/** The scope of each tile: the reply's rows, or the plugin's rows made from one reply object. */
function tileScopes(
  config: PluginIndexDashboardTiles,
  reply: unknown,
): Record<string, unknown>[] | undefined {
  if (config.rows !== undefined) {
    if (!isObject(reply)) {
      return undefined;
    }
    return config.rows.map((row) => {
      const v = valueOf(row, reply);
      return isObject(v) ? v : {};
    });
  }
  return rowsOf(reply);
}

const rowsHolding = (
  rows: readonly Row[],
  filter: PluginIndexDashboardTiles["filter"],
): Row[] =>
  filter === undefined
    ? [...rows]
    : rows.filter((row) => filter.every((c) => holds(c, row)));

/** The tiles from the reply, in the store's order; undefined when the reply is not a list. */
export function tilesOf(
  config: PluginIndexDashboardTiles,
  reply: unknown,
): Tile[] | undefined {
  const scopes = tileScopes(config, reply);
  if (scopes === undefined) {
    return undefined;
  }
  const sorter = config.store.sorters?.[0];
  const rows = sortRows(
    rowsHolding(scopes, config.filter),
    sorter === undefined ? null : { prop: sorter.prop, dir: sorter.dir },
  );
  return rows.map((row, i) => {
    const title = textOf(config.title, row).trim();
    const lines = config.lines
      .map((line) => textOf(line, row).trim())
      .filter((line) => line !== "");
    const caption = title !== "" ? title : lines.length > 1 ? lines[0] : null;
    const said =
      title !== "" ? lines : lines.length > 1 ? lines.slice(1) : lines;
    const tone = config.tone === null ? null : toneOf(textOf(config.tone, row));
    const words = textOf(config.tooltip, row).trim();
    return {
      key: `${i}:${caption ?? ""}:${said.join(" ")}`,
      caption: caption ?? null,
      lines: said,
      state: tone === null || words === "" ? null : { tone, words },
    };
  });
}

/** A table item's rows, filtered and in order; undefined when the reply is not a list. */
export function tableRowsOf(
  config: PluginIndexDashboardTable,
  reply: unknown,
): Row[] | undefined {
  const rows = rowsOf(reply);
  if (rows === undefined) {
    return undefined;
  }
  const sorter = (config.store.sorters ?? config.sorters ?? [])[0];
  return sortRows(
    rowsHolding(rows, config.filter),
    sorter === undefined ? null : { prop: sorter.prop, dir: sorter.dir },
  );
}

/** A figure item's title and figure. */
export function valueReading(
  config: PluginIndexDashboardValue,
  reply: unknown,
): { title: string; figure: string } {
  const data = withTransform(reply, config.transform);
  const scope = isObject(data) ? data : { value: data };
  return {
    title: textOf(config.title, scope).trim(),
    figure: textOf(config.value, scope).trim(),
  };
}

/** An item's name without the plugin's name in front: "QNAP fan power" in QNAP's card is "Fan power". */
export function shortTitle(title: string, plugin: string): string {
  const lead = `${plugin} `;
  if (
    title.length > lead.length &&
    title.toLowerCase().startsWith(lead.toLowerCase())
  ) {
    const rest = title.slice(lead.length);
    return rest.charAt(0).toUpperCase() + rest.slice(1);
  }
  return title;
}
