// SPDX-License-Identifier: GPL-3.0-or-later
// Other plugins' pages on the mock (plugin contracts, section 6): the plugin index, and the backend of
// eight plugins from OMV's own repository, FTP, USB backup, ClamAV, Podman, Kubernetes, UPS (nut),
// wallpaper (wbprefs) and File Browser, of omv-extras' compose and ZFS plugins and of the QNAP plugin, with the graph pictures
// (graphPictures.ts), so their generated pages can be seen and walked on `pnpm dev:mock`, in the
// app's tests and in the browser test. The answers remember what is written: a share added, a ban
// rule deleted, a backup job changed, an image pulled or a compose file stopped reads back as
// stored, and every write of the first three leaves the plugin's module pending, as OMV does.
// Podman's backend is in podmanAnswers.ts, Kubernetes' in k8sAnswers.ts, Compose's in
// composeAnswers.ts, QNAP's in qnapAnswers.ts and the ZFS plugin's own calls in zfsPluginAnswers.ts. Example names and documentation addresses only. Development and test code only
// (UI-11); a production build never imports it.
//
// plugins/pluginIndex.json is what the tool (tools/plugin-pages) writes for these eleven plugins:
// the eight at the pinned OMV_REF (.github/workflows/ci.yml), openmediavault-compose 8.2.10 at
// commit 2c45df80e102fd532e8e24a321274c7c7b58415b of github.com/OpenMediaVault-Plugin-Developers/
// openmediavault-compose, and openmediavault-qnap 8.0.26 at commit
// 85e4b0180ad2b7a877ea2efd733a856455c89c66 of its public repository, and openmediavault-zfs 8.1.8 at
// commit b10eae7 of github.com/OpenMediaVault-Plugin-Developers/openmediavault-zfs. It is never
// edited by hand. To write it again, from the repository root, with a Python that has PyYAML, a
// clone of compose in $COMPOSE_SOURCE_DIR, one of the QNAP plugin in $QNAP_SOURCE_DIR and one of the
// ZFS plugin in $ZFS_SOURCE_DIR:
//
//   ref=$(sed -n 's/^  OMV_REF: //p' .github/workflows/ci.yml)
//   tree=$(mktemp -d) compose=$(mktemp -d) qnap=$(mktemp -d) zfs=$(mktemp -d)
//   git -C "$OMV_SOURCE_DIR" archive "$ref" deb/openmediavault deb/openmediavault-ftp \
//       deb/openmediavault-usbbackup deb/openmediavault-clamav deb/openmediavault-podman \
//       deb/openmediavault-k8s deb/openmediavault-nut deb/openmediavault-wbprefs \
//       deb/openmediavault-filebrowser | tar -x -C "$tree"
//   git -C "$COMPOSE_SOURCE_DIR" archive 2c45df80e102fd532e8e24a321274c7c7b58415b \
//       | tar -x -C "$compose"
//   git -C "$QNAP_SOURCE_DIR" archive 85e4b0180ad2b7a877ea2efd733a856455c89c66 | tar -x -C "$qnap"
//   git -C "$ZFS_SOURCE_DIR" archive b10eae7 | tar -x -C "$zfs"
//   python3 -I tools/plugin-pages/omv-atrium-ui-plugins rebuild --tree "$tree/deb" \
//       --tree "$compose" --tree "$qnap" --tree "$zfs" --state "$(mktemp -d)" \
//       --out web/apps/omv-web-app/src/mocks/plugins/pluginIndex.json
//   (cd web && pnpm exec prettier --write apps/omv-web-app/src/mocks/plugins/pluginIndex.json)
//
// pluginScenarios.test.ts checks that the file still passes the transport's check of an index.
import { CONTRACT_EXAMPLES } from "@atrium-ui/react-api-omv/examples";
import type { PluginIndex } from "@atrium-ui/react-api-omv/generated";
import { replyOf, type FixedAnswer } from "@atrium-ui/react-api-omv/mocks";
import { http, HttpResponse } from "msw";
import {
  composeAnswer,
  composeExecAnswer,
  folderBrowserAnswer,
  isComposeHandle,
  newComposeMockState,
  type ComposeMockState,
} from "./composeAnswers.ts";
import { graphPicture } from "./graphPictures.ts";
import {
  K8S_SERVICES,
  k8sAnswer,
  newK8sMockState,
  type K8sMockState,
} from "./k8sAnswers.ts";
import {
  indexWithCorrections,
  pageSetupOf,
  setCorrections,
  statusOf,
  type PageSetupCorrections,
} from "./pageSetupScenarios.ts";
import index from "./plugins/pluginIndex.json" with { type: "json" };
import {
  isPodmanHandle,
  newPodmanMockState,
  podmanAnswer,
  podmanExecAnswer,
  type PodmanMockState,
} from "./podmanAnswers.ts";
import {
  newQnapMockState,
  QNAP_DIRTY_METHODS,
  QNAP_MODULES,
  qnapAnswer,
  type QnapMockState,
} from "./qnapAnswers.ts";
import {
  newZfsPluginMockState,
  ZFS_PLUGIN_SERVICE,
  zfsPluginAnswer,
  type ZfsPluginMockState,
} from "./zfsPluginAnswers.ts";

