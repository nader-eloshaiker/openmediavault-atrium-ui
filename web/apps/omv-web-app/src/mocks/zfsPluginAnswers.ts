// SPDX-License-Identifier: GPL-3.0-or-later
// The ZFS plugin's own pages on the mock (openmediavault-zfs, its `zfs` service as the plugin index
// names it): the scheduled snapshot, scrub and replication jobs, the ARC report and the settings, so
// the pages the plugin index opens here can be seen and walked on `pnpm dev:mock`. The interface's
// own ZFS pages read the contract's `Zfs` operations, answered by scenarios.ts; this file answers
// only the plugin's other calls. The list calls check their parameters as OMV's rpc.common.getlist
// does: a read without `start` and `limit` fails with OMV's message, as it did on a real NAS.
// Example names only. Development and test code only (UI-11).
import { ARC_SUMMARY_TEXT } from "./arcSummaryText.ts";
import { memoryShareAt } from "./liveFigures.ts";

type Row = Record<string, unknown>;

export interface ZfsPluginMockState {
  snapshotJobs: Row[];
  scrubJobs: Row[];
  replicationJobs: Row[];
  settings: Row;
}

/** The plugin's service, as the index writes it. */
export const ZFS_PLUGIN_SERVICE = "zfs";

const NEW_OBJECT_UUID = "fa4b1c66-ef79-11e5-87a0-0002b3a176b4";
const SCHEDULE = ["minute", "hour", "dayofmonth", "month", "dayofweek"];

/** A job's schedule, as the list stores it: every day at `hour`:`minute`. */
const daily = (hour: number, minute = 0): Row => ({
  execution: "daily",
  minute: String(minute),
  hour: String(hour),
  dayofmonth: "*",
  month: "*",
  dayofweek: "*",
  everynminute: false,
  everynhour: false,
  everyndayofmonth: false,
  sendemail: false,
  emailonerror: false,
});

/** A replication job's fields with the form's defaults (openmediavault-zfs 8.1.8). */
const replication = (row: Row): Row => ({
  enable: true,
  prefix: "replicate",
  recursive: false,
  raw: false,
  nosnapshot: false,
  retention: 0,
  usebookmarks: false,
  remotehost: "",
  sshcertificateref: "",
  sshuser: "root",
  sshport: 22,
  destretention: 0,
  ...daily(1, 30),
  ...row,
});

/**
 * The default story's jobs (slice 31: a file system's page lists its own): tank/media snapshotted
 * every day and kept for 14, backup with everything in it every week; tank/media copied to backup
 * every night, and photos fetched from another NAS into backup/archive (8.1.8's pull); one scrub job.
 */
export function newZfsPluginMockState(): ZfsPluginMockState {
  return {
    snapshotJobs: [
      {
        uuid: "00000000-0000-4000-8000-0000000005a1",
        enable: true,
        dataset: "tank/media",
        prefix: "daily",
        retention: 14,
        recursive: false,
        ...daily(2),
        comment: "Daily snapshots of tank/media",
      },
      {
        uuid: "00000000-0000-4000-8000-0000000005a2",
        enable: true,
        dataset: "backup",
        prefix: "weekly",
        retention: 8,
        recursive: true,
        ...daily(4),
        execution: "weekly",
        dayofweek: "7",
        comment: "Weekly snapshots of backup and all in it",
      },
    ],
    scrubJobs: [
      {
        uuid: "00000000-0000-4000-8000-0000000005c1",
        enable: true,
        pool: "tank",
        execution: "monthly",
        minute: "0",
        hour: "3",
        dayofmonth: "1",
        month: "*",
        dayofweek: "*",
        everynminute: false,
        everynhour: false,
        everyndayofmonth: false,
        emailonerror: true,
        comment: "Monthly check of tank",
      },
    ],
    replicationJobs: [
      replication({
        uuid: "00000000-0000-4000-8000-0000000005b1",
        type: "local",
        dataset: "tank/media",
        dest: "backup/media",
        comment: "tank/media to the backup pool",
      }),
      replication({
        uuid: "00000000-0000-4000-8000-0000000005b2",
        type: "pull",
        remotehost: "nas2.example.org",
        dataset: "tank/photos",
        dest: "backup/archive",
        destretention: 30,
        ...daily(3),
        comment: "Photos from nas2",
      }),
    ],
    settings: { arcmax: 0, arcmin: 0, extraoptions: "" },
  };
}

export type ZfsPluginAnswer =
  { status: 200; value: unknown } | { status: number; message: string };

const ok = (value: unknown): ZfsPluginAnswer => ({ status: 200, value });
const paramsOf = (params: unknown): Row =>
  typeof params === "object" && params !== null && !Array.isArray(params)
    ? (params as Row)
    : {};

/** OMV's rpc.common.getlist: `start` and `limit` are required; limit -1 or null is every row. */
function listOf(rows: readonly Row[], params: unknown): ZfsPluginAnswer {
  const p = paramsOf(params);
  for (const name of ["start", "limit"]) {
    if (!(name in p)) {
      return {
        status: 500,
        message: `Failed to validate JSON. Errors:\n: Missing 'required' attribute '${name}'.`,
      };
    }
  }
  const start = typeof p.start === "number" ? p.start : 0;
  const limit = typeof p.limit === "number" && p.limit > 0 ? p.limit : null;
  const data = structuredClone(rows as Row[]);
  return ok({
    total: data.length,
    data: limit === null ? data.slice(start) : data.slice(start, start + limit),
  });
}

