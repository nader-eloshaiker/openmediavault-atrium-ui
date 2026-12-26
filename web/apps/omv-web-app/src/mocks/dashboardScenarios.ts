// SPDX-License-Identifier: GPL-3.0-or-later
// The dashboard's own scenarios of the mock (rethink 6.5; the states the owner sees as screenshots):
// a new NAS, all OK, needs you, 24 disks, a mixed NAS and loading. Development and test code only
// (UI-11). The mixed NAS has the shape of a real one the owner checked (2026-12-26), with neutral
// names and documentation values only.
//
// WRITTEN BY HAND from the captured shapes (the contract's examples) and OMV's source, for the reads
// the dashboard may make (journal 2026-11-27): DiskMgmt.getList, Smart.getInformation for the disks
// awake, Smart.getSettings, the mounted and configured file systems, the shared folders and the SMB
// and NFS share lists, the services, and the ZFS plugin's pool status and pool devices. The NAS is
// the library's fixture NAS (react-ui-components fixtures/nas-fixtures.ts, chart-fixtures.tsx), so the
// figures agree with one another. No value comes from a running NAS: the host is the examples'
// `nas`, serial numbers, WWNs and UUIDs are documentation values. scenarios.ts wraps every answer
// here in the sign-in guard.
import { CONTRACT_EXAMPLES } from "@atrium-ui/react-api-omv/examples";
import type {
  ConfiguredFilesystem,
  DiskDevice,
  MountedFilesystem,
  NfsShareRow,
  ServiceStatus,
  SharedFolder,
  SmartDevice,
  SmbShareRow,
  ZfsPoolDevice,
  ZfsPoolStatus,
} from "@atrium-ui/react-api-omv/generated";
import type { FixedAnswer } from "@atrium-ui/react-api-omv/mocks";
import { delay, http } from "msw";

export const DASHBOARD_SCENARIOS = [
  "dashboardNewNas",
  "dashboardAllOk",
  "dashboardNeedsYou",
  "dashboard24Disks",
  "dashboardMixed",
  "dashboardSmallNas",
  "dashboardLoading",
] as const;
export type DashboardScenarioName = (typeof DASHBOARD_SCENARIOS)[number];

export const DASHBOARD_SCENARIO_LABELS: Record<DashboardScenarioName, string> =
  {
    dashboardNewNas: "Dashboard: a new NAS, nothing set up yet",
    dashboardAllOk: "Dashboard: all OK (press Check disk health)",
    dashboardNeedsYou:
      "Dashboard: needs you (press Check disk health for the disk)",
    dashboard24Disks:
      "Dashboard: 24 disks, some hot, some asleep, a RAID array and a ZFS pool",
    dashboardMixed:
      "Dashboard: a RAID-Z1 pool on sda, sdb, sdg and sdh, an SSD mirror, an M.2 system disk and two USB sticks",
    dashboardSmallNas:
      "Dashboard: a phone's NAS: NVMe mirror, hard-disk mirror, eMMC, a USB stick, one 2.5 Gbit/s port",
    dashboardLoading: "Dashboard: the reads never arrive",
  };

export const isDashboardScenario = (
  name: string,
): name is DashboardScenarioName =>
  (DASHBOARD_SCENARIOS as readonly string[]).includes(name);

/** The scenarios whose System.getInformation says the first steps were hidden. */
export const DASHBOARD_WELCOME_DISMISSED: ReadonlySet<string> = new Set([
  "dashboardAllOk",
  "dashboard24Disks",
]);
/** The scenarios whose NAS needs a restart and whose clock is behind. */
export const DASHBOARD_ATTENTION: ReadonlySet<string> = new Set([
  "dashboardNeedsYou",
]);

const asDto = <T>(example: unknown): T => example as T;
const ok = (value: unknown): FixedAnswer => ({ status: 200, value });
const list = (rows: readonly unknown[]): FixedAnswer =>
  ok({ total: rows.length, data: rows });

const TIB4 = "4000787030016";
const GIB = 1024 ** 3;
const uuidOf = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

// ─── Disks ──────────────────────────────────────────────────────────────────────────────────────

/** `m2`: an M.2 SATA SSD; `usb`: a USB flash drive; `emmc`: on-board flash (mmcblk). */
type Kind = "hdd" | "ssd" | "m2" | "nvme" | "usb" | "emmc" | "unknown";

interface DiskPlan {
  name: string;
  kind: Kind;
  /** "" for a disk asleep, or for a USB flash drive, which reports none. */
  temperature: string;
  raid?: boolean;
  root?: boolean;
  size?: string;
  model?: string;
}

