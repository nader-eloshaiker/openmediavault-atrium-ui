// SPDX-License-Identifier: GPL-3.0-or-later
// A plugin's live chart (OMV's livechart widget, openmediavault 8.10) as data: each reading becomes
// one sample per series, kept for the chart's window. A `value` series is the field times its scale;
// a `counter` is its rate per second since the last reading; a `ratio` is the change of one counter
// over the change of another. A list reply has one entry per key; the chart shows the entry fixed
// by the plugin, or the one the person chose, or the busiest, which changes only when another is
// `hysteresis` times as busy. It follows OMV's own rules, so a chart reads the same in both
// interfaces. Pure, except that the state is changed in place by `addReading`.
import type { PluginIndexDashboardLive } from "@atrium-ui/react-api-omv/generated";
import { isObject, rowsOf } from "../plugins/values.ts";
import { withTransform } from "./itemModel.ts";

type Row = Record<string, unknown>;

interface Counters {
  prop: bigint | null;
  per: bigint | null;
}

export interface LiveSample {
  t: number;
  values: (number | null)[];
}

interface Entity {
  /** When the entity was last read. */
  t: number;
  item: Row;
  counters: Counters[];
  samples: LiveSample[];
}

export interface LiveState {
  entities: Map<string, Entity>;
  /** The keys of the last reading, in its order. */
  keys: string[];
  /** The busiest entry as last chosen, kept until another is clearly busier. */
  autoKey: string | null;
  lastTime: number;
}

export const emptyLive = (): LiveState => ({
  entities: new Map(),
  keys: [],
  autoKey: null,
  lastTime: Number.NEGATIVE_INFINITY,
});

/** A dotted path into a row: "stats.rx_bytes". */
function at(row: Row, path: string): unknown {
  let v: unknown = row;
  for (const part of path.split(".")) {
    if (!isObject(v)) {
      return undefined;
    }
    v = v[part];
  }
  return v;
}

