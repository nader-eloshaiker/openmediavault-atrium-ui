// SPDX-License-Identifier: GPL-3.0-or-later
// A plugin's table as data (plugin contracts, section 3): the read its store makes, its rows in
// order, the name of a row, and the text of a cell. Pure.
import type {
  PluginIndexCall,
  PluginIndexColumn,
  PluginIndexSorters,
  PluginIndexStore,
  PluginIndexTableConfig,
} from "@atrium-ui/react-api-omv/generated";
import {
  paramsOf,
  readPath,
  textOf,
  textOfValue,
  valueOf,
  type TemplateScope,
} from "./template.ts";

export type Row = Readonly<Record<string, unknown>>;

/** A column and its direction, as the reader sorts the table. */
export interface TableSort {
  prop: string;
  dir: "asc" | "desc";
}

const propertiesOf = (
  call: PluginIndexCall | undefined,
): Record<string, unknown> => {
  const props = call?.request.properties;
  return typeof props === "object" && props !== null
    ? (props as Record<string, unknown>)
    : {};
};

const requiredOf = (call: PluginIndexCall | undefined): readonly unknown[] => {
  const required = call?.request.required;
  return Array.isArray(required) ? required : [];
};

/**
 * Whether a store's call is a list read of OMV's: its request is OMV's `rpc.common.getlist` (or a
 * plugin's own `*.getlist` datamodel), or it names the paging fields `start` and `limit`, as the tool
 * writes them for a list method that checks nothing (OMV's datatable page always sends them).
 */
export function isListRead(call: PluginIndexCall | undefined): boolean {
  const datamodel = call?.request["x-omv-datamodel"];
  const props = propertiesOf(call);
  return (
    (typeof datamodel === "string" && /(^|\.)getlist$/i.test(datamodel)) ||
    ("start" in props && "limit" in props)
  );
}

/**
 * The parameters of a store's read. A list read (`isListRead`) asks for every row from the first,
 * `start: 0, limit: -1`, as OMV's datatable page does, and the table orders the rows itself. The
 * order fields go only where there is an order to give or the request requires them, and only
 * fields that the call's request names are added: the transport checks the request against it.
 * The store's own parameters win.
 */
export function storeParams(
  store: PluginIndexStore,
  call: PluginIndexCall | undefined,
  sorters: PluginIndexSorters | undefined,
  scope: TemplateScope = {},
): Record<string, unknown> {
  const own = paramsOf(store.params, scope);
  const props = propertiesOf(call);
  const required = requiredOf(call);
  const first = (store.sorters ?? sorters ?? [])[0];
  const paging: Record<string, unknown> = {};
  const add = (name: string, value: unknown) => {
    if (name in props && !(name in own)) {
      paging[name] = value;
    }
  };
  if (isListRead(call)) {
    add("start", 0);
    add("limit", -1);
  }
  if (first !== undefined || required.includes("sortfield")) {
    add("sortfield", first?.prop ?? null);
  }
  if (first !== undefined || required.includes("sortdir")) {
    add("sortdir", first?.dir ?? null);
  }
  if (required.includes("search")) {
    add("search", null);
  }
  return { ...paging, ...own };
}

/** The table's first order: its store's or its own sorters, else none. */
export function firstSort(config: PluginIndexTableConfig): TableSort | null {
  const first = (config.store.sorters ?? config.sorters ?? [])[0];
  return first === undefined ? null : { prop: first.prop, dir: first.dir };
}

const collator = new Intl.Collator(undefined, {
  numeric: true,
  sensitivity: "base",
});

function compare(a: unknown, b: unknown): number {
  if (typeof a === "number" && typeof b === "number") {
    return a - b;
  }
  if (typeof a === "boolean" && typeof b === "boolean") {
    return Number(b) - Number(a);
  }
  return collator.compare(textOfValue(a), textOfValue(b));
}

/** The rows in the reader's order; a stable sort, so equal rows keep the backend's order. */
export function sortRows(rows: readonly Row[], sort: TableSort | null): Row[] {
  if (sort === null) {
    return [...rows];
  }
  const sign = sort.dir === "asc" ? 1 : -1;
  return rows
    .map((row, i) => ({ row, i }))
    .sort(
      (x, y) =>
        sign *
          compare(readPath(x.row, sort.prop), readPath(y.row, sort.prop)) ||
        x.i - y.i,
    )
    .map(({ row }) => row);
}