const MODEL: Record<Kind, string> = {
  hdd: "Example HDD 4TB",
  ssd: "Example SSD 1TB",
  m2: "Example M.2 SATA SSD 500GB",
  nvme: "Example NVMe SSD 250GB",
  usb: "Example USB Flash Drive",
  // OMV reads an MMC device's model from sysfs `device/model`, which the MMC bus does not have.
  emmc: "",
  unknown: "Example Disk",
};

const SIZE: Record<Kind, string> = {
  hdd: TIB4,
  ssd: "1000204886016",
  m2: "500107862016",
  nvme: "256060514304",
  usb: "123010547712",
  emmc: "3959422976",
  unknown: TIB4,
};

function disk(plan: DiskPlan, n: number): DiskDevice {
  const serial = `EXAMPLE-SERIAL-${String(n).padStart(4, "0")}`;
  const model = plan.model ?? MODEL[plan.kind];
  const emmc = plan.kind === "emmc";
  const prefix =
    plan.kind === "nvme"
      ? "nvme"
      : plan.kind === "usb"
        ? "usb"
        : emmc
          ? "mmc"
          : "ata";
  // udev names an MMC device after the card's own name: mmc-<name>_<serial>.
  const byId = emmc
    ? `/dev/disk/by-id/mmc-EXAMPLE_0x${String(n).padStart(8, "0")}`
    : `/dev/disk/by-id/${prefix}-${model.replace(/[^A-Za-z0-9]+/g, "_")}_${serial}${plan.kind === "usb" ? "-0:0" : ""}`;
  const usb = plan.kind === "usb";
  const asleep = plan.temperature === "" && !usb && !emmc;
  return {
    devicename: plan.name,
    canonicaldevicefile: `/dev/${plan.name}`,
    devicefile: byId,
    devicelinks: usb
      ? [
          byId,
          `/dev/disk/by-path/pci-0000:00:14.0-usb-0:${String(n % 10)}:1.0-scsi-0:0:0:0`,
        ]
      : [byId, `/dev/disk/by-id/wwn-EXAMPLE-WWN-${String(n).padStart(4, "0")}`],
    model,
    size: plan.size ?? SIZE[plan.kind],
    description: `${model} [/dev/${plan.name}]`,
    vendor: plan.kind === "nvme" || emmc ? "" : usb ? "Example" : "ATA",
    serialnumber: serial,
    wwn: `EXAMPLE-WWN-${String(n).padStart(4, "0")}`,
    israid: plan.raid === true,
    isroot: plan.root === true,
    isreadonly: false,
    powermode: asleep
      ? "STANDBY"
      : plan.kind === "nvme" || usb || emmc
        ? "UNKNOWN"
        : "ACTIVE or IDLE",
    temperature: plan.temperature,
    hotpluggable: usb,
  };
}

/** What Smart.getInformation says of each kind's `rotationrate`; a disk of no known kind says none. */
const ROTATION: Record<Kind, string | undefined> = {
  hdd: "7200 rpm",
  ssd: "Solid State Device",
  m2: "Solid State Device",
  nvme: undefined,
  usb: undefined,
  emmc: undefined,
  unknown: undefined,
};
/** And its `formfactor`, smartctl's "Form Factor" line; NVMe reports none. */
const FORM_FACTOR: Record<Kind, string | undefined> = {
  hdd: "3.5 inches",
  ssd: "2.5 inches",
  m2: "M.2",
  nvme: undefined,
  usb: undefined,
  emmc: undefined,
  unknown: undefined,
};

const SATA_INFO = asDto<Record<string, unknown>>(
  CONTRACT_EXAMPLES.smartGetInformation.sata.value,
);

// ─── File systems ───────────────────────────────────────────────────────────────────────────────

const MOUNTED_BASE = asDto<MountedFilesystem>(
  CONTRACT_EXAMPLES.fileSystemMgmtEnumerateMountedFilesystems.withRoot.value[0],
);
const CONFIGURED_BASE = asDto<ConfiguredFilesystem>(
  CONTRACT_EXAMPLES.fileSystemMgmtGetList.configured.value.data[0],
);

interface FsPlan {
  /** The partition or device it is on: "sda1", "md0"; the dataset for ZFS: "tank/archive". */
  device: string;
  /** The disks it stands on, for `parentdevicefile` and `devicefiles`. */
  parent?: string;
  label: string;
  type: string;
  /** Bytes. */
  size: number;
  percentage: number;
  threshold: number;
  root?: boolean;
  n: number;
}

