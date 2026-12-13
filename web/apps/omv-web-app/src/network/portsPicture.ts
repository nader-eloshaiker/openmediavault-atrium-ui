// SPDX-License-Identifier: GPL-3.0-or-later
// What the ports picture draws (docs/design/redesign-network.md 1.1), from the Interfaces table's
// rows: the physical ports in the table's order (a bond's or bridge's ports next to each other, since
// its members follow it), a bracket for each bond or bridge over ports, a tag for a VLAN and for a
// bridge over a bond, and the port whose cable runs to this browser. Words are keys, filled in by the
// page; no markup here.
import type { Connection } from "./connection.ts";
import type { DeviceRow } from "./dto.ts";
import type { IfaceListRow } from "./ifaceModel.ts";

export type PortStateKey =
  | { key: "interfaces.picture.new" }
  | { key: "interfaces.picture.notApplied" }
  | { key: "interfaces.picture.notSetUp" }
  | { key: "interfaces.picture.noLink" }
  | { key: "interfaces.picture.link"; speed: number | null };

export interface PicturePort {
  devicename: string;
  kind: "ethernet" | "wifi";
  link: boolean;
  state: PortStateKey;
  tone?: "pending" | "dashed";
  addresses: string[];
}

export interface PictureGroup {
  devicename: string;
  kind: "bond" | "bridge";
  ports: string[];
  addresses: string[];
  pending: boolean;
}

export interface PictureTag {
  devicename: string;
  kind: "vlan" | "bridge";
  on: string;
  vlanId: number | null;
  addresses: string[];
  /** Not applied yet, or a draft on Add an interface. */
  pending?: boolean;
}

export interface PortsPictureModel {
  ports: PicturePort[];
  groups: PictureGroup[];
  tags: PictureTag[];
  thisPort: string | null;
}

const isPort = (row: IfaceListRow) =>
  row.kind === "ethernet" || row.kind === "wifi";

/** The addresses an interface has now: IPv4, then a global IPv6 one. */
export function addressesOf(row: IfaceListRow): string[] {
  const out: string[] = [];
  if (row.ipv4.inUse !== null) {
    out.push(row.ipv4.inUse.text);
  }
  if (row.ipv6.inUse !== null && !row.ipv6.inUse.linkLocal) {
    out.push(row.ipv6.inUse.text);
  }
  return out;
}

/** The ports under an interface, through its members. */
function portsUnder(
  name: string,
  rows: readonly IfaceListRow[],
  seen = new Set<string>(),
): string[] {
  if (seen.has(name)) {
    return [];
  }
  seen.add(name);
  return rows
    .filter((r) => r.partOf === name)
    .flatMap((r) =>
      isPort(r) ? [r.devicename] : portsUnder(r.devicename, rows, seen),
    );
}

/** The port whose cable runs to this browser: the page's interface, or the first linked port under it. */
export function thisPortOf(
  connection: Connection,
  rows: readonly IfaceListRow[],
  devices: readonly DeviceRow[],
): string | null {
  if (
    connection.kind !== "known" &&
    connection.kind !== "probable" &&
    connection.kind !== "unmanaged"
  ) {
    return null;
  }
  const row = rows.find((r) => r.devicename === connection.iface);
  if (row === undefined) {
    return null;
  }
  if (isPort(row)) {
    return row.devicename;
  }
  // A VLAN runs on its parent; a bond or bridge on its ports.
  const base = row.runsOn ?? row.devicename;
  const baseRow = rows.find((r) => r.devicename === base);
  if (baseRow !== undefined && isPort(baseRow)) {
    return baseRow.devicename;
  }
  const under = portsUnder(base, rows);
  const linked = under.find(
    (p) => devices.find((d) => d.devicename === p)?.link === true,
  );
  return linked ?? under[0] ?? null;
}