function toNumber(v: unknown): number | null {
  if (typeof v === "number") {
    return Number.isFinite(v) ? v : null;
  }
  if (typeof v === "string" && v.trim() !== "") {
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

/** A counter as an exact integer: counters pass 2^53 on a busy disk. */
function toBigInt(v: unknown): bigint | null {
  if (typeof v === "bigint") {
    return v;
  }
  if (typeof v === "number" && Number.isFinite(v)) {
    return BigInt(Math.trunc(v));
  }
  if (typeof v === "string" && /^\s*-?\d+\s*$/u.test(v)) {
    return BigInt(v.trim());
  }
  return null;
}

/** How far a counter moved; null when either reading is missing or the counter started again. */
function delta(previous: bigint | null, current: bigint | null): bigint | null {
  if (previous === null || current === null || current < previous) {
    return null;
  }
  return current - previous;
}

/** The entries of a reply: one for a `reply` chart, one per key for a `rows` chart. */
export function entriesOf(
  config: PluginIndexDashboardLive,
  reply: unknown,
): { key: string; item: Row }[] {
  if (config.source === "reply") {
    const data = withTransform(reply, config.transform);
    return isObject(data) ? [{ key: "", item: data }] : [];
  }
  const rows = rowsOf(reply) ?? [];
  const transform = config.store?.transform;
  const out: { key: string; item: Row }[] = [];
  for (const raw of rows) {
    const data = withTransform(raw, transform);
    if (!isObject(data)) {
      continue;
    }
    const key = at(data, config.key ?? "");
    if (key !== undefined && key !== null && key !== "") {
      out.push({ key: String(key), item: data });
    }
  }
  return out;
}

function readSeries(
  config: PluginIndexDashboardLive,
  item: Row,
  previous: Entity | undefined,
  t: number,
  maxGapMs: number,
): { counters: Counters[]; values: (number | null)[] } {
  const counters = config.series.map((s) => ({
    prop:
      s.kind === "counter" || s.kind === "ratio"
        ? toBigInt(at(item, s.prop))
        : null,
    per: s.kind === "ratio" && s.per ? toBigInt(at(item, s.per)) : null,
  }));
  const prev =
    previous !== undefined && t > previous.t && t - previous.t <= maxGapMs
      ? previous
      : undefined;
  const seconds = prev === undefined ? 0 : (t - prev.t) / 1000;
  const values = config.series.map((s, i): number | null => {
    const now = counters[i] as Counters;
    const before = prev?.counters[i];
    if (s.kind === "counter") {
      const diff = before === undefined ? null : delta(before.prop, now.prop);
      return diff === null ? null : (Number(diff) / seconds) * s.scale;
    }
    if (s.kind === "ratio") {
      const top = before === undefined ? null : delta(before.prop, now.prop);
      const bottom = before === undefined ? null : delta(before.per, now.per);
      return top === null || bottom === null || bottom === 0n
        ? null
        : (Number(top) / Number(bottom)) * s.scale;
    }
    const value = toNumber(at(item, s.prop));
    return value === null ? null : value * s.scale;
  });
  return { counters, values };
}

/** Takes one reading at time `t` (milliseconds) into the state. */
export function addReading(
  state: LiveState,
  config: PluginIndexDashboardLive,
  reply: unknown,
  t: number,
): void {
  // A reading is taken once: drawing the same reply again adds nothing.
  if (t <= state.lastTime) {
    return;
  }
  const windowMs = config.window * 1000;
  const keepMs = Math.max(config.window, config.selection.window) * 1000;
  const entries = entriesOf(config, reply);
  for (const { key, item } of entries) {
    const entity = state.entities.get(key);
    const { counters, values } = readSeries(config, item, entity, t, windowMs);
    const samples = (entity?.samples ?? []).filter((s) => s.t >= t - keepMs);
    if (values.some((v) => v !== null)) {
      samples.push({ t, values });
    }
    state.entities.set(key, { t, item, counters, samples });
  }
  for (const [key, entity] of state.entities) {
    if (entity.t < t - keepMs) {
      state.entities.delete(key);
    }
  }
  state.keys = entries.map((e) => e.key);
  state.lastTime = t;
  state.autoKey = busiest(state, config);
}

/** How busy an entry was: the mean, over the rated window, of the sum of its series' sizes. */
function score(entity: Entity | undefined, since: number): number {
  const samples = (entity?.samples ?? []).filter((s) => s.t >= since);
  if (samples.length === 0) {
    return 0;
  }
  const sums = samples.map((s) =>
    s.values.reduce<number>(
      (sum, v) => sum + (v === null ? 0 : Math.abs(v)),
      0,
    ),
  );
  return sums.reduce((a, b) => a + b, 0) / sums.length;
}

/** The busiest entry, kept until another is `hysteresis` times as busy; null when none is read. */
function busiest(
  state: LiveState,
  config: PluginIndexDashboardLive,
): string | null {
  const since = state.lastTime - config.selection.window * 1000;
  let best: string | null = null;
  let bestScore = -1;
  const scores = new Map<string, number>();
  for (const key of state.keys) {
    const s = score(state.entities.get(key), since);
    scores.set(key, s);
    if (s > bestScore) {
      best = key;
      bestScore = s;
    }
  }
  if (best === null) {
    return null;
  }
  const current = state.autoKey;
  if (current !== null && current !== best && scores.has(current)) {
    const kept = scores.get(current) ?? 0;
    return bestScore > kept * config.selection.hysteresis ? best : current;
  }
  return best;
}

/**
 * The key of the entry to show: the one entry of a `reply` chart; the plugin's fixed one; else
 * `chosen`, the person's pick, while it is still read; else the busiest. Null when there is nothing
 * to show.
 */
export function shownKey(
  state: LiveState,
  config: PluginIndexDashboardLive,
  chosen: string | null,
): string | null {
  if (config.source === "reply") {
    return state.keys.includes("") ? "" : null;
  }
  const fixed = config.selection.fixed;
  if (fixed !== null) {
    return state.keys.includes(fixed) ? fixed : null;
  }
  if (chosen !== null && state.keys.includes(chosen)) {
    return chosen;
  }
  return state.autoKey;
}

/** The readings of each series of one entry, oldest first: `{ t, v }` with `v` null for a gap. */
export function seriesPoints(
  state: LiveState,
  key: string | null,
  config: PluginIndexDashboardLive,
): { t: number; v: number | null }[][] {
  const entity = key === null ? undefined : state.entities.get(key);
  const since = state.lastTime - config.window * 1000;
  const samples = (entity?.samples ?? []).filter((s) => s.t >= since);
  return config.series.map((_, i) =>
    samples.map((s) => ({ t: s.t, v: s.values[i] ?? null })),
  );
}

/** The entry's fields, for its subtitle and the series' words; empty when nothing is shown. */
export const shownItem = (state: LiveState, key: string | null): Row =>
  (key === null ? undefined : state.entities.get(key)?.item) ?? {};