function mountedOf(p: FsPlan): MountedFilesystem {
  const zfs = p.type === "zfs";
  const uuid = zfs ? null : uuidOf(p.n);
  const available = Math.round(p.size * (1 - p.percentage / 100));
  const mountpoint = p.root
    ? "/"
    : zfs
      ? `/${p.device}`
      : `/srv/dev-disk-by-uuid-${uuid ?? ""}`;
  return {
    ...MOUNTED_BASE,
    devicename: zfs ? p.device : p.device,
    devicefile: zfs ? p.device : `/dev/disk/by-uuid/${uuid ?? ""}`,
    predictabledevicefile: zfs ? p.device : `/dev/disk/by-uuid/${uuid ?? ""}`,
    canonicaldevicefile: zfs ? p.device : `/dev/${p.device}`,
    parentdevicefile: zfs ? "" : `/dev/${p.parent ?? p.device}`,
    devlinks: zfs ? [] : [`/dev/disk/by-uuid/${uuid ?? ""}`],
    uuid,
    label: p.label,
    type: p.type,
    blocks: String(Math.round(p.size / 1024)),
    mounted: true,
    mountpoint,
    used: `${(((p.size - available) / GIB) | 0).toString()}.00 GiB`,
    available: String(available),
    size: String(p.size),
    percentage: p.percentage,
    description: `/dev/${p.device}`,
    hasmultipledevices: false,
    devicefiles: zfs ? [] : [`/dev/${p.device}`],
    comment: "",
    _readonly: p.root === true,
    _used: true,
    usagewarnthreshold: p.threshold,
  };
}

const configuredOf = (m: MountedFilesystem): ConfiguredFilesystem => ({
  ...CONFIGURED_BASE,
  ...m,
  parentdevicefile: m.parentdevicefile ?? "",
  predictabledevicefile: m.predictabledevicefile ?? m.devicefile,
  devicefiles: m.devicefiles ?? [],
  hasmultipledevices: false,
  status: 1,
});

// ─── Shared folders and how they are reached ────────────────────────────────────────────────────

const FOLDER_BASE = asDto<SharedFolder>(
  CONTRACT_EXAMPLES.shareMgmtGetList.populated.value.data[0],
);
const SMB_BASE = asDto<SmbShareRow>(
  CONTRACT_EXAMPLES.smbGetShareList.one.value.data[0],
);
const NFS_BASE = asDto<NfsShareRow>(
  CONTRACT_EXAMPLES.nfsGetShareList.several.value.data[0],
);

interface FolderPlan {
  name: string;
  on: MountedFilesystem;
  smb?: boolean;
  nfs?: boolean;
}

function folderOf(p: FolderPlan, n: number): SharedFolder {
  const dir = p.on.mountpoint;
  return {
    ...FOLDER_BASE,
    uuid: uuidOf(700 + n),
    name: p.name,
    comment: "",
    mntentref: uuidOf(600 + n),
    reldirpath: `${p.name}/`,
    device: p.on.label,
    description: `${p.name} [on ${p.on.label}]`,
    mntent: {
      devicefile: p.on.devicefile,
      fsname: p.on.type === "zfs" ? p.on.devicename : p.on.devicefile,
      dir,
      type: p.on.type,
      posixacl: true,
    },
    absdirpath: `${dir}/${p.name}/`,
    status: "OK",
    _used: p.smb === true || p.nfs === true,
  };
}

const smbOf = (f: SharedFolder, n: number): SmbShareRow => ({
  ...SMB_BASE,
  uuid: uuidOf(800 + n),
  enable: true,
  sharedfolderref: f.uuid,
  sharedfoldername: f.name,
});

const nfsOf = (f: SharedFolder, n: number): NfsShareRow => ({
  ...NFS_BASE,
  uuid: uuidOf(900 + n),
  sharedfolderref: f.uuid,
  mntentref: uuidOf(950 + n),
  client: "192.0.2.0/24",
  options: "rw",
  sharedfoldername: f.name,
});

// ─── The NAS of each scenario ───────────────────────────────────────────────────────────────────

interface NasPlan {
  disks: DiskPlan[];
  fs: FsPlan[];
  folders: (mounted: readonly MountedFilesystem[]) => FolderPlan[];
  services: ServiceStatus[];
  /** ZFS pools and their member disks; null without the plugin. */
  pools:
    | { status: ZfsPoolStatus; members: { disk: string; vdev: string }[] }[]
    | null;
  /** Each disk's health once checked, by name: GOOD unless listed. */
  health: Record<string, string>;
  tempmax: number;
  /** The disks with no monitoring set, by name; every other disk is watched. */
  unwatched?: string[];
  /** Network.enumerateDevicesList's rows; the contract's default example when absent. */
  network?: unknown[];
}