export function portsPictureModel(
  rows: readonly IfaceListRow[],
  devices: readonly DeviceRow[],
  connection: Connection,
): PortsPictureModel {
  const ports: PicturePort[] = rows.filter(isPort).map((row) => {
    const notSetUp =
      row.partOf === null && row.ipv4.how === "interfaces.how.notSetUp";
    const state: PortStateKey = row.notApplied
      ? { key: "interfaces.picture.notApplied" }
      : notSetUp
        ? { key: "interfaces.picture.notSetUp" }
        : row.connection.kind === "connected"
          ? { key: "interfaces.picture.link", speed: row.connection.speed }
          : { key: "interfaces.picture.noLink" };
    return {
      devicename: row.devicename,
      kind: row.kind === "wifi" ? "wifi" : "ethernet",
      link: row.connection.kind === "connected",
      state,
      tone: row.notApplied ? "pending" : notSetUp ? "dashed" : undefined,
      addresses: addressesOf(row),
    };
  });

  const groups: PictureGroup[] = [];
  const tags: PictureTag[] = [];
  const bondNames = new Set(
    rows.filter((r) => r.kind === "bond").map((r) => r.devicename),
  );
  for (const row of rows) {
    if (row.kind === "bond" || row.kind === "bridge") {
      const overBond =
        row.kind === "bridge" &&
        rows.some(
          (r) => r.partOf === row.devicename && bondNames.has(r.devicename),
        );
      const under = portsUnder(row.devicename, rows);
      if (overBond) {
        const bond = rows.find(
          (r) => r.partOf === row.devicename && bondNames.has(r.devicename),
        );
        tags.push({
          devicename: row.devicename,
          kind: "bridge",
          on: bond?.devicename ?? row.devicename,
          vlanId: null,
          addresses: addressesOf(row),
        });
      } else if (under.length > 0) {
        groups.push({
          devicename: row.devicename,
          kind: row.kind,
          ports: under,
          addresses: addressesOf(row),
          pending: row.notApplied,
        });
      }
    } else if (row.kind === "vlan" && row.runsOn !== null) {
      const device = devices.find((d) => d.devicename === row.devicename);
      tags.push({
        devicename: row.devicename,
        kind: "vlan",
        on: row.runsOn,
        vlanId:
          device !== undefined && device.vlanid >= 0 ? device.vlanid : null,
        addresses: addressesOf(row),
      });
    }
  }

  return {
    ports,
    groups,
    tags,
    thisPort: thisPortOf(connection, rows, devices),
  };
}

/**
 * The table's order (redesign-network 3): interfaces with a problem first, then the rest, each
 * keeping its members under it; within a rank the order enumerateDevicesList gave.
 */
export function problemsFirst(
  rows: readonly IfaceListRow[],
  devices: readonly DeviceRow[],
): IfaceListRow[] {
  const blocks: IfaceListRow[][] = [];
  for (const row of rows) {
    if (row.depth === 0 || blocks.length === 0) {
      blocks.push([row]);
    } else {
      blocks[blocks.length - 1]?.push(row);
    }
  }
  const rank = (block: IfaceListRow[]) => {
    let worst = 2;
    for (const row of block) {
      const device = devices.find((d) => d.devicename === row.devicename);
      const setUp = row.settings !== null;
      if (setUp && device !== undefined && !device.link) {
        worst = Math.min(worst, 0);
      } else if (row.notApplied) {
        worst = Math.min(worst, 1);
      }
    }
    return worst;
  };
  return blocks
    .map((block, n) => ({ block, n, rank: rank(block) }))
    .sort((a, b) => a.rank - b.rank || a.n - b.n)
    .flatMap((b) => b.block);
}

/** What Add an interface will make, as far as the form has it (redesign-network 5). */
export interface NewInterfacePlan {
  kind: "ethernet" | "wifi" | "bond" | "vlan" | "bridge";
  /** The name the NAS will give it ("bond1"), or "" until the form knows it. */
  name: string;
  /** A port or Wi-Fi device chosen, or a bond's or bridge's members. */
  members: readonly string[];
  /** A VLAN's parent. */
  parent: string | null;
  vlanId: number | null;
}

/**
 * The NAS's picture with the new interface drawn as it will be, in the pending stroke: the chosen port
 * marked New, the chosen ports bracketed for a bond or bridge (a bond under a bridge as its tag), the
 * tag on its parent for a VLAN. Nothing is drawn until something is chosen.
 */
export function withNewInterface(
  model: PortsPictureModel,
  plan: NewInterfacePlan,
): PortsPictureModel {
  // "" until the form knows the name: the picture then says "New VLAN".
  const name = plan.name;
  const isPortId = (id: string) => model.ports.some((p) => p.devicename === id);
  const isGroupId = (id: string) =>
    model.groups.some((g) => g.devicename === id);
  if (plan.kind === "ethernet" || plan.kind === "wifi") {
    const chosen = plan.members[0];
    return {
      ...model,
      ports: model.ports.map((p) =>
        p.devicename === chosen
          ? { ...p, tone: "pending", state: { key: "interfaces.picture.new" } }
          : p,
      ),
    };
  }
  if (plan.kind === "vlan") {
    if (
      plan.parent === null ||
      !(isPortId(plan.parent) || isGroupId(plan.parent))
    ) {
      return model;
    }
    return {
      ...model,
      tags: [
        ...model.tags,
        {
          devicename: name,
          kind: "vlan",
          on: plan.parent,
          vlanId: plan.vlanId,
          addresses: [],
          pending: true,
        },
      ],
    };
  }
  const ports = plan.members.filter(isPortId);
  const groups = plan.members.filter(isGroupId);
  const next: PortsPictureModel = { ...model };
  if (ports.length > 0) {
    next.groups = [
      ...model.groups,
      {
        devicename: name,
        kind: plan.kind,
        ports,
        addresses: [],
        pending: true,
      },
    ];
  }
  if (plan.kind === "bridge") {
    next.tags = [
      ...model.tags,
      ...groups.map((on) => ({
        devicename: name,
        kind: "bridge" as const,
        on,
        vlanId: null,
        addresses: [],
        pending: true,
      })),
    ];
  }
  return next;
}