/** The columns the table shows. */
export const shownColumns = (
  config: PluginIndexTableConfig,
): PluginIndexColumn[] => config.columns.filter((c) => c.hidden !== true);

/**
 * The name a row goes by (the plugin's `rowEnumFmt`), for a confirmation and a row's labels: the
 * plugin's own template, else the first text column's value, else empty.
 */
export function rowNameOf(config: PluginIndexTableConfig, row: Row): string {
  if (config.rowName !== undefined) {
    const name = textOf(config.rowName, row).trim();
    if (name !== "") {
      return name;
    }
  }
  const column = shownColumns(config).find((c) => c.cell === "text");
  return column === undefined
    ? ""
    : textOfValue(readPath(row, column.prop)).trim();
}

/** The fields that name a thing in OMV's and the plugins' answers, the surest first. */
const NAME_FIELDS = [
  "name",
  "label",
  "title",
  "device",
  "devicefile",
  "description",
  "id",
] as const;

/** A UUID is an identifier, not a name a reader knows a row by. */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu;

/** A value that can stand as a row's title: short text on one line, not a UUID. */
function titleText(value: unknown, longest: number): string {
  if (typeof value !== "string" && typeof value !== "number") {
    return "";
  }
  const text = String(value).trim();
  return text === "" ||
    text.length > longest ||
    text.includes("\n") ||
    UUID.test(text)
    ? ""
    : text;
}

/**
 * The title a row goes by, from its data (plugin contracts, section 3, "Row titles"): the plugin's
 * own name for a row (`rowEnumFmt`); else the first of the table's text columns that has a value in
 * this row, in the plugin's order of columns (QNAP's overview: a fan group by its "What", a sensor
 * under it by its "Sensor"); else the first field of the row that names things (`name`, `label`,
 * `title`, `device`, `devicefile`, `description`, `id`); else the row's first short text. Empty
 * when the row has none: the table then numbers the row.
 */
export function rowTitleOf(config: PluginIndexTableConfig, row: Row): string {
  const own = rowNameOf(config, row);
  if (own !== "") {
    return own;
  }
  for (const column of shownColumns(config)) {
    if (column.cell === "text") {
      const text = titleText(readPath(row, column.prop), 200);
      if (text !== "") {
        return text;
      }
    }
  }
  for (const field of NAME_FIELDS) {
    const text = titleText(row[field], 80);
    if (text !== "") {
      return text;
    }
  }
  for (const value of Object.values(row)) {
    const text = typeof value === "string" ? titleText(value, 40) : "";
    if (text !== "") {
      return text;
    }
  }
  return "";
}

/**
 * The plugin's own word for one of a table's rows, from the page's title when it is a plural noun
 * of one to three words ("Ban Rules" gives "Ban Rule", "Disks" gives "Disk"); null otherwise
 * ("Overview", "Status").
 */
export function rowNounOf(pageName: string): string | null {
  const words = pageName.trim().split(/\s+/u);
  const last = words.at(-1) ?? "";
  if (
    words.length > 3 ||
    !/^[\p{L} -]+$/u.test(pageName.trim()) ||
    last.length < 4
  ) {
    return null;
  }
  let one: string | null = null;
  if (/ies$/iu.test(last)) {
    one = `${last.slice(0, -3)}y`;
  } else if (/(?:ss|us|is)$/iu.test(last)) {
    one = null;
  } else if (/(?:x|ch|sh|ss)es$/iu.test(last)) {
    one = last.slice(0, -2);
  } else if (/s$/iu.test(last)) {
    one = last.slice(0, -1);
  }
  return one === null ? null : [...words.slice(0, -1), one].join(" ");
}

/**
 * The page's title as the words of its empty state, "No snapshot jobs yet." for "Snapshot Jobs": a
 * word in title case goes to lower case, a name in capitals ("SMB") stays. Null when the title is
 * not a plural noun (rowNounOf), so the empty state says it in general words.
 */
export function emptyNounOf(pageName: string): string | null {
  return rowNounOf(pageName) === null ? null : inRunningText(pageName);
}

/** A title's words as they read in a sentence: "Snapshot Job" -> "snapshot job", "SMB" stays. */
export const inRunningText = (title: string): string =>
  title
    .trim()
    .split(/\s+/u)
    .map((word) => (/^\p{Lu}\p{Ll}+$/u.test(word) ? word.toLowerCase() : word))
    .join(" ");