const SERVICES_ON: ServiceStatus[] = [
  { name: "nfs", title: "NFS", enabled: true, running: true },
  { name: "rsyncd", title: "RSync server", enabled: false, running: false },
  { name: "samba", title: "SMB/CIFS", enabled: true, running: true },
  { name: "ssh", title: "SSH", enabled: true, running: true },
];

const SIX_DISKS: DiskPlan[] = [
  { name: "nvme0n1", kind: "nvme", temperature: "34", root: true },
  { name: "sda", kind: "hdd", temperature: "36" },
  { name: "sdb", kind: "hdd", temperature: "35", raid: true },
  { name: "sdc", kind: "hdd", temperature: "37", raid: true },
  { name: "sdd", kind: "hdd", temperature: "" },
  { name: "sde", kind: "ssd", temperature: "31" },
];

const TIB = 1024 ** 4;
const SYSTEM: FsPlan = {
  device: "nvme0n1p2",
  parent: "nvme0n1",
  label: "",
  type: "ext4",
  size: 20 * GIB,
  percentage: 10,
  threshold: 85,
  root: true,
  n: 501,
};

function sixDiskNas(dataPercent: number): NasPlan {
  return {
    disks: SIX_DISKS,
    fs: [
      SYSTEM,
      {
        device: "sda1",
        parent: "sda",
        label: "Data drive",
        type: "ext4",
        size: 3.6 * TIB,
        percentage: dataPercent,
        threshold: 85,
        n: 502,
      },
      {
        device: "md0",
        label: "Backup",
        type: "ext4",
        size: 3.6 * TIB,
        percentage: 41,
        threshold: 88,
        n: 503,
      },
      {
        device: "tank",
        label: "tank",
        type: "zfs",
        size: 3.6 * TIB,
        percentage: 28,
        threshold: 0,
        n: 504,
      },
    ],
    folders: (m) => {
      const [, data, backup, tank] = m as [
        MountedFilesystem,
        MountedFilesystem,
        MountedFilesystem,
        MountedFilesystem,
      ];
      return [
        { name: "Photos", on: data, smb: true },
        { name: "Music", on: data, smb: true, nfs: true },
        { name: "Documents", on: data, smb: true },
        { name: "Time Machine", on: backup, smb: true },
        { name: "a4share", on: backup },
        { name: "Archive", on: tank, nfs: true },
      ];
    },
    services: SERVICES_ON,
    pools: [
      {
        status: { name: "tank", state: "ONLINE", status: "OK", capacity: 28 },
        members: [{ disk: "sdd", vdev: "" }],
      },
    ],
    health: {},
    tempmax: 45,
  };
}

function newNas(): NasPlan {
  return {
    disks: SIX_DISKS.map((d) => ({ ...d, raid: false })),
    fs: [SYSTEM],
    folders: () => [],
    services: CONTRACT_EXAMPLES.servicesGetStatus.sshOnly.value
      .data as unknown as ServiceStatus[],
    pools: null,
    health: {},
    tempmax: 45,
  };
}

/**
 * 24 disks: two NVMe sticks and 22 drives. sdb and sdc hold the Backup mirror (md0) and sdf to sdn
 * the Archive's double parity array (md2): RAID members, which DiskMgmt.getList marks. sdd and sde
 * are the pool tank. sdi and sdu are asleep; sdr reports no kind; nvme1n1, sdk and sdt are past the
 * 45 °C limit.
 */