/** The index the mock serves at /ui/plugins/index.json. */
// A JSON import widens the index's enums to string, so the type is asserted here;
// pluginScenarios.test.ts checks the file with the transport's own check of an index.
export const PLUGIN_INDEX = index as unknown as PluginIndex;

/** OMV's uuid for an object not stored yet: a set with it adds a new one. */
export const NEW_OBJECT_UUID = "fa4b1c66-ef79-11e5-87a0-0002b3a176b4";

/** The handle UsbBackup.execute answers with; Exec answers for it here. */
export const USB_BACKUP_HANDLE = "/tmp/bgstatus-usbbackup-example";

/** The handle ClamAV.executeJob answers with; Exec answers for it here. */
export const CLAMAV_SCAN_HANDLE = "/tmp/bgstatus-clamav-example";

/** The modules a write of each plugin leaves pending, with OMV's descriptions of them. */
export const PLUGIN_MODULES = {
  FTP: { ftp: "FTP server." },
  UsbBackup: { usbbackup: "USB backup." },
  ClamAV: { clamav: "Antivirus." },
  Nut: { nut: "UPS." },
  FileBrowser: { filebrowser: "File Browser" },
  Qnap: QNAP_MODULES,
} as const satisfies Record<string, Record<string, string>>;

/**
 * The plugins' services the mock answers: those above, and Podman's and Kubernetes', whose calls
 * leave nothing pending.
 */
const PLUGIN_SERVICES: ReadonlySet<string> = new Set([
  ...Object.keys(PLUGIN_MODULES),
  "Podman",
  "Compose",
  "WbPrefs",
  ZFS_PLUGIN_SERVICE,
  ...K8S_SERVICES,
]);

type Row = Record<string, unknown>;

export interface PluginMockState {
  ftp: {
    settings: Row;
    tls: Row;
    shares: Row[];
    banRules: Row[];
    stats: string;
  };
  usbBackup: {
    jobs: Row[];
    candidates: Row[];
  };
  clamav: {
    settings: Row;
    onAccess: Row[];
    /** The scheduled scans (ClamAV.getJobList). */
    jobs: Row[];
    stats: string;
  };
  podman: PodmanMockState;
  compose: ComposeMockState;
  k8s: K8sMockState;
  nut: { settings: Row; stats: string };
  /** File Browser's settings: its own web page is at this NAS's host, on the port saved here. */
  fileBrowser: { settings: Row };
  qnap: QnapMockState;
  /** The ZFS plugin's own calls (its jobs, ARC report and settings). */
  zfs: ZfsPluginMockState;
  /** The modules the plugins' writes left pending; a finished apply clears them (the session's). */
  dirty: Record<string, string>;
  /** The backup or scan task: its handle, its output in parts, and the polls so far. */
  task: {
    handle: string;
    output: readonly string[];
    polls: number;
    running: boolean;
  } | null;
  /** The administrator's page setup corrections, by package (AtriumUi, pageSetupScenarios.ts). */
  pageSetup: PageSetupCorrections;
}

// The shared folders the contract's examples know, by uuid: the rows carry their names, as OMV's
// list calls add `sharedfoldername` from the folder each row refers to.
const FOLDER_NAMES: ReadonlyMap<string, string> = new Map(
  Object.values(CONTRACT_EXAMPLES.shareMgmtGetList).flatMap((example) => {
    const value = example.value as {
      data?: readonly { uuid?: unknown; name?: unknown }[];
    };
    return (value.data ?? []).flatMap((f) =>
      typeof f.uuid === "string" && typeof f.name === "string"
        ? [[f.uuid, f.name] as const]
        : [],
    );
  }),
);

/** The default scenario's one shared folder (a4share), and a second one the examples know (Photos). */
const FOLDER_A = "00000000-0000-4000-8000-000000000001";
const FOLDER_B = "00000000-0000-4000-8000-000000000005";

const FTP_STATS = [
  "Currently logged in users:",
  "standalone FTP daemon [1042], up for 2 days,  3 hrs 14 min",
  "  1201 alex     [ 0m 42s]  0m 3s idle",
  "      client: 192.0.2.24 [192.0.2.24]",
  "      server: 192.0.2.10:21 (nas.example.org)",
  "    location: /srv/dev-disk-by-uuid-00000000-0000-4000-8000-000000000001/a4share",
  "  1207 sam      [ 5m 10s]  STOR holiday.mp4",
  "      client: 2001:db8::24 [2001:db8::24]",
  "      server: 192.0.2.10:21 (nas.example.org)",
  "Service class                      -   2 users",
  "",
  "Ban statistics:",
  "Banned Hosts:",
  "  192.0.2.77",
  "    Reason: MaxLoginAttempts autoban at Sun Dec 20 09:12:44 2026",
  "    Expires: Sun Dec 20 09:22:44 2026 (in 4 minutes)",
].join("\n");

