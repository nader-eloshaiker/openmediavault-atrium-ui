// SPDX-License-Identifier: GPL-3.0-or-later
// What uses the NAS now (owner, 2026-12-29: "make it obvious what is consuming memory and processor
// cycles, do this for network traffic too. keep it lite weight"): the busiest programs by processor
// and by memory, from one System.getTopInfo reply, and the busiest network ports, from the shell's
// last traffic sample. Pure, so each rule is tested.
//
// A program runs as many processes (each Samba client gets its own smbd), so processes are added up
// by program name: "smbd, 4 processes" says more than four lines of smbd. `top` gives processor use
// per core (100 % is one core busy); divided by the number of cores, it is a share of the whole
// processor, the scale of the chart above it. OMV reports no traffic per program, so the network
// list is per port.
//
// ZFS's cache is not a program, so it is not in these lists: the memory chart and the line over the
// memory list show it (dashboard/zfsCache.ts).
import type { NetworkDevice } from "@atrium-ui/react-api-omv/generated";
import type { TrafficSample } from "../live/liveSamples.ts";
import type { ProcessRow } from "../processes/processes.ts";
import { bandInterfaces } from "./dashboard.ts";

/** How many programs and ports each list can show; the person chooses (useBusiestCountStore). */
export const BUSIEST_COUNTS = [3, 5, 10] as const;
export type BusiestCount = (typeof BUSIEST_COUNTS)[number];

/** How many each list shows until the person chooses. */
export const BUSIEST_COUNT: BusiestCount = 5;

/** How often the dashboard reads the programs: lighter than the Processes page's 5 s. */
export const BUSIEST_POLL_MS = 10_000;

export interface BusyProgram {
  name: string;
  /** How many processes of the program were added up. */
  processes: number;
  /** Share of the whole processor, percent, 0 to 100. */
  cpu: number;
  /** Resident memory, bytes. */
  memory: number;
}

/** The processes added up by program name, in no particular order. */
export function programsOf(
  rows: readonly ProcessRow[],
  cores: number | null,
): BusyProgram[] {
  const perCore = cores !== null && cores > 0 ? cores : 1;
  const byName = new Map<string, BusyProgram>();
  for (const row of rows) {
    const name = row.command.trim();
    if (name === "") {
      continue;
    }
    const program = byName.get(name) ?? {
      name,
      processes: 0,
      cpu: 0,
      memory: 0,
    };
    program.processes += 1;
    program.cpu += Math.max(0, row.cpu ?? 0) / perCore;
    program.memory += Math.max(0, row.memory ?? 0);
    byName.set(name, program);
  }
  return [...byName.values()].map((p) => ({ ...p, cpu: Math.min(100, p.cpu) }));
}

const top = (
  programs: readonly BusyProgram[],
  value: (p: BusyProgram) => number,
  count: number,
): BusyProgram[] =>
  programs
    .filter((p) => value(p) > 0)
    .sort((a, b) => value(b) - value(a) || a.name.localeCompare(b.name))
    .slice(0, count);

/** The programs using the most processor now, busiest first; none that use none. */
export const busiestByProcessor = (
  programs: readonly BusyProgram[],
  count: number = BUSIEST_COUNT,
): BusyProgram[] => top(programs, (p) => p.cpu, count);

/** The programs holding the most memory, largest first. */
export const busiestByMemory = (
  programs: readonly BusyProgram[],
  count: number = BUSIEST_COUNT,
): BusyProgram[] => top(programs, (p) => p.memory, count);

export interface BusyPort {
  name: string;
  /** Bytes per second in and out, over the last sample; null when not derived. */
  rx: number | null;
  tx: number | null;
  /** The link's capacity in one direction, bytes per second; null when the speed is unknown. */
  capacity: number | null;
}

/**
 * The connected ports with traffic, busiest first (in and out added up): the ones the network
 * section shows (no loopback, no virtual interface), with their link speed as the scale.
 */
export function busiestPorts(
  devices: readonly NetworkDevice[],
  last: TrafficSample | undefined,
  count: number = BUSIEST_COUNT,
): BusyPort[] {
  if (last === undefined) {
    return [];
  }
  const ports: BusyPort[] = [];
  for (const device of bandInterfaces(devices).shown) {
    const rate = last.interfaces.get(device.devicename);
    if (!device.link || rate === undefined) {
      continue;
    }
    ports.push({
      name: device.devicename,
      rx: rate.rx,
      tx: rate.tx,
      // Mbit/s to bytes per second.
      capacity: device.speed > 0 ? device.speed * 125_000 : null,
    });
  }
  const total = (p: BusyPort) => (p.rx ?? 0) + (p.tx ?? 0);
  return ports
    .sort((a, b) => total(b) - total(a) || a.name.localeCompare(b.name))
    .slice(0, count);
}