/** What a gauge shows (a `progressBar` cell, as OMV's progress bar reads it). */
export interface Gauge {
  /** The level, 0 to 100; null when the row's value is not a number. */
  value: number | null;
  /** The plugin's own words for it (`cellTemplateConfig.text`), else the level as a percentage. */
  text: string;
  /** Past the plugin's warning threshold: a threshold above 0 that the level reaches. */
  warning: boolean;
}

const numberOf = (value: unknown): number | null => {
  const raw = textOfValue(value).trim();
  const n = raw === "" ? Number.NaN : Number(raw);
  return Number.isFinite(n) ? n : null;
};

/** A level as text, with one decimal place as OMV shows it, and none for a whole number. */
const percentText = (n: number): string =>
  `${Number.isInteger(n) ? String(n) : n.toFixed(1)} %`;

/** The gauge a cell draws: the column's value against 0 to 100, its words, and its threshold. */
export function gaugeOf(
  column: PluginIndexColumn,
  value: unknown,
  row: Row,
): Gauge {
  const n = numberOf(value);
  const level = n === null ? null : Math.max(0, Math.min(100, n));
  const own = textOf(column.cellConfig?.text, row).trim();
  const threshold = numberOf(valueOf(column.cellConfig?.warningThreshold, row));
  return {
    value: level,
    text: own !== "" ? own : n === null ? "" : percentText(n),
    warning:
      n !== null && threshold !== null && threshold > 0 && n >= threshold,
  };
}

/** Whether the column is drawn as a gauge in its own place in the row. */
export const isGaugeColumn = (column: PluginIndexColumn) =>
  column.cell === "progressBar";

/** The value a cell shows. */
export const cellValue = (column: PluginIndexColumn, row: Row): unknown =>
  readPath(row, column.prop);

/** The kinds a shapeShifter cell's value may name; any other is drawn as text. */
const SHAPES = [
  "text",
  "html",
  "bold",
  "placeholder",
  "notAvailable",
  "join",
  "checkIcon",
  "progressBar",
  "localeDateTime",
  "relativeTime",
] as const;
export type CellShape = (typeof SHAPES)[number];

/**
 * What a shapeShifter cell shows: the row's value names its own kind (`{type, value, text}`), as
 * OMV's cell does. An unknown kind, or a value that is not such an object, is text. `html` is text
 * too: its characters are shown as they are, never as markup (UI-2).
 */
export function shapeOf(value: unknown): {
  kind: CellShape;
  value: unknown;
  text: string;
} {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return { kind: "text", value, text: "" };
  }
  const v = value as Record<string, unknown>;
  const type = typeof v.type === "string" ? v.type : "";
  const kind = (SHAPES as readonly string[]).includes(type)
    ? (type as CellShape)
    : "text";
  return {
    kind,
    value: Object.hasOwn(v, "value") ? v.value : undefined,
    text: typeof v.text === "string" ? v.text : "",
  };
}

/** The items of a chip or list cell: a list as it is, or text split at its separator. */
export function cellItems(column: PluginIndexColumn, row: Row): string[] {
  const v = cellValue(column, row);
  if (Array.isArray(v)) {
    return v.map(textOfValue).filter((s) => s.trim() !== "");
  }
  const separator = column.cellConfig?.separator;
  const text = textOfValue(v);
  return (
    separator === undefined || separator === "" ? [text] : text.split(separator)
  )
    .map((s) => s.trim())
    .filter((s) => s !== "");
}

/** Where a table's row ids are: the store's `rowId`, else `uuid`. */
export const rowIdOf = (
  config: PluginIndexTableConfig,
  row: Row,
  index: number,
): string => {
  const id = textOfValue(readPath(row, config.rowId ?? "uuid"));
  return id === "" ? String(index) : id;
};

/** Whether the column is an on/off mark (a check icon). */
export const isStateColumn = (column: PluginIndexColumn) =>
  column.cell === "checkIcon";

/**
 * The one column drawn as the row's state: the on/off column named `enable` (or `enabled`), else the
 * first on/off column. Another on/off column (a snapshot job's "Recursive") is a fact with its name,
 * never a second state beside it ("On" "Off" read as a contradiction).
 */
export function stateColumnOf(
  columns: readonly PluginIndexColumn[],
): PluginIndexColumn | undefined {
  const marks = columns.filter(isStateColumn);
  return (
    marks.find((c) => c.prop === "enable" || c.prop === "enabled") ?? marks[0]
  );
}