const CLAMAV_STATS = [
  "Checking configuration files in /etc/clamav",
  "",
  "Config file: clamd.conf",
  "-----------------------",
  'LogFile = "/var/log/clamav/clamav.log"',
  'MaxThreads = "12"',
  'DatabaseDirectory = "/var/lib/clamav"',
  "",
  "Config file: freshclam.conf",
  "---------------------------",
  'Checks = "24"',
  'DatabaseMirror = "database.clamav.net"',
  "",
  "Database information",
  "--------------------",
  "Database directory: /var/lib/clamav",
  "daily.cld: version 27500, sigs: 2071038, built on Sun Dec 20 08:23:00 2026",
  "main.cvd: version 62, sigs: 6647427, built on Thu Sep 16 12:32:42 2021",
  "bytecode.cvd: version 335, sigs: 86, built on Tue Feb 27 15:37:24 2024",
  "Total number of signatures: 8718551",
].join("\n");

const NUT_STATS = [
  "battery.charge: 100",
  "battery.charge.low: 10",
  "battery.runtime: 2280",
  "battery.voltage: 13.6",
  "device.mfr: Example Power",
  "device.model: Example UPS 1500",
  "input.voltage: 231.0",
  "output.voltage: 230.0",
  "ups.load: 23",
  "ups.status: OL",
  "ups.temperature: 29.5",
].join("\n");

const SCAN_OUTPUT = [
  "/srv/dev-disk-by-uuid-00000000-0000-4000-8000-000000000008/Photos/2026/beach.jpg: OK\n",
  "/srv/dev-disk-by-uuid-00000000-0000-4000-8000-000000000008/Photos/2026/garden.jpg: OK\n",
  "\n----------- SCAN SUMMARY -----------\nInfected files: 0\nTime: 4.210 sec (0 m 4 s)\n",
];

const BACKUP_OUTPUT = [
  "Please wait, syncing </srv/dev-disk-by-uuid-00000000-0000-4000-8000-000000000008/Photos/> to </srv/usbbackup/photos/> ...\n",
  "sending incremental file list\n2026/beach.jpg\n2026/garden.jpg\n2026/lake.jpg\n",
  "\nsent 14,233,108 bytes  received 92 bytes  9,488,800.00 bytes/sec\ntotal size is 1,904,331,582  speedup is 133.80\nThe synchronisation has completed successfully.\n",
];

