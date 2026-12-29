// SPDX-License-Identifier: GPL-3.0-or-later
import type { NetworkDevice } from "@atrium-ui/react-api-omv/generated";
import { describe, expect, it } from "vitest";
import type { ProcessRow } from "../processes/processes.ts";
import {
  busiestByMemory,
  busiestByProcessor,
  busiestPorts,
  programsOf,
} from "./busiest.ts";

const row = (
  command: string,
  cpu: number | null,
  memory: number | null,
): ProcessRow => ({
  key: command,
  pid: 1,
  pidText: "1",
  user: "root",
  command,
  cpu,
  memory,
  state: "S",
  cpuTime: null,
  cpuTimeText: "",
});

describe("programsOf", () => {
  it("adds up the processes of one program and divides by the cores", () => {
    const programs = programsOf(
      [row("smbd", 40, 100), row("smbd", 20, 50), row("nginx", 4, 10)],
      4,
    );
    expect(programs).toEqual([
      { name: "smbd", processes: 2, cpu: 15, memory: 150 },
      { name: "nginx", processes: 1, cpu: 1, memory: 10 },
    ]);
  });

  it("takes one core when the count is unknown, caps at 100 % and skips unread figures", () => {
    const programs = programsOf(
      [row("burn", 150, null), row("x", null, 5), row("  ", 9, 9)],
      null,
    );
    expect(programs).toEqual([
      { name: "burn", processes: 1, cpu: 100, memory: 0 },
      { name: "x", processes: 1, cpu: 0, memory: 5 },
    ]);
  });
});

describe("busiest lists", () => {
  const programs = programsOf(
    [
      row("a", 1, 400),
      row("b", 30, 100),
      row("c", 10, 300),
      row("d", 0, 200),
      row("e", 5, 0),
    ],
    1,
  );

  it("lists the three busiest by processor, and none that are idle", () => {
    expect(busiestByProcessor(programs, 3).map((p) => p.name)).toEqual([
      "b",
      "c",
      "e",
    ]);
    expect(busiestByProcessor(programsOf([row("idle", 0, 9)], 1))).toEqual([]);
  });

  it("lists the three largest by memory", () => {
    expect(busiestByMemory(programs, 3).map((p) => p.name)).toEqual([
      "a",
      "c",
      "d",
    ]);
  });
});

describe("busiestPorts", () => {
  const device = (
    devicename: string,
    link: boolean,
    speed: number,
  ): NetworkDevice =>
    ({
      devicename,
      link,
      speed,
      uuid: "",
      type: "ethernet",
    }) as unknown as NetworkDevice;

  it("lists connected ports with traffic, busiest first, the link speed as the scale", () => {
    const ports = busiestPorts(
      [
        device("eth0", true, 1000),
        device("eth1", true, -1),
        device("eth2", false, 1000),
      ],
      {
        t: 2,
        since: 0,
        interfaces: new Map([
          ["eth0", { rx: 10, tx: 5 }],
          ["eth1", { rx: 100, tx: null }],
          ["eth2", { rx: 999, tx: 999 }],
        ]),
      },
    );
    expect(ports).toEqual([
      { name: "eth1", rx: 100, tx: null, capacity: null },
      { name: "eth0", rx: 10, tx: 5, capacity: 125_000_000 },
    ]);
  });

  it("lists nothing before the first traffic sample", () => {
    expect(busiestPorts([device("eth0", true, 1000)], undefined)).toEqual([]);
  });
});

describe("how many lines", () => {
  it("shows five until the person chooses, and as many as chosen", () => {
    const many = programsOf(
      ["a", "b", "c", "d", "e", "f", "g"].map((n, i) => row(n, i + 1, i + 1)),
      1,
    );
    expect(busiestByProcessor(many)).toHaveLength(5);
    expect(busiestByMemory(many, 10)).toHaveLength(7);
    expect(busiestByMemory(many, 3)).toHaveLength(3);
  });
});