function twentyFourNas(): NasPlan {
  const plans: [string, Kind, string, boolean?][] = [
    ["nvme0n1", "nvme", "41"],
    ["nvme1n1", "nvme", "47"],
    ["sda", "hdd", "34"],
    ["sdb", "hdd", "35", true],
    ["sdc", "hdd", "35", true],
    ["sdd", "hdd", "36"],
    ["sde", "hdd", "35"],
    ["sdf", "hdd", "37", true],
    ["sdg", "hdd", "36", true],
    ["sdh", "hdd", "34", true],
    ["sdi", "hdd", "", true],
    ["sdj", "hdd", "38", true],
    ["sdk", "hdd", "46", true],
    ["sdl", "hdd", "36", true],
    ["sdm", "hdd", "37", true],
    ["sdn", "hdd", "39", true],
    ["sdo", "hdd", "35"],
    ["sdp", "hdd", "36"],
    ["sdq", "ssd", "33"],
    ["sdr", "unknown", "34"],
    ["sds", "hdd", "37"],
    ["sdt", "hdd", "46"],
    ["sdu", "hdd", ""],
    ["sdv", "ssd", "31"],
  ];
  const fs = (
    device: string,
    parent: string | undefined,
    label: string,
    type: string,
    size: number,
    percentage: number,
    n: number,
    threshold = 85,
  ): FsPlan => ({
    device,
    parent,
    label,
    type,
    size,
    percentage,
    threshold,
    n,
  });
  return {
    disks: plans.map(([name, kind, temperature, raid]) => ({
      name,
      kind,
      temperature,
      raid,
      root: name === "nvme0n1",
    })),
    fs: [
      SYSTEM,
      fs("nvme1n1p1", "nvme1n1", "Apps", "ext4", 232 * GIB, 37, 511),
      fs("sda1", "sda", "Data drive", "ext4", 3.6 * TIB, 62, 512),
      fs("md0", undefined, "Backup", "ext4", 3.6 * TIB, 41, 513, 88),
      fs("md2", undefined, "Archive", "ext4", 21.8 * TIB, 77, 514),
      fs("tank", undefined, "tank", "zfs", 3.6 * TIB, 52, 515, 0),
      fs("sdo1", "sdo", "Media", "xfs", 3.6 * TIB, 84, 516),
      fs("sdp1", "sdp", "Films", "xfs", 3.6 * TIB, 66, 517),
      fs("sdq1", "sdq", "Scratch", "ext4", 0.9 * TIB, 12, 518),
      fs("sdr1", "sdr", "Photos drive", "ext4", 3.6 * TIB, 71, 519),
    ],
    folders: (m) => {
      const on = (label: string) =>
        m.find((f) => f.label === label) ?? (m[0] as MountedFilesystem);
      return [
        { name: "Photos", on: on("Photos drive"), smb: true },
        { name: "Camera roll", on: on("Photos drive"), smb: true },
        { name: "Music", on: on("Data drive"), smb: true, nfs: true },
        { name: "Documents", on: on("Data drive"), smb: true },
        { name: "Time Machine", on: on("Backup"), smb: true },
        { name: "Archive", on: on("Archive"), nfs: true },
        { name: "Old projects", on: on("Archive") },
        { name: "Series", on: on("Media"), smb: true },
        { name: "Films", on: on("Films"), smb: true, nfs: true },
        { name: "Containers", on: on("Apps") },
        { name: "Downloads", on: on("Scratch"), smb: true },
        { name: "Backups", on: on("tank"), nfs: true },
      ];
    },
    services: SERVICES_ON,
    pools: [
      {
        status: { name: "tank", state: "ONLINE", status: "OK", capacity: 52 },
        members: [
          { disk: "sdd", vdev: "mirror-0" },
          { disk: "sde", vdev: "mirror-0" },
        ],
      },
    ],
    health: {},
    tempmax: 45,
    // tank's mirror was added after monitoring was set up: the dashboard names both disks.
    unwatched: ["sdd", "sde"],
  };
}

/**
 * The mixed NAS, the shape of a real one (2026-12-26) with neutral names: the RAID-Z1 pool bulk on
 * four 12 TB hard disks whose names are not neighbours (sda, sdb, sdg, sdh; sdh asleep), the pool
 * apps a mirror of two 2.5" SATA SSDs (sde, sdf), the system on an M.2 SATA SSD (sdc), a second M.2
 * SATA SSD with nothing mounted (sdd) and two USB flash drives (sdi, sdj) with no S.M.A.R.T.
 */
function mixedNas(): NasPlan {
  const hdd12 = {
    kind: "hdd" as const,
    size: "12000138625024",
    model: "Example HDD 12TB",
  };
  return {
    disks: [
      { name: "sda", ...hdd12, temperature: "34" },
      { name: "sdb", ...hdd12, temperature: "35" },
      { name: "sdc", kind: "m2", temperature: "38", root: true },
      { name: "sdd", kind: "m2", temperature: "37" },
      { name: "sde", kind: "ssd", temperature: "31" },
      { name: "sdf", kind: "ssd", temperature: "32" },
      { name: "sdg", ...hdd12, temperature: "36" },
      { name: "sdh", ...hdd12, temperature: "" },
      { name: "sdi", kind: "usb", temperature: "" },
      { name: "sdj", kind: "usb", temperature: "" },
    ],
    fs: [
      {
        ...SYSTEM,
        device: "sdc2",
        parent: "sdc",
        size: 440 * GIB,
        percentage: 6,
      },
      {
        device: "bulk",
        label: "bulk",
        type: "zfs",
        size: 32.7 * TIB,
        percentage: 47,
        threshold: 0,
        n: 521,
      },
      {
        device: "apps",
        label: "apps",
        type: "zfs",
        size: 0.9 * TIB,
        percentage: 22,
        threshold: 0,
        n: 522,
      },
    ],
    folders: (m) => {
      const on = (label: string) =>
        m.find((f) => f.label === label) ?? (m[0] as MountedFilesystem);
      return [
        { name: "Media", on: on("bulk"), smb: true, nfs: true },
        { name: "Backups", on: on("bulk"), smb: true },
        { name: "Photos", on: on("bulk"), smb: true },
        { name: "Containers", on: on("apps") },
      ];
    },
    services: SERVICES_ON,
    pools: [
      {
        status: { name: "apps", state: "ONLINE", status: "OK", capacity: 22 },
        members: [
          { disk: "sde", vdev: "mirror-0" },
          { disk: "sdf", vdev: "mirror-0" },
        ],
      },
      {
        status: { name: "bulk", state: "ONLINE", status: "OK", capacity: 47 },
        members: ["sda", "sdb", "sdg", "sdh"].map((d) => ({
          disk: d,
          vdev: "raidz1-0",
        })),
      },
    ],
    health: {},
    tempmax: 45,
    // The USB sticks report no S.M.A.R.T., so monitoring has no settings for them.
    unwatched: ["sdi", "sdj"],
  };
}