/** A new mock backend for the five plugins: what a NAS with them installed and set up holds. */
export function newPluginMockState(): PluginMockState {
  return {
    ftp: {
      settings: {
        enable: true,
        port: 21,
        maxclients: 5,
        maxconnectionsperhost: 2,
        maxloginattempts: 1,
        timeoutidle: 1200,
        displaylogin: "",
        allowforeignaddress: false,
        allowrestart: false,
        identlookups: false,
        usereversedns: false,
        rootlogin: false,
        masqueradeaddress: "",
        dynmasqrefresh: 0,
        usepassiveports: false,
        minpassiveports: 49152,
        maxpassiveports: 65534,
        limittransferrate: false,
        maxuptransferrate: 0,
        maxdowntransferrate: 0,
        anonymous: false,
        requirevalidshell: true,
        transferlog: false,
        extraoptions: "",
      },
      tls: {
        enable: false,
        sslcertificateref: "",
        required: false,
        nosessionreuserequired: false,
        useimplicitssl: false,
        extraoptions: "",
      },
      shares: [
        {
          uuid: "6f7d3c5a-1b2e-4c8d-9a0f-1e2d3c4b5a61",
          enable: true,
          sharedfolderref: FOLDER_A,
          comment: "office,scans",
          extraoptions: "",
        },
        {
          uuid: "6f7d3c5a-1b2e-4c8d-9a0f-1e2d3c4b5a62",
          enable: false,
          sharedfolderref: FOLDER_B,
          comment: "",
          extraoptions: "",
        },
      ],
      banRules: [
        {
          uuid: "8a2b4c6d-3e5f-4a7b-8c9d-0e1f2a3b4c71",
          event: "MaxLoginAttempts",
          occurrence: 3,
          timeinterval: "00:30:00",
          expire: "00:10:00",
        },
        {
          uuid: "8a2b4c6d-3e5f-4a7b-8c9d-0e1f2a3b4c72",
          event: "ClientConnectRate",
          occurrence: 10,
          timeinterval: "00:01:00",
          expire: "01:00:00",
        },
      ],
      stats: FTP_STATS,
    },
    usbBackup: {
      jobs: [
        {
          uuid: "3c4d5e6f-7a8b-4c9d-8e0f-1a2b3c4d5e81",
          enable: true,
          mode: "push",
          sendemail: true,
          comment: "weekly",
          devicefile: "/dev/disk/by-id/usb-Example_Disk_0001-0:0-part1",
          sharedfolderref: FOLDER_B,
          reldirpath: "/photos",
          optionrecursive: true,
          optiontimes: true,
          optiongroup: true,
          optionowner: true,
          optioncompress: false,
          optionarchive: true,
          optiondelete: true,
          optionquiet: false,
          optionperms: true,
          optionacls: false,
          optionxattrs: false,
          optionpartial: false,
          extraoptions: "",
        },
        {
          uuid: "3c4d5e6f-7a8b-4c9d-8e0f-1a2b3c4d5e82",
          enable: false,
          mode: "pull",
          sendemail: false,
          comment: "",
          devicefile: "/dev/disk/by-id/usb-Example_Disk_0002-0:0-part1",
          sharedfolderref: FOLDER_A,
          reldirpath: "/",
          optionrecursive: true,
          optiontimes: true,
          optiongroup: true,
          optionowner: true,
          optioncompress: false,
          optionarchive: true,
          optiondelete: false,
          optionquiet: false,
          optionperms: true,
          optionacls: false,
          optionxattrs: false,
          optionpartial: false,
          extraoptions: "",
        },
      ],
      candidates: [
        {
          devicefile: "/dev/disk/by-id/usb-Example_Disk_0001-0:0-part1",
          description: "Example USB disk [/dev/sdf1, 931.51 GiB]",
        },
        {
          devicefile: "/dev/disk/by-id/usb-Example_Disk_0002-0:0-part1",
          description: "Example USB disk [/dev/sdg1, 1.82 TiB]",
        },
      ],
    },
    clamav: {
      settings: {
        enable: true,
        checks: 24,
        quarantine_sharedfolderref: "",
        logclean: false,
        scanpe: true,
        scanole2: true,
        scanhtml: true,
        scanpdf: true,
        scanelf: true,
        scanarchive: true,
        detectbrokenexecutables: false,
        alertbrokenmedia: false,
        algorithmicdetection: true,
        followdirectorysymlinks: false,
        followfilesymlinks: false,
        detectpua: false,
        extraoptions: "",
      },
      onAccess: [
        {
          uuid: "5e6f7a8b-9c0d-4e1f-8a2b-3c4d5e6f7a91",
          enable: true,
          sharedfolderref: FOLDER_A,
        },
      ],
      jobs: [
        {
          uuid: "6f7a8b9c-0d1e-4f2a-8b3c-4d5e6f7a8b92",
          enable: true,
          sharedfolderref: FOLDER_A,
          minute: "30",
          everynminute: false,
          hour: "2",
          everynhour: false,
          month: "*",
          dayofmonth: "*",
          everyndayofmonth: false,
          dayofweek: "7",
          sendemail: true,
          onaccess: false,
          virusaction: "quarantine",
          multiscan: true,
          verbose: false,
          comment: "weekly",
        },
      ],
      stats: CLAMAV_STATS,
    },
    podman: newPodmanMockState(),
    compose: newComposeMockState(),
    k8s: newK8sMockState(),
    qnap: newQnapMockState(),
    fileBrowser: {
      settings: {
        enable: true,
        port: 3670,
        sslcertificateref: "",
        sharedfolderref: FOLDER_A,
      },
    },
    nut: {
      settings: {
        enable: true,
        mode: "standalone",
        upsname: "ups",
        comment: "Office UPS",
        netclienthostname: "",
        netclientusername: "",
        netclientpassword: "",
        powervalue: 1,
        driverconf: "driver = usbhid-ups\nport = auto",
        shutdownmode: "fsd",
        shutdowntimer: 30,
        remotemonitor: false,
        remoteuser: "",
        remotepassword: "",
      },
      stats: NUT_STATS,
    },
    zfs: newZfsPluginMockState(),
    dirty: {},
    task: null,
    pageSetup: new Map(),
  };
}

/** The plugin index the mock serves: the tool's, written again with the session's corrections. */
export const pluginIndexOf = (state: PluginMockState): PluginIndex =>
  indexWithCorrections(PLUGIN_INDEX, state.pageSetup);

/** What a plugin call answers: OMV's reply, and the modules a write left pending. */
export type PluginAnswer =
  | { status: 200; value: unknown; dirty?: Readonly<Record<string, string>> }
  | { status: number; message: string };

const ok = (value: unknown): PluginAnswer => ({ status: 200, value });
const clone = <T>(value: T): T => structuredClone(value);
const paramsOf = (params: unknown): Row =>
  typeof params === "object" && params !== null && !Array.isArray(params)
    ? (params as Row)
    : {};

/** OMV's error for an object that is not stored (the database's XPath query finds nothing). */
const notFound = (uuid: unknown): PluginAnswer => ({
  status: 500,
  message: `Failed to execute XPath query '//*[uuid='${String(uuid)}']'.`,
});

const withFolderName = (row: Row): Row => ({
  ...row,
  sharedfoldername: FOLDER_NAMES.get(String(row.sharedfolderref)) ?? "",
});

