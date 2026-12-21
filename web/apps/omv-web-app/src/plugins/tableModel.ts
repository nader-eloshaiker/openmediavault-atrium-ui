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

/**
 * The parameters of a store's read. A list read of OMV's (`rpc.common.getlist`) takes the paging
 * and order fields; the table asks for every row (`limit: null`) and orders them itself, as the
 * app's own lists do. Only fields that the call's request names are added.
 */
export function storeParams(
  store: PluginIndexStore,
  call: PluginIndexCall | undefined,
  sorters: PluginIndexSorters | undefined,
  scope: TemplateScope = {},
): Record<string, unknown> {
  const own = paramsOf(store.params, scope);
  const props = propertiesOf(call);
  const first = (store.sorters ?? sorters ?? [])[0];
  const paging: Record<string, unknown> = {};
  if ("start" in props && !("start" in own)) {
    paging.start = 0;
  }
  if ("limit" in props && !("limit" in own)) {
    paging.limit = null;
  }
  if ("sortfield" in props && !("sortfield" in own)) {
    paging.sortfield = first?.prop ?? null;
  }
  if ("sortdir" in props && !("sortdir" in own)) {
    paging.sortdir = first?.dir ?? null;
  }
  if (
    "search" in props &&
    !("search" in own) &&
    call?.request.required !== undefined
  ) {
    const required = call.request.required;
    if (Array.isArray(required) && required.includes("search")) {
      paging.search = null;
    }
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

/** Whether the column is drawn as the row's state (on or off) rather than as a fact. */
export const isStateColumn = (column: PluginIndexColumn) =>
  column.cell === "checkIcon";
