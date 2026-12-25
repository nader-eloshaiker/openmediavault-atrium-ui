// SPDX-License-Identifier: GPL-3.0-or-later
// Diagnostics > Performance statistics (slice 24; UI-10, third exception, owner 2026-12-25): which
// of openmediavault's own graph pictures each tab shows. The names are the classic interface's
// (workbench performance-statistic-*-rrd-page, OMV 8.9.4): four fixed in code, and one per network
// interface and per mounted file system, made from the names OMV's own list reads give. The picture's
// address is never built here: the transport's graphImageAddress takes the name, checks it again
// and refuses any name that is not letters, digits, "-" and "_" (a VLAN's "eth0.10", a mount point
// with a dot), which the page then shows as a note with no picture. Pure.

/** The tabs, each a route of its own, with the classic interface's path segment as its name. */
export const PERF_TABS = [
  "cpu",
  "load",
  "memory",
  "network-interfaces",
  "df",
  "uptime",
] as const;

export type PerfTab = (typeof PERF_TABS)[number];

/** The tabs with one fixed graph, and its name, as the classic pages give it. */
export const FIXED_GRAPHS = {
  cpu: "cpu-0",
  load: "load",
  memory: "memory",
  uptime: "uptime",
} as const satisfies Partial<Record<PerfTab, string>>;

export type FixedTab = keyof typeof FIXED_GRAPHS;

export const isFixedTab = (tab: PerfTab): tab is FixedTab =>
  Object.hasOwn(FIXED_GRAPHS, tab);

/**
 * A file system's graph name, as the classic page makes it: "df-root" for "/", else the mount point
 * without its first character, every "/" made a "-" ("/srv/dev-disk-by-uuid-1234" gives
 * "df-srv-dev-disk-by-uuid-1234").
 */
export function fileSystemGraphName(mountpoint: string): string {
  if (mountpoint === "/") {
    return "df-root";
  }
  return `df-${mountpoint.slice(1).replaceAll("/", "-")}`;
}

/** A network interface's graph name, as the classic page makes it: its name unchanged. */
export const interfaceGraphName = (devicename: string): string =>
  `interface-${devicename}`;

/** One graph of a tab with a graph per item: its name, and the item's name for people. */
export interface ItemGraph {
  /** The graph's name, as the classic page makes it; the transport may still refuse it. */
  graph: string;
  /** The item's name for people: the interface's name, or the file system's. */
  label: string;
  /** Set for the file system that holds the system ("/"). */
  system?: boolean;
  /** The file system's mount point, for its facts. */
  mountpoint?: string;
}

/** The interfaces' graphs, by interface name, each name once. */
export function interfaceGraphs(
  rows: readonly { devicename: string }[],
): ItemGraph[] {
  const names = [...new Set(rows.map((r) => r.devicename))].filter(
    (name) => name !== "",
  );
  return names
    .sort((a, b) => a.localeCompare(b, "en", { numeric: true }))
    .map((name) => ({ graph: interfaceGraphName(name), label: name }));
}

/**
 * The file systems' graphs: the one that holds the system first, then by name. `nameOf` gives a
 * file system's name for people (its label, else its type on its device).
 */
export function fileSystemGraphs<
  Row extends { mountpoint: string | null | undefined },
>(rows: readonly Row[], nameOf: (row: Row) => string): ItemGraph[] {
  const seen = new Set<string>();
  const out: ItemGraph[] = [];
  for (const row of rows) {
    const mountpoint = row.mountpoint ?? "";
    if (!mountpoint.startsWith("/") || seen.has(mountpoint)) {
      continue;
    }
    seen.add(mountpoint);
    out.push({
      graph: fileSystemGraphName(mountpoint),
      label: nameOf(row),
      mountpoint,
      ...(mountpoint === "/" ? { system: true } : {}),
    });
  }
  return out.sort(
    (a, b) =>
      Number(b.system === true) - Number(a.system === true) ||
      a.label.localeCompare(b.label, "en", { numeric: true }) ||
      (a.mountpoint ?? "").localeCompare(b.mountpoint ?? ""),
  );
}

/** The item a tab shows: the one chosen when it is still listed, else the first. */
export function shownItem(
  items: readonly ItemGraph[],
  chosen: string | undefined,
): ItemGraph | undefined {
  return items.find((i) => i.graph === chosen) ?? items[0];
}