/** A rpc.common.getlist reply: sorted, then the page asked for; limit null or -1 is all of it. */
function listReply(rows: readonly Row[], params: unknown): PluginAnswer {
  const p = paramsOf(params);
  let data = rows.map(clone);
  const field = typeof p.sortfield === "string" ? p.sortfield : null;
  if (field !== null) {
    data = [...data].sort((a, b) =>
      String(a[field] ?? "").localeCompare(String(b[field] ?? ""), "en", {
        numeric: true,
      }),
    );
  }
  if (typeof p.sortdir === "string" && p.sortdir.toLowerCase() === "desc") {
    data.reverse();
  }
  const start = typeof p.start === "number" ? p.start : 0;
  const limit = typeof p.limit === "number" ? p.limit : -1;
  const total = data.length;
  if (start >= 0 && limit >= 0) {
    data = data.slice(start, start + limit);
  }
  return ok({ total, data });
}

/** A set of one object of a list: a new one for OMV's new-object uuid, else the stored one replaced. */
function setRow(
  rows: Row[],
  params: unknown,
  keys: readonly string[],
): PluginAnswer {
  const p = paramsOf(params);
  const object: Row = Object.fromEntries(keys.map((k) => [k, clone(p[k])]));
  if (p.uuid === NEW_OBJECT_UUID) {
    object.uuid = crypto.randomUUID();
    rows.push(object);
    return ok(object);
  }
  const at = rows.findIndex((r) => r.uuid === p.uuid);
  if (at < 0) {
    return notFound(p.uuid);
  }
  rows[at] = object;
  return ok(object);
}

function deleteRow(rows: Row[], params: unknown): PluginAnswer {
  const uuid = paramsOf(params).uuid;
  const at = rows.findIndex((r) => r.uuid === uuid);
  if (at < 0) {
    return notFound(uuid);
  }
  rows.splice(at, 1);
  return ok(null);
}

function getRow(rows: readonly Row[], params: unknown): PluginAnswer {
  const uuid = paramsOf(params).uuid;
  const row = rows.find((r) => r.uuid === uuid);
  return row === undefined ? notFound(uuid) : ok(clone(row));
}

const USB_KEYS = [
  "uuid",
  "enable",
  "mode",
  "sendemail",
  "comment",
  "devicefile",
  "sharedfolderref",
  "reldirpath",
  "optionrecursive",
  "optiontimes",
  "optiongroup",
  "optionowner",
  "optioncompress",
  "optionarchive",
  "optiondelete",
  "optionquiet",
  "optionperms",
  "optionacls",
  "optionxattrs",
  "optionpartial",
  "extraoptions",
];
const SHARE_KEYS = [
  "uuid",
  "enable",
  "sharedfolderref",
  "comment",
  "extraoptions",
];
const BAN_KEYS = ["uuid", "event", "occurrence", "timeinterval", "expire"];
const ON_ACCESS_KEYS = ["uuid", "enable", "sharedfolderref"];
/** OMV stores a scan's schedule as text and answers getJob with lists (explode), set with text. */
const SCHEDULE = ["minute", "hour", "dayofmonth", "month", "dayofweek"];
const scheduleOf = (row: Row, map: (value: unknown) => unknown): Row => ({
  ...row,
  ...Object.fromEntries(
    SCHEDULE.filter((k) => k in row).map((k) => [k, map(row[k])]),
  ),
});

const SCAN_KEYS = [
  "uuid",
  "enable",
  "sharedfolderref",
  "minute",
  "everynminute",
  "hour",
  "everynhour",
  "month",
  "dayofmonth",
  "everyndayofmonth",
  "dayofweek",
  "sendemail",
  "onaccess",
  "virusaction",
  "multiscan",
  "verbose",
  "comment",
];

/** A write that succeeded: the stored value, and its module left pending. */
function written(
  state: PluginMockState,
  service: keyof typeof PLUGIN_MODULES,
  result: PluginAnswer,
): PluginAnswer {
  if (result.status !== 200) {
    return result;
  }
  const dirty = PLUGIN_MODULES[service];
  state.dirty = { ...state.dirty, ...dirty };
  return {
    status: 200,
    value: clone((result as { value: unknown }).value),
    dirty,
  };
}

function ftpAnswer(state: PluginMockState, method: string, params: unknown) {
  const ftp = state.ftp;
  switch (method) {
    case "getSettings":
      return ok(clone(ftp.settings));
    case "setSettings":
      ftp.settings = { ...ftp.settings, ...clone(paramsOf(params)) };
      return written(state, "FTP", ok(ftp.settings));
    case "getModTLSSettings":
      return ok(clone(ftp.tls));
    case "setModTLSSettings":
      ftp.tls = { ...ftp.tls, ...clone(paramsOf(params)) };
      return written(state, "FTP", ok(ftp.tls));
    case "getShareList":
      return listReply(ftp.shares.map(withFolderName), params);
    case "getShare":
      return getRow(ftp.shares, params);
    case "setShare":
      return written(state, "FTP", setRow(ftp.shares, params, SHARE_KEYS));
    case "deleteShare":
      return written(state, "FTP", deleteRow(ftp.shares, params));
    case "getModBanRuleList":
      return listReply(ftp.banRules, params);
    case "getModBanRule":
      return getRow(ftp.banRules, params);
    case "setModBanRule":
      return written(state, "FTP", setRow(ftp.banRules, params, BAN_KEYS));
    case "deleteModBanRule":
      return written(state, "FTP", deleteRow(ftp.banRules, params));
    case "getStats":
      return ok(ftp.settings.enable === true ? ftp.stats : "Service disabled");
    default:
      return undefined;
  }
}