const PORT_BASE = asDto<Record<string, unknown>>(
  CONTRACT_EXAMPLES.networkEnumerateDevicesList.ethernetAndLoopback.value
    .data[0],
);
const LOOPBACK =
  CONTRACT_EXAMPLES.networkEnumerateDevicesList.ethernetAndLoopback.value
    .data[1];

/**
 * A small NAS as the owner checked it on a phone (2026-12-26), with neutral names and documentation
 * addresses: the pool apps a mirror of two NVMe SSDs, the pool bulk a mirror of two hard disks
 * (asleep), the system on sdc (asleep, as a standby system disk is), a USB flash drive, and the
 * mainboard's eMMC (mmcblk0), which OMV lists with no model. One port at 2.5 Gbit/s with the longest
 * IPv4 address there is, a second port not set up, SSH the only service on, and two shared folders
 * shared nowhere.
 */
function smallNas(): NasPlan {
  const nvme = {
    kind: "nvme" as const,
    size: "250059350016",
    temperature: "40",
  };
  return {
    disks: [
      { name: "mmcblk0", kind: "emmc", temperature: "" },
      { name: "nvme0n1", ...nvme },
      { name: "nvme1n1", ...nvme },
      { name: "sda", kind: "hdd", temperature: "" },
      { name: "sdb", kind: "hdd", temperature: "" },
      { name: "sdc", kind: "ssd", temperature: "", root: true },
      { name: "sdd", kind: "usb", temperature: "", size: "124017180672" },
    ],
    fs: [
      {
        ...SYSTEM,
        device: "sdc1",
        parent: "sdc",
        size: 110 * GIB,
        percentage: 9,
      },
      {
        device: "apps",
        label: "apps",
        type: "zfs",
        size: 225 * GIB,
        percentage: 31,
        threshold: 0,
        n: 531,
      },
      {
        device: "bulk",
        label: "bulk",
        type: "zfs",
        size: 10.9 * TIB,
        percentage: 58,
        threshold: 0,
        n: 532,
      },
    ],
    folders: (m) => {
      const on = (label: string) =>
        m.find((f) => f.label === label) ?? (m[0] as MountedFilesystem);
      return [
        { name: "Media", on: on("bulk") },
        { name: "appdata", on: on("apps") },
      ];
    },
    services: CONTRACT_EXAMPLES.servicesGetStatus.sshOnly.value
      .data as unknown as ServiceStatus[],
    pools: [
      {
        status: { name: "apps", state: "ONLINE", status: "OK", capacity: 31 },
        members: [
          { disk: "nvme0n1", vdev: "mirror-0" },
          { disk: "nvme1n1", vdev: "mirror-0" },
        ],
      },
      {
        status: { name: "bulk", state: "ONLINE", status: "OK", capacity: 58 },
        members: [
          { disk: "sda", vdev: "mirror-0" },
          { disk: "sdb", vdev: "mirror-0" },
        ],
      },
    ],
    health: {},
    tempmax: 45,
    unwatched: ["mmcblk0", "sdd"],
    network: [
      {
        ...PORT_BASE,
        devicename: "enp5s0",
        address: "198.51.100.101",
        gateway: "198.51.100.1",
        ether: "00:00:5e:00:53:05",
        speed: 2500,
        description: "enp5s0 [00:00:5e:00:53:05]",
      },
      {
        ...PORT_BASE,
        uuid: "fa4b1c66-ef79-11e5-87a0-0002b3a176b4",
        devicename: "enp6s0",
        method: undefined,
        method6: undefined,
        address: "",
        netmask: "",
        prefix: -1,
        gateway: "",
        address6: "",
        prefix6: -1,
        ether: "00:00:5e:00:53:06",
        state: "DOWN",
        link: false,
        speed: -1,
        description: "enp6s0 [00:00:5e:00:53:06]",
      },
      LOOPBACK,
    ],
  };
}

