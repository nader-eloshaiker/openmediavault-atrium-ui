// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import type { Connection } from "./connection.ts";
import type { DeviceRow } from "./dto.ts";
import type { IfaceListRow } from "./ifaceModel.ts";
import {
  portsPictureModel,
  problemsFirst,
  thisPortOf,
  withNewInterface,
} from "./portsPicture.ts";

const row = (
  devicename: string,
  more: Partial<IfaceListRow> = {},
): IfaceListRow => ({
  devicename,
  kind: "ethernet",
  depth: 0,
  thisPage: false,
  partOf: null,
  runsOn: null,
  connection: { kind: "connected", speed: 1000 },
  ipv4: { how: "interfaces.how.dhcp", inUse: null },
  ipv6: { how: "interfaces.how.off", inUse: null },
  notApplied: false,
  settings: null,
  ...more,
});

const device = (devicename: string, link = true, vlanid = -1) =>
  ({ devicename, link, vlanid }) as DeviceRow;

const known = (iface: string): Connection => ({
  kind: "known",
  host: "192.0.2.20",
  iface,
  address: "192.0.2.20",
  family: 4,
  network: null,
  under: [],
});

const layers = [
  row("bond0", { kind: "bond" }),
  row("enp3s0", { depth: 1, partOf: "bond0" }),
  row("enp4s0", { depth: 1, partOf: "bond0" }),
  row("bond0.20", { kind: "vlan", runsOn: "bond0" }),
  row("enp2s0"),
];
const devices = [
  device("bond0"),
  device("enp3s0", false),
  device("enp4s0"),
  device("bond0.20", true, 20),
  device("enp2s0"),
];

describe("the ports picture's model (redesign-network 1.1)", () => {
  it("draws the ports, a bond as a group over its ports and a VLAN as a tag on it", () => {
    const model = portsPictureModel(layers, devices, known("enp2s0"));
    expect(model.ports.map((p) => p.devicename)).toEqual([
      "enp3s0",
      "enp4s0",
      "enp2s0",
    ]);
    expect(model.groups).toEqual([
      expect.objectContaining({
        devicename: "bond0",
        ports: ["enp3s0", "enp4s0"],
      }),
    ]);
    expect(model.tags).toEqual([
      expect.objectContaining({
        devicename: "bond0.20",
        on: "bond0",
        vlanId: 20,
      }),
    ]);
    expect(model.thisPort).toBe("enp2s0");
  });

  it("runs this page's cable to the first port with a link under a VLAN's bond", () => {
    expect(thisPortOf(known("bond0.20"), layers, devices)).toBe("enp4s0");
  });

  it("draws no cable when this page cannot tell which interface it uses", () => {
    expect(
      thisPortOf(
        { kind: "nameOnly", host: "nas", nameForm: "short" } as Connection,
        layers,
        devices,
      ),
    ).toBeNull();
  });

  it("puts an interface with a problem first, keeping its members under it", () => {
    const ordered = problemsFirst(
      [...layers, row("enp5s0", { settings: {} as IfaceListRow["settings"] })],
      [...devices, device("enp5s0", false)],
    );
    expect(ordered.map((r) => r.devicename)).toEqual([
      "enp5s0",
      "bond0",
      "enp3s0",
      "enp4s0",
      "bond0.20",
      "enp2s0",
    ]);
  });
});

describe("withNewInterface", () => {
  const base = {
    ports: [
      {
        devicename: "enp2s0",
        kind: "ethernet" as const,
        link: true,
        state: { key: "interfaces.picture.link" as const, speed: 1000 },
        addresses: [],
      },
      {
        devicename: "enp3s0",
        kind: "ethernet" as const,
        link: false,
        state: { key: "interfaces.picture.notSetUp" as const },
        tone: "dashed" as const,
        addresses: [],
      },
    ],
    groups: [],
    tags: [],
    thisPort: "enp2s0",
  };

  it("marks a chosen port New, in the pending stroke", () => {
    const next = withNewInterface(base, {
      kind: "ethernet",
      name: "enp3s0",
      members: ["enp3s0"],
      parent: null,
      vlanId: null,
    });
    expect(next.ports[1]).toMatchObject({
      tone: "pending",
      state: { key: "interfaces.picture.new" },
    });
    expect(next.ports[0]).toEqual(base.ports[0]);
  });

  it("brackets a bond's ports, and draws nothing before any is chosen", () => {
    const plan = {
      kind: "bond" as const,
      name: "bond0",
      members: [] as string[],
      parent: null,
      vlanId: null,
    };
    expect(withNewInterface(base, plan).groups).toEqual([]);
    expect(
      withNewInterface(base, { ...plan, members: ["enp2s0", "enp3s0"] }).groups,
    ).toEqual([
      {
        devicename: "bond0",
        kind: "bond",
        ports: ["enp2s0", "enp3s0"],
        addresses: [],
        pending: true,
      },
    ]);
  });

  it("tags a VLAN on its parent, its name empty until the form knows it", () => {
    const next = withNewInterface(base, {
      kind: "vlan",
      name: "",
      members: [],
      parent: "enp2s0",
      vlanId: null,
    });
    expect(next.tags).toEqual([
      {
        devicename: "",
        kind: "vlan",
        on: "enp2s0",
        vlanId: null,
        addresses: [],
        pending: true,
      },
    ]);
  });
});