function usbBackupAnswer(
  state: PluginMockState,
  method: string,
  params: unknown,
) {
  const usb = state.usbBackup;
  switch (method) {
    case "getList":
      return listReply(usb.jobs.map(withFolderName), params);
    case "get":
      return getRow(usb.jobs, params);
    case "getCandidates":
      return ok(clone(usb.candidates));
    case "set":
      return written(state, "UsbBackup", setRow(usb.jobs, params, USB_KEYS));
    case "delete":
      return written(state, "UsbBackup", deleteRow(usb.jobs, params));
    case "execute": {
      const found = getRow(usb.jobs, params);
      if (found.status !== 200) {
        return found;
      }
      state.task = {
        handle: USB_BACKUP_HANDLE,
        output: BACKUP_OUTPUT,
        polls: 0,
        running: true,
      };
      return ok(USB_BACKUP_HANDLE);
    }
    default:
      return undefined;
  }
}

function clamavAnswer(state: PluginMockState, method: string, params: unknown) {
  const clamav = state.clamav;
  switch (method) {
    case "getSettings":
      return ok(clone(clamav.settings));
    case "setSettings":
      clamav.settings = { ...clamav.settings, ...clone(paramsOf(params)) };
      return written(state, "ClamAV", ok(clamav.settings));
    case "getOnAccessPathList":
      return listReply(clamav.onAccess.map(withFolderName), params);
    case "getOnAccessPath":
      return getRow(clamav.onAccess, params);
    case "setOnAccessPath":
      return written(
        state,
        "ClamAV",
        setRow(clamav.onAccess, params, ON_ACCESS_KEYS),
      );
    case "deleteOnAccessPath":
      return written(state, "ClamAV", deleteRow(clamav.onAccess, params));
    case "getJobList":
      return listReply(clamav.jobs.map(withFolderName), params);
    case "getJob": {
      const found = getRow(clamav.jobs, params);
      return found.status === 200
        ? ok(
            scheduleOf((found as { value: Row }).value, (v) =>
              String(v).split(","),
            ),
          )
        : found;
    }
    case "setJob": {
      const stored = setRow(
        clamav.jobs,
        scheduleOf(paramsOf(params), (v) =>
          Array.isArray(v) ? v.join(",") : String(v),
        ),
        SCAN_KEYS,
      );
      return written(
        state,
        "ClamAV",
        stored.status === 200
          ? ok(
              scheduleOf((stored as { value: Row }).value, (v) =>
                String(v).split(","),
              ),
            )
          : stored,
      );
    }
    case "deleteJob":
      return written(state, "ClamAV", deleteRow(clamav.jobs, params));
    case "executeJob": {
      // OMV refuses a run while the module is pending: the scan's cron script is not written yet.
      if ("clamav" in state.dirty) {
        return {
          status: 500,
          message:
            "The configuration has been modified. You must apply the changes in order for them to take effect.",
        };
      }
      const found = getRow(clamav.jobs, params);
      if (found.status !== 200) {
        return found;
      }
      state.task = {
        handle: CLAMAV_SCAN_HANDLE,
        output: SCAN_OUTPUT,
        polls: 0,
        running: true,
      };
      return ok(CLAMAV_SCAN_HANDLE);
    }
    case "getStats":
      return clamav.settings.enable === true
        ? ok(clamav.stats)
        : ok("Service disabled");
    default:
      return undefined;
  }
}

/** Exec for the backup or scan task's handle only: one part of the output a poll, then it ends. */
function nutAnswer(state: PluginMockState, method: string, params: unknown) {
  switch (method) {
    case "get":
      return ok(clone(state.nut.settings));
    case "set":
      state.nut.settings = {
        ...state.nut.settings,
        ...clone(paramsOf(params)),
      };
      return written(state, "Nut", ok(state.nut.settings));
    case "getStats":
      return ok(state.nut.stats);
    case "getVariables":
      // The dashboard items' read (nut-battery.yaml, nut-info.yaml): upsc's variables with the dots
      // as underscores; with the service off, only the two the gauge needs, as 0.
      // The load moves a little with the clock, so the live chart (nut-load.yaml) has a line to draw.
      return ok(
        state.nut.settings.enable === true
          ? { ...clone(NUT_VARIABLES), ups_load: upsLoadNow() }
          : { battery_charge: 0, battery_charge_low: 0 },
      );
    default:
      return undefined;
  }
}