/** A job as its edit form reads it: the schedule's parts as lists. */
const jobForm = (row: Row): Row => ({
  ...row,
  ...Object.fromEntries(
    SCHEDULE.map((f) => [f, String(row[f] ?? "*").split(",")]),
  ),
});

/** A job as the list stores it: the schedule's parts joined. */
const jobRow = (params: Row): Row => ({
  ...params,
  ...Object.fromEntries(
    SCHEDULE.map((f) => [
      f,
      Array.isArray(params[f]) ? params[f].join(",") : String(params[f] ?? "*"),
    ]),
  ),
});

function getJob(rows: readonly Row[], params: unknown): ZfsPluginAnswer {
  const uuid = paramsOf(params).uuid;
  const row = rows.find((r) => r.uuid === uuid);
  return row === undefined
    ? {
        status: 500,
        message: `Failed to execute XPath query '//*[uuid='${String(uuid)}']'.`,
      }
    : ok(jobForm(row));
}

let next = 0x5d0;
function setJob(rows: Row[], params: unknown): ZfsPluginAnswer {
  const p = paramsOf(params);
  if (p.uuid === NEW_OBJECT_UUID) {
    next += 1;
    const uuid = `00000000-0000-4000-8000-${next.toString(16).padStart(12, "0")}`;
    const row = jobRow({ ...p, uuid });
    rows.push(row);
    return ok(row);
  }
  const at = rows.findIndex((r) => r.uuid === p.uuid);
  if (at < 0) {
    return getJob(rows, params);
  }
  rows[at] = jobRow(p);
  return ok(rows[at]);
}

function deleteJob(rows: Row[], params: unknown): ZfsPluginAnswer {
  const at = rows.findIndex((r) => r.uuid === paramsOf(params).uuid);
  if (at < 0) {
    return getJob(rows, params);
  }
  rows.splice(at, 1);
  return ok(null);
}

const DATASETS = ["backup", "backup/archive", "tank", "tank/media"];
const POOLS = [
  {
    name: "backup",
    health: "ONLINE",
    state: "ONLINE",
    status: "OK",
    capacity: 41,
  },
  {
    name: "tank",
    health: "ONLINE",
    state: "ONLINE",
    status: "OK",
    capacity: 63,
  },
];

/** What a call of the plugin's `zfs` service answers, or undefined for one this mock does not know. */
export function zfsPluginAnswer(
  state: ZfsPluginMockState,
  method: string,
  params: unknown,
): ZfsPluginAnswer | undefined {
  switch (method) {
    case "getSnapshotJobList":
      return listOf(state.snapshotJobs, params);
    case "getSnapshotJob":
      return getJob(state.snapshotJobs, params);
    case "setSnapshotJob":
      return setJob(state.snapshotJobs, params);
    case "deleteSnapshotJob":
      return deleteJob(state.snapshotJobs, params);
    case "getScrubJobList":
      return listOf(state.scrubJobs, params);
    case "getScrubJob":
      return getJob(state.scrubJobs, params);
    case "setScrubJob":
      return setJob(state.scrubJobs, params);
    case "deleteScrubJob":
      return deleteJob(state.scrubJobs, params);
    case "runScrubJob":
      return ok(null);
    case "getReplicationJobList":
      return listOf(state.replicationJobs, params);
    case "getReplicationJob":
      return getJob(state.replicationJobs, params);
    case "setReplicationJob":
      return setJob(state.replicationJobs, params);
    case "deleteReplicationJob":
      return deleteJob(state.replicationJobs, params);
    case "getDatasetNames":
      return ok(DATASETS.map((name) => ({ name })));
    case "getScrubPoolNames":
      return ok(POOLS.map(({ name }) => ({ name })));
    case "getSshCertificates":
      return ok([]);
    case "getPoolHealth":
      return ok(POOLS.map(({ name, health }) => ({ name, health })));
    case "getPoolStatus":
      return ok(POOLS.map(({ health: _health, ...pool }) => pool));
    case "getArcStats":
      // The plugin joins arc_summary's lines with "\n\r". The current size follows the mock's live
      // memory, so the dashboard's memory chart draws the cache inside the memory used.
      return ok(arcStatsNow());
    case "getSettings":
      return ok(structuredClone(state.settings));
    case "setSettings": {
      const p = paramsOf(params);
      state.settings = {
        arcmax: p.arcmax,
        arcmin: p.arcmin,
        extraoptions: p.extraoptions ?? "",
      };
      return ok(structuredClone(state.settings));
    }
    default:
      return undefined;
  }
}

/** The captured example's memory, bytes (systemGetInformation.admin). */
const MOCK_MEMORY = 4_104_114_176;

/**
 * The ARC report with its current size at about two thirds of the mock's memory used now, as on a
 * NAS whose ZFS cache holds most of it.
 */
export function arcStatsNow(): string {
  return arcSummaryNow().split("\n").join("\n\r");
}

function arcSummaryNow(): string {
  const bytes = MOCK_MEMORY * memoryShareAt(Date.now()) * 0.65;
  const max = 15.6 * 1024 ** 3;
  const percent = ((bytes / max) * 100).toFixed(1);
  const size = `${(bytes / 1024 ** 3).toFixed(1)} GiB`;
  return ARC_SUMMARY_TEXT.replace(
    /^ARC size \(current\):.*$/m,
    `ARC size (current):${" ".repeat(36)}${percent.padStart(4)} %${size.padStart(11)}`,
  );
}