function planOf(name: DashboardScenarioName): NasPlan {
  switch (name) {
    case "dashboardNewNas":
      return newNas();
    case "dashboardNeedsYou":
      return { ...sixDiskNas(92), health: { sdb: "BAD_SECTOR" } };
    case "dashboard24Disks":
      return twentyFourNas();
    case "dashboardMixed":
      return mixedNas();
    case "dashboardSmallNas":
      return smallNas();
    case "dashboardAllOk":
    case "dashboardLoading":
      return sixDiskNas(62);
  }
}

// ─── The answers ────────────────────────────────────────────────────────────────────────────────

const SMART_FINISHED =
  CONTRACT_EXAMPLES.execGetOutput.smartDevicesFinished.value;
const SMART_BASE = asDto<SmartDevice>(
  (JSON.parse(SMART_FINISHED.output) as { data: unknown[] }).data[1],
);

type Reply = FixedAnswer | ((call: { params: unknown }) => FixedAnswer);

/** The dashboard's reads in a dashboard scenario, before the sign-in guard. */
export function dashboardAnswers(
  name: DashboardScenarioName,
): Record<string, Reply> {
  const plan = planOf(name);
  const disks = plan.disks.map((d, i) => disk(d, 101 + i));
  const mounted = plan.fs.map(mountedOf);
  const folderPlans = plan.folders(mounted);
  const folders = folderPlans.map(folderOf);
  const smb = folders.flatMap((f, i) =>
    folderPlans[i]?.smb === true ? [smbOf(f, i)] : [],
  );
  const nfs = folders.flatMap((f, i) =>
    folderPlans[i]?.nfs === true ? [nfsOf(f, i)] : [],
  );
  const notInstalled: FixedAnswer = {
    status: 404,
    message: "The service 'Zfs' does not exist.",
    code: 0,
  };
  const information = ({ params }: { params: unknown }): FixedAnswer => {
    const devicefile = (params as { devicefile?: unknown } | null)?.devicefile;
    const i = disks.findIndex((d) => d.devicefile === devicefile);
    const d = disks[i];
    const p = plan.disks[i];
    if (d === undefined || p === undefined) {
      return { status: 500, message: "No such device.", code: 0 };
    }
    if (p.kind === "emmc") {
      // smartctl knows no MMC device, and OMV answers with its error.
      return {
        status: 500,
        message: `Failed to execute command 'export PATH=/bin:/sbin:/usr/bin:/usr/sbin:/usr/local/bin:/usr/local/sbin; export LANG=C.UTF-8; export LANGUAGE=; smartctl --attributes --format=brief --info --health --log=selftest '${d.devicefile}' 2>&1' with exit code '1': ${d.devicefile}: Unable to detect device type`,
        code: 0,
      };
    }
    if (p.kind === "usb") {
      // smartctl cannot read a USB flash drive behind its bridge, and OMV answers with its error.
      return {
        status: 500,
        message: `Failed to execute command 'export PATH=/bin:/sbin:/usr/bin:/usr/sbin:/usr/local/bin:/usr/local/sbin; export LANG=C.UTF-8; export LANGUAGE=; smartctl --attributes --format=brief --info --health --log=selftest '${d.devicefile}' 2>&1' with exit code '1': /dev/${p.name}: Unknown USB bridge [0x0000:0x0000 (0x000)]`,
        code: 0,
      };
    }
    const rotation = ROTATION[p.kind];
    const formfactor = FORM_FACTOR[p.kind];
    const info: Record<string, unknown> = {
      ...SATA_INFO,
      devicefile: d.devicefile,
      devicemodel: d.model,
      serialnumber: d.serialnumber,
      wwn: d.wwn,
      temperature: d.temperature,
    };
    delete info.rotationrate;
    return ok({
      ...info,
      ...(rotation === undefined ? {} : { rotationrate: rotation }),
      ...(formfactor === undefined ? {} : { formfactor }),
    });
  };
  // Smart.getDeviceSettings: OMV's reply for a disk with no settings saved, else a watched disk.
  const deviceSettingsOf = ({ params }: { params: unknown }): FixedAnswer => {
    const devicefile = (params as { devicefile?: unknown } | null)?.devicefile;
    const i = disks.findIndex((d) => d.devicefile === devicefile);
    const d = disks[i];
    if (d === undefined || (plan.unwatched ?? []).includes(d.devicename)) {
      return {
        status: 500,
        message: `The XPath query './/services/smart/monitor/device[(devicefile='${String(devicefile)}')]' does not return the requested number of 1 object(s).`,
        code: 0,
      };
    }
    return ok({
      uuid: `5f8e3c2a-1d4b-4e6f-9a7c-${String(i + 1).padStart(12, "0")}`,
      enable: true,
      devicefile: d.devicefile,
      devicetype: "",
      tempdiff: 0,
      tempmax: 0,
    });
  };
  const devicesOf = ({ params }: { params: unknown }): FixedAnswer => {
    const pool = (params as { name?: unknown } | null)?.name;
    const found = plan.pools?.find((p) => p.status.name === pool);
    if (found === undefined) {
      return { status: 500, message: "No such pool.", code: 0 };
    }
    return ok(
      found.members.map((m): ZfsPoolDevice => {
        const d = disks.find((x) => x.devicename === m.disk);
        const devicefile = `${d?.devicefile ?? `/dev/${m.disk}`}-part1`;
        return {
          devicefile,
          state: "ONLINE",
          vdev: m.vdev,
          label: `${devicefile}  [${m.vdev}] [ONLINE]`,
        };
      }),
    );
  };
  return {
    diskMgmtGetList: list(disks),
    smartGetInformation: information,
    smartGetSettings: ok({
      enable: true,
      interval: 1800,
      powermode: "standby",
      tempdiff: 0,
      tempmax: plan.tempmax,
    }),
    smartGetDeviceSettings: deviceSettingsOf,
    fileSystemMgmtEnumerateMountedFilesystems: ok(mounted),
    fileSystemMgmtGetList: list(
      mounted.filter((m) => m.mountpoint !== "/").map(configuredOf),
    ),
    shareMgmtGetList: list(folders),
    smbGetShareList: list(smb),
    nfsGetShareList: list(nfs),
    servicesGetStatus: list(plan.services),
    ...(plan.network === undefined
      ? {}
      : { networkEnumerateDevicesList: list(plan.network) }),
    zfsListCompressionTypes:
      plan.pools === null ? notInstalled : ok(["gzip", "lz4", "zstd"]),
    zfsGetPoolStatus:
      plan.pools === null ? notInstalled : ok(plan.pools.map((p) => p.status)),
    zfsGetPoolDevices: plan.pools === null ? notInstalled : devicesOf,
    mdMgmtEnumerateDevices: {
      status: 500,
      message: "The dashboard never reads the arrays.",
      code: 0,
    },
  };
}