function fileBrowserAnswer(
  state: PluginMockState,
  method: string,
  params: unknown,
) {
  switch (method) {
    case "get":
      return ok(clone(state.fileBrowser.settings));
    case "set":
      state.fileBrowser.settings = {
        ...state.fileBrowser.settings,
        ...clone(paramsOf(params)),
      };
      return written(state, "FileBrowser", ok(state.fileBrowser.settings));
    default:
      return undefined;
  }
}

/** The UPS load now: 23 % give or take 6, in a slow wave, a whole number as upsc gives it. */
const upsLoadNow = (): number =>
  Math.round(23 + 6 * Math.sin(Date.now() / 20_000));

/** A UPS on mains, fully charged, as upsc reports one (no serial number). */
const NUT_VARIABLES = {
  battery_charge: 100,
  battery_charge_low: 20,
  battery_charge_warning: 50,
  battery_runtime: 2460,
  battery_runtime_low: 120,
  battery_type: "PbAc",
  battery_voltage: 13.6,
  battery_mfr_date: "2024/03/18",
  device_mfr: "American Power Conversion",
  device_model: "Back-UPS 900",
  input_voltage: 231,
  ups_load: 23,
  ups_status: "OL",
} as const;

function execAnswer(state: PluginMockState, method: string, params: unknown) {
  const p = paramsOf(params);
  if (state.task === null || p.filename !== state.task.handle) {
    return undefined;
  }
  const task = state.task;
  const OUTPUT = task.output;
  switch (method) {
    case "getOutput": {
      const pos = typeof p.pos === "number" ? p.pos : 0;
      const all = task.running
        ? OUTPUT.slice(0, Math.min(task.polls + 1, OUTPUT.length)).join("")
        : OUTPUT.join("");
      task.polls += 1;
      const running = task.running && task.polls < OUTPUT.length;
      task.running = running;
      return ok({
        filename: task.handle,
        pos: all.length,
        output: all.slice(pos),
        pendingOutput: false,
        running,
      });
    }
    case "isRunning":
      return ok({ filename: task.handle, running: task.running });
    case "stop":
      task.running = false;
      return ok(null);
    default:
      return undefined;
  }
}

/**
 * The mock backend's answer to one rpc.php call, or undefined when the call is not one of the five
 * plugins' (nor Exec for the backup task's handle): another handler answers it then. A write changes
 * `state` and says in `dirty` which modules it left pending.
 */
export function pluginAnswer(
  state: PluginMockState,
  service: string,
  method: string,
  params: unknown,
): PluginAnswer | undefined {
  switch (service) {
    case "FTP":
      return ftpAnswer(state, method, params) ?? unknownMethod();
    case "UsbBackup":
      return usbBackupAnswer(state, method, params) ?? unknownMethod();
    case "ClamAV":
      return clamavAnswer(state, method, params) ?? unknownMethod();
    case "Podman":
      return podmanAnswer(state.podman, method, params) ?? unknownMethod();
    case "Compose":
      return composeAnswer(state.compose, method, params) ?? unknownMethod();
    case "FolderBrowser":
      // A core call; the mock answers it here with a small tree, so the compose import dialogs'
      // folder chooser can go down and up (the contract's example lists the same folders anywhere).
      return method === "get" ? folderBrowserAnswer(params) : undefined;
    case "Nut":
      return nutAnswer(state, method, params) ?? unknownMethod();
    case "FileBrowser":
      return fileBrowserAnswer(state, method, params) ?? unknownMethod();
    case "Qnap": {
      // A settings write leaves the plugin's module pending, as its engine module marks it.
      const answer = qnapAnswer(state.qnap, method, params) ?? unknownMethod();
      return QNAP_DIRTY_METHODS.has(method)
        ? written(state, "Qnap", answer)
        : answer;
    }
    case ZFS_PLUGIN_SERVICE:
      return zfsPluginAnswer(state.zfs, method, params) ?? unknownMethod();
    case "WbPrefs":
      // The wallpaper is set at once; nothing is left pending.
      return method === "setWallpaper" ? ok(null) : unknownMethod();
    case "Kubectl":
    case "Crictl":
    case "K3s":
      return k8sAnswer(state.k8s, service, method, params) ?? unknownMethod();
    case "Exec":
      return isPodmanHandle(state.podman, paramsOf(params).filename)
        ? podmanExecAnswer(state.podman, method, params)
        : isComposeHandle(state.compose, paramsOf(params).filename)
          ? composeExecAnswer(state.compose, method, params)
          : execAnswer(state, method, params);
    case "AtriumUi":
      return atriumUiAnswer(state, method, params) ?? unknownMethod();
    default:
      return undefined;
  }
}

/**
 * Atrium UI's own service: the page setup of the five plugins, with corrections kept for the
 * session. The service refuses a package that is not installed, as OMV refuses with its message.
 */
function atriumUiAnswer(
  state: PluginMockState,
  method: string,
  params: unknown,
): PluginAnswer | undefined {
  const p = paramsOf(params);
  const pkg = typeof p.package === "string" ? p.package : "";
  const notInstalled: PluginAnswer = {
    status: 500,
    message: `The plugin '${pkg}' is not installed.`,
  };
  switch (method) {
    case "getPageSetupStatus":
      return ok(statusOf(state.pageSetup));
    case "getPageSetup": {
      const view = pageSetupOf(pkg, state.pageSetup);
      return view === undefined ? notInstalled : ok(view);
    }
    case "setPageSetupCorrections":
      return pageSetupOf(pkg, state.pageSetup) === undefined
        ? notInstalled
        : ok(setCorrections(state.pageSetup, pkg, p.corrections));
    case "resetPageSetupCorrections": {
      if (pageSetupOf(pkg, state.pageSetup) === undefined) {
        return notInstalled;
      }
      const reset = state.pageSetup.delete(pkg);
      return ok({
        package: pkg,
        reset,
        pageSetup: pageSetupOf(pkg, state.pageSetup),
      });
    }
    default:
      return undefined;
  }
}

const unknownMethod = (): PluginAnswer => ({
  status: 404,
  message: "The method does not exist for the RPC service.",
});

/** The answer as the transport reads it from the wire. */
export const fixedAnswerOf = (answer: PluginAnswer): FixedAnswer =>
  answer.status === 200
    ? { status: 200, value: (answer as { value: unknown }).value }
    : {
        status: answer.status,
        message: (answer as { message: string }).message,
        code: 0,
      };

/**
 * Whether the mock's plugins answer this call: one of the five plugins', Atrium UI's own service, or
 * Exec for the backup task or one of Podman's.
 */
export const isPluginCall = (
  service: string,
  params: unknown,
  state: PluginMockState,
): boolean =>
  PLUGIN_SERVICES.has(service) ||
  service === "AtriumUi" ||
  (service === "FolderBrowser" && paramsOf(params).type === "mntent") ||
  (service === "Exec" &&
    (paramsOf(params).filename === USB_BACKUP_HANDLE ||
      paramsOf(params).filename === CLAMAV_SCAN_HANDLE ||
      isPodmanHandle(state.podman, paramsOf(params).filename) ||
      isComposeHandle(state.compose, paramsOf(params).filename)));

export interface PluginHandlerOptions {
  /** Whether the mock session is signed in; every plugin call answers 401 while it is not. */
  signedIn?: () => boolean;
  /** Called with the modules a write left pending, so Config.isDirty and the band follow. */
  dirty?: (modules: Readonly<Record<string, string>>) => void;
}

/**
 * MSW handlers for the plugin index and the five plugins' calls. Put them before createRpcHandlers:
 * any other call passes through to it.
 */
export function pluginHandlers(
  state: PluginMockState,
  options: PluginHandlerOptions = {},
) {
  return [
    http.get("*/ui/plugins/index.json", () =>
      HttpResponse.json(pluginIndexOf(state)),
    ),
    // A graph page's picture, read as an <img> (UI-10): Rrd.getGraph only, as download.php serves it.
    http.get("*/download.php", async ({ request }) => {
      const url = new URL(request.url);
      if (
        url.searchParams.get("service") !== "Rrd" ||
        url.searchParams.get("method") !== "getGraph"
      ) {
        return undefined;
      }
      if (options.signedIn !== undefined && !options.signedIn()) {
        return replyOf({ status: 401, message: "Session not authenticated." });
      }
      let p: { kind?: unknown; period?: unknown } = {};
      try {
        p = JSON.parse(url.searchParams.get("params") ?? "{}") as typeof p;
      } catch {
        // OMV answers a parameter it cannot read with an error, not a picture.
      }
      if (typeof p.kind !== "string" || typeof p.period !== "string") {
        return replyOf({ status: 400, message: "Invalid RPC parameters." });
      }
      return new HttpResponse(await graphPicture(p.kind, p.period), {
        headers: { "Content-Type": "image/png", "Cache-Control": "no-store" },
      });
    }),
    http.post("*/rpc.php", async ({ request }) => {
      let body: { service?: unknown; method?: unknown; params?: unknown };
      try {
        body = (await request.clone().json()) as typeof body;
      } catch {
        return undefined;
      }
      if (typeof body.service !== "string" || typeof body.method !== "string") {
        return undefined;
      }
      if (!isPluginCall(body.service, body.params, state)) {
        return undefined;
      }
      if (options.signedIn !== undefined && !options.signedIn()) {
        return replyOf({ status: 401, message: "Session not authenticated." });
      }
      const answer = pluginAnswer(
        state,
        body.service,
        body.method,
        body.params,
      );
      if (answer === undefined) {
        return undefined;
      }
      if ("dirty" in answer && answer.dirty !== undefined) {
        options.dirty?.(answer.dirty);
      }
      return replyOf(fixedAnswerOf(answer));
    }),
  ];
}