/** The disk-health check's last poll in a dashboard scenario: every disk listed, with its health. */
export function dashboardCheckOutput(name: string): FixedAnswer | undefined {
  if (!isDashboardScenario(name)) {
    return undefined;
  }
  const plan = planOf(name);
  const devices = plan.disks.map((p, i) => {
    const d = disk(p, 101 + i);
    return {
      ...SMART_BASE,
      devicename: d.devicename,
      canonicaldevicefile: d.canonicaldevicefile,
      devicefile: d.devicefile,
      devicelinks: d.devicelinks,
      model: d.model,
      size: d.size,
      temperature: d.temperature,
      description: d.description,
      vendor: d.vendor,
      serialnumber: d.serialnumber,
      wwn: d.wwn,
      overallstatus: plan.health[p.name] ?? "GOOD",
      monitor: true,
    };
  });
  const output = JSON.stringify({ total: devices.length, data: devices });
  return {
    status: 200,
    value: { ...SMART_FINISHED, output, pos: output.length },
  };
}

/** The reads that never arrive in the loading scenario: every dashboard read but the shell's own. */
const HELD = new Set([
  "DiskMgmt.getList",
  "FileSystemMgmt.enumerateMountedFilesystems",
  "FileSystemMgmt.getList",
  "ShareMgmt.getList",
  "SMB.getShareList",
  "NFS.getShareList",
  "Services.getStatus",
  "Smart.getSettings",
  "Zfs.listCompressionTypes",
]);

/** The loading scenario's hold: the dashboard's reads wait for ever, so the page stays as it loads. */
export function dashboardDelayHandlers(name: string) {
  if (name !== "dashboardLoading") {
    return [];
  }
  return [
    http.post("*/rpc.php", async ({ request }) => {
      let body: { service?: unknown; method?: unknown };
      try {
        body = (await request.clone().json()) as typeof body;
      } catch {
        return undefined;
      }
      if (
        typeof body.service === "string" &&
        typeof body.method === "string" &&
        HELD.has(`${body.service}.${body.method}`)
      ) {
        await delay("infinite");
      }
      return undefined;
    }),
  ];
}
