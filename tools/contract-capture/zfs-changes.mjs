#!/usr/bin/env node
// SPDX-License-Identifier: GPL-3.0-or-later
// Record the ZFS plugin's (openmediavault-zfs) replies for volumes and pool changes on the disposable
// test VM (slice 23): volumes made thick and thin, listed, grown, given a snapshot (and refused
// deletion while it has one) and deleted; a cache, a spare, a special disk and a log (twice, to see
// the second join the first as a mirror) added to a mirror; a disk detached from the mirror, then
// refused for the single disk left, and attached again; a RAID-Z1 pool's refusals of a basic group
// (expandPool) and of a disk attached to one of its members; and "Find ZFS file systems"
// (doDiscoverBg), adding a file system made outside OMV and removing one that is gone. ERASES THE
// FOUR DISKS IT IS GIVEN.
//
//   node tools/contract-capture/zfs-changes.mjs --disks /dev/sdb,/dev/sdc,/dev/sdd,/dev/sde --ssh <destination>
//
// Only for the test VM in $ATRIUM_UI_ENV (default ~/.config/atrium-ui/test.env), never the owner's
// server. It refuses to start while configuration changes are pending or any pool exists, and
// refuses any disk the plugin's own candidate list (Zfs.getEmptyCandidates) does not offer.
//
// --ssh runs fixed, test-only commands on the VM, each with values this tool has checked:
// `zpool status` of the test pool (to see where a disk went), `zpool remove` and `zpool detach` of a
// disk this tool added (to free it for the next step; not in the contract), `zfs create` and
// `zfs destroy` of a file system in the test pool outside OMV (for Find ZFS file systems), and
// clearing ZFS's marks from the four disks when the pools are gone.
//
// It ends, also after a failure, by deleting every file system and pool made of its disks, applying
// what is pending, clearing ZFS's marks and quick-wiping the four disks. Replies are scrubbed and
// verified as by capture.mjs and written as draft examples the same way. Credentials, the host and
// the disks' identifiers are never printed.
import { spawn } from "node:child_process";
import {
  ENV_PATH,
  Session,
  followTask,
  loadEnv,
  openCapture,
  sleep,
} from "./capture.mjs";

const GET_ALL = { start: 0, limit: null, sortfield: null, sortdir: null };
const DISK = /^\/dev\/[sv]d[a-z]$/;
const BY_ID = /^\/dev\/disk\/by-id\/[A-Za-z0-9._:+-]+$/;
const SSH_DESTINATION = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
// The pool, volumes and file systems this tool makes: documentation names, never the owner's.
const POOL = "tank";
const THICK = "vm-disk";
const THIN = "vm-thin";
const OUTSIDE = "made-outside";
const POOL_SETTINGS = {
  force: false,
  mountpoint: "",
  devalias: "id",
  ashift: true,
  ashiftval: 12,
  casesensitivity: "sensitive",
  compress: true,
  compresstype: "lz4",
};

function args(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i += 2) {
    const [flag, value] = [argv[i], argv[i + 1]];
    if (flag === "--disks") {
      out.disks = String(value).split(",");
    } else if (flag === "--ssh") {
      out.ssh = value;
    } else {
      throw new Error(`unknown argument ${flag}`);
    }
  }
  if (
    !Array.isArray(out.disks) ||
    out.disks.length !== 4 ||
    new Set(out.disks).size !== 4 ||
    !out.disks.every((d) => DISK.test(d))
  ) {
    throw new Error(
      "--disks takes four different whole-disk device files such as /dev/sdb,/dev/sdc,/dev/sdd,/dev/sde",
    );
  }
  if (!SSH_DESTINATION.test(String(out.ssh))) {
    throw new Error("--ssh takes an ssh destination such as omv8vm");
  }
  return out;
}

/** Run one fixed command on the VM over ssh and return its standard output. */
function ssh(destination, command) {
  return new Promise((resolve, reject) => {
    const child = spawn("ssh", ["-o", "BatchMode=yes", destination, command], {
      stdio: ["ignore", "pipe", "ignore"],
    });
    let out = "";
    child.stdout.on("data", (chunk) => {
      out += chunk;
    });
    child.on("error", reject);
    child.on("close", (code) =>
      code === 0
        ? resolve(out)
        : reject(new Error(`a test-only command on the VM failed (${code})`)),
    );
  });
}

const noRecord = () => {};

async function main() {
  const opts = args(process.argv.slice(2));
  const env = loadEnv(ENV_PATH);
  const { base, record, results, scrub } = await openCapture(env);
  const s = new Session(base);
  const signedIn = await s.login(env, "admin");
  if (signedIn.status !== 200) {
    throw new Error(`sign-in failed (HTTP ${signedIn.status})`);
  }
  const facts = [];
  const fact = (line) => facts.push(line);
  const [b, c, d, e] = opts.disks;

  const ok = async (service, method, params) => {
    const r = await s.call(service, method, params);
    if (r.status !== 200) {
      throw new Error(
        scrub(
          `${service}.${method} failed (HTTP ${r.status}): ${r.body.error?.message ?? ""}`,
        ).slice(0, 400),
      );
    }
    return r.body.response;
  };
  const capture = async (operationId, name, service, method, params) => {
    const r = await s.call(service, method, params);
    record(operationId, name, r.status, r.body);
    return r;
  };
  const said = (r) =>
    r.status === 200
      ? `HTTP 200, reply ${JSON.stringify(r.body.response)}`
      : `HTTP ${r.status}: ${scrub(r.body.error?.message ?? "").slice(0, 300)}`;
  const pending = async () => {
    const m = (await ok("System", "getInformation")).dirtyModules;
    return (
      (m && !Array.isArray(m) ? Object.keys(m).sort() : []).join(" ") ||
      "(none)"
    );
  };
  const runTask = async (service, method, params, name, rec = noRecord) => {
    const started = await s.call(service, method, params);
    if (started.status !== 200) {
      throw new Error(`${service}.${method} failed (HTTP ${started.status})`);
    }
    return followTask(s, started.body.response, name, rec, {}, { tries: 2400 });
  };
  const applyAll = async () => {
    const last = await runTask(
      "Config",
      "applyChangesBg",
      { modules: [], force: false },
      "apply",
    );
    if (last.status !== 200) {
      throw new Error("applying the pending changes failed");
    }
  };
  /** A sub-test: its failure is a fact, and the run goes on to the next. */
  const step = async (name, fn) => {
    try {
      await fn();
    } catch (err) {
      fact(`STEP FAILED ${name}: ${scrub(err.message).slice(0, 300)}`);
    }
  };
  const pools = () => ok("Zfs", "getPoolStatus");
  const rows = async () => (await ok("Zfs", "listPools", GET_ALL)).data;
  const poolDevices = (name) => ok("Zfs", "getPoolDevices", { name });
  const report = (name) =>
    ok("Zfs", "getObjectDetails", { name, type: "Pool" });
  /** The layout part of zpool status (the config block), one line per vdev, scrubbed. */
  const layout = async () =>
    scrub(
      (
        await ssh(
          opts.ssh,
          `zpool status ${POOL} | sed -n '/NAME/,/^$/p' | awk 'NR>1 && NF {print $1}'`,
        )
      )
        .trim()
        .split("\n")
        .map((x) => x.replace(/^\/dev\/disk\/by-id\/|-part\d+$/g, ""))
        .map((x) =>
          [...byId.entries()].reduce(
            (out, [disk, id]) =>
              out === id.slice("/dev/disk/by-id/".length)
                ? disk.slice("/dev/".length)
                : out,
            x,
          ),
        )
        .join(" "),
    );
  /** The by-id name of one of this tool's disks, as the plugin's candidate list offers it. */
  const offered = async (disk) => {
    const id = byId.get(disk);
    const list = (await ok("Zfs", "getEmptyCandidates")).map(
      (x) => x.devicefile,
    );
    if (!list.includes(id)) {
      throw new Error(`${disk} is not among the plugin's candidates`);
    }
    return id;
  };
  /** The path getPoolDevices gives for one of this tool's disks. */
  const memberPath = async (disk) => {
    const id = byId.get(disk);
    const row = (await poolDevices(POOL)).find(
      (x) => x.devicefile === id || x.devicefile.startsWith(`${id}-part`),
    );
    if (!row) {
      throw new Error(`${disk} is not a member of the test pool`);
    }
    return row.devicefile;
  };
  const waitIdle = async (name) => {
    for (let i = 0; i < 600; i++) {
      if (!/in progress/.test(await report(name))) {
        return;
      }
      await sleep(1000);
    }
    throw new Error("ZFS's work on the pool did not end in time");
  };
  const deleteObject = async (params, capturedAs) => {
    const started = await s.call("Zfs", "deleteObjectBg", params);
    if (capturedAs) {
      record("zfsDeleteObjectBg", capturedAs, started.status, started.body);
    }
    if (started.status !== 200) {
      throw new Error(`Zfs.deleteObjectBg (${params.type}) failed to start`);
    }
    return followTask(
      s,
      started.body.response,
      capturedAs
        ? `zfsDelete${capturedAs[0].toUpperCase()}${capturedAs.slice(1)}`
        : "delete",
      capturedAs ? record : noRecord,
      {},
      { tries: 240 },
    );
  };
  const clearAndWipe = async (disks) => {
    for (const disk of disks) {
      await ssh(
        opts.ssh,
        `zpool labelclear -f ${disk}1 2>/dev/null; zpool labelclear -f ${disk} 2>/dev/null; true`,
      );
      await runTask(
        "DiskMgmt",
        "wipe",
        { devicefile: disk, secure: false },
        "wipe",
      );
    }
    await ok("DiskMgmt", "rescan");
    await sleep(2000);
  };
  const deleteTestPool = async () => {
    for (const row of (await rows()).filter(
      (x) => x.pool === POOL && !x.poolroot && x.type !== "Pool",
    )) {
      await deleteObject(
        row.type === "Volume"
          ? { type: "Volume", name: row.path }
          : {
              type: row.type,
              name: row.path,
              mp: row.mountpoint,
              recursive: false,
            },
      );
    }
    const last = await deleteObject({
      type: "Pool",
      name: POOL,
      mp: `/${POOL}`,
      recursive: false,
    });
    if (last.status !== 200) {
      throw new Error("deleting the test pool failed");
    }
  };
  const createPool = async (pooltype, members) => {
    const devices = [];
    for (const disk of members) {
      devices.push(await offered(disk));
    }
    await ok("Zfs", "addPool", {
      ...POOL_SETTINGS,
      pooltype,
      name: POOL,
      devices,
    });
    await applyAll();
  };
  /** Free a disk this tool added in a supporting role, with zpool remove (not in the contract). */
  const removeDisk = async (disk) => {
    await ssh(opts.ssh, `zpool remove ${POOL} '${await memberPath(disk)}'`);
    await sleep(2000);
    await waitIdle(POOL);
    await clearAndWipe([disk]);
  };

  // ---- Before anything changes ----
  if ((await ok("Config", "isDirty")) !== false) {
    throw new Error(
      "the VM has pending configuration changes; apply or revert them first",
    );
  }
  if ((await pools()).length !== 0) {
    throw new Error(
      "the VM already has a ZFS pool; this tool starts from none",
    );
  }
  const disks = (await ok("DiskMgmt", "getList", GET_ALL)).data;
  const byId = new Map(
    disks
      .filter((x) => x.devicefile?.startsWith("/dev/disk/by-id/"))
      .map((x) => [x.canonicaldevicefile, x.devicefile]),
  );
  for (const disk of opts.disks) {
    if (!BY_ID.test(byId.get(disk) ?? "")) {
      throw new Error(`${disk} has no usable /dev/disk/by-id/ name`);
    }
    await offered(disk);
  }

  try {
    // ---- 1. Volumes, on a mirror of two ----
    await createPool("mirror", [b, c]);
    await step("volumes", async () => {
      const thick = await s.call("Zfs", "addObject", {
        type: "volume",
        path: POOL,
        name: THICK,
        size: "1G",
        thinvol: false,
      });
      fact(
        `addObject volume (1G, not thin): ${said(thick)}; pending ${await pending()}`,
      );
      const thin = await s.call("Zfs", "addObject", {
        type: "volume",
        path: POOL,
        name: THIN,
        size: "2G",
        thinvol: true,
      });
      fact(
        `addObject volume (2G, thin): ${said(thin)}; pending ${await pending()}`,
      );
      const again = await s.call("Zfs", "addObject", {
        type: "volume",
        path: POOL,
        name: THICK,
        size: "1G",
        thinvol: false,
      });
      fact(`addObject volume with a name already taken: ${said(again)}`);
      await applyAll();
      await capture("zfsListPools", "withVolumes", "Zfs", "listPools", GET_ALL);
      fact(
        `zfs get of the volumes: ${scrub(
          (
            await ssh(
              opts.ssh,
              `zfs get -H -o name,property,value volsize,refreservation,compression ${POOL}/${THICK} ${POOL}/${THIN} | tr '\\t\\n' '  '`,
            )
          ).trim(),
        )}`,
      );
      const grow = await s.call("Zfs", "setProperties", {
        type: "Volume",
        name: `${POOL}/${THICK}`,
        properties: [
          { property: "volsize", value: "2G", modified: true },
          { property: "compression", value: "zstd", modified: true },
        ],
      });
      fact(
        `setProperties volsize 2G and compression zstd: ${said(grow)}; pending ${await pending()}`,
      );
      const shrink = await s.call("Zfs", "setProperties", {
        type: "Volume",
        name: `${POOL}/${THIN}`,
        properties: [{ property: "volsize", value: "1G", modified: true }],
      });
      fact(`setProperties a smaller volsize: ${said(shrink)}`);
      const huge = await s.call("Zfs", "setProperties", {
        type: "Volume",
        name: `${POOL}/${THICK}`,
        properties: [{ property: "volsize", value: "64G", modified: true }],
      });
      record("zfsSetProperties", "volumeTooLarge", huge.status, huge.body);
      fact(
        `setProperties volsize larger than the pool (not thin): ${said(huge)}`,
      );
      if ((await ok("Config", "isDirty")) !== false) {
        await applyAll();
      }
      await capture(
        "zfsListPools",
        "withVolumesChanged",
        "Zfs",
        "listPools",
        GET_ALL,
      );
      // A snapshot: ZFS then refuses to delete the volume.
      await ok("Zfs", "quickSnapshot", {
        name: `${POOL}/${THICK}`,
        recursive: false,
      });
      const refused = await deleteObject(
        { type: "Volume", name: `${POOL}/${THICK}` },
        "volumeWithSnapshot",
      );
      fact(`deleteObjectBg of a volume with a snapshot: ${said(refused)}`);
      const snap = (await ok("Zfs", "getAllSnapshots", GET_ALL)).data.find(
        (x) => x.path?.startsWith(`${POOL}/${THICK}@`),
      );
      fact(
        `the volume's snapshot listed by getAllSnapshots: ${snap !== undefined}`,
      );
      if (snap) {
        await deleteObject({
          type: "Snapshot",
          name: snap.path,
          mp: "",
          recursive: false,
        });
      }
      const pending0 = await pending();
      const deleted = await deleteObject(
        { type: "Volume", name: `${POOL}/${THICK}` },
        "volume",
      );
      fact(
        `deleteObjectBg of a volume: ${said(deleted)}; pending before ${pending0}, after ${await pending()}`,
      );
      await deleteObject({ type: "Volume", name: `${POOL}/${THIN}` });
      if ((await ok("Config", "isDirty")) !== false) {
        await applyAll();
      }
    });

    // ---- 2. Supporting disks on the mirror ----
    for (const vdevtype of ["cache", "spare", "special"]) {
      await step(`addVdev ${vdevtype}`, async () => {
        const r = await s.call("Zfs", "addVdev", {
          pool: POOL,
          vdevtype,
          device: await offered(d),
          devalias: "id",
        });
        fact(
          `addVdev ${vdevtype}: ${said(r)}; pending ${await pending()}; layout ${await layout()}`,
        );
        if (r.status !== 200) {
          record("zfsAddVdev", `${vdevtype}Refused`, r.status, r.body);
          return;
        }
        if (vdevtype === "cache") {
          await capture(
            "zfsGetPoolDevices",
            "mirrorWithCache",
            "Zfs",
            "getPoolDevices",
            { name: POOL },
          );
          await capture(
            "zfsGetObjectDetails",
            "mirrorWithCache",
            "Zfs",
            "getObjectDetails",
            { name: POOL, type: "Pool" },
          );
        }
        await removeDisk(d);
      });
    }
    await step("addVdev log twice", async () => {
      const first = await s.call("Zfs", "addVdev", {
        pool: POOL,
        vdevtype: "log",
        device: await offered(d),
        devalias: "id",
      });
      fact(`addVdev log: ${said(first)}; layout ${await layout()}`);
      const second = await s.call("Zfs", "addVdev", {
        pool: POOL,
        vdevtype: "log",
        device: await offered(e),
        devalias: "id",
      });
      fact(
        `addVdev log a second time: ${said(second)}; pending ${await pending()}; layout ${await layout()}`,
      );
      await waitIdle(POOL);
      await capture(
        "zfsGetPoolDevices",
        "mirrorWithLogMirror",
        "Zfs",
        "getPoolDevices",
        { name: POOL },
      );
      await capture(
        "zfsGetObjectDetails",
        "mirrorWithLogMirror",
        "Zfs",
        "getObjectDetails",
        { name: POOL, type: "Pool" },
      );
      await ssh(opts.ssh, `zpool detach ${POOL} '${await memberPath(e)}'`);
      await clearAndWipe([e]);
      await removeDisk(d);
    });

    // ---- 3. Detach and attach ----
    await step("detach and attach", async () => {
      const detached = await s.call("Zfs", "deviceDetach", {
        pool: POOL,
        device: await memberPath(c),
      });
      fact(
        `deviceDetach from the mirror: ${said(detached)}; pending ${await pending()}; layout ${await layout()}`,
      );
      const last = await s.call("Zfs", "deviceDetach", {
        pool: POOL,
        device: await memberPath(b),
      });
      record("zfsDeviceDetach", "notMirror", last.status, last.body);
      fact(`deviceDetach of the single disk left: ${said(last)}`);
      await clearAndWipe([c]);
      const attached = await s.call("Zfs", "deviceAttach", {
        pool: POOL,
        olddevice: await memberPath(b),
        newdevice: await offered(c),
      });
      fact(
        `deviceAttach to the single disk: ${said(attached)}; pending ${await pending()}; layout ${await layout()}`,
      );
      await waitIdle(POOL);
      const third = await s.call("Zfs", "deviceAttach", {
        pool: POOL,
        olddevice: await memberPath(b),
        newdevice: await offered(d),
      });
      fact(
        `deviceAttach a third disk to the mirror: ${said(third)}; layout ${await layout()}`,
      );
      await waitIdle(POOL);
      if (third.status === 200) {
        await ok("Zfs", "deviceDetach", {
          pool: POOL,
          device: await memberPath(d),
        });
        await clearAndWipe([d]);
      }
      const wrongGroup = await s.call("Zfs", "expandPool", {
        name: POOL,
        vdevtype: "basic",
        devices: [await offered(d)],
        force: false,
        devalias: "id",
      });
      record(
        "zfsExpandPool",
        "mismatchMirror",
        wrongGroup.status,
        wrongGroup.body,
      );
      fact(`expandPool of a mirror with a basic group: ${said(wrongGroup)}`);
      const rightGroup = await s.call("Zfs", "expandPool", {
        name: POOL,
        vdevtype: "mirror",
        devices: [await offered(d), await offered(e)],
        force: false,
        devalias: "id",
      });
      fact(
        `expandPool of a mirror with a mirror: ${said(rightGroup)}; pending ${await pending()}; layout ${await layout()}`,
      );
    });

    // ---- 4. Find ZFS file systems ----
    await step("doDiscoverBg", async () => {
      if ((await ok("Config", "isDirty")) !== false) {
        await applyAll();
      }
      await ssh(opts.ssh, `zfs create ${POOL}/${OUTSIDE}`);
      const before = (
        await ok("FileSystemMgmt", "getList", GET_ALL)
      ).data.filter((f) => f.type === "zfs").length;
      const started = await s.call("Zfs", "doDiscoverBg", {
        addMissing: true,
        deleteStale: false,
      });
      record("zfsDoDiscoverBg", "started", started.status, started.body);
      const last = await followTask(
        s,
        started.body.response,
        "zfsDiscover",
        record,
        {},
        { tries: 240 },
      );
      const after = (
        await ok("FileSystemMgmt", "getList", GET_ALL)
      ).data.filter((f) => f.type === "zfs").length;
      fact(
        `doDiscoverBg add missing: ${last.status === 200 ? `output ${JSON.stringify(scrub(String(last.body.response.output)))}` : said(last)}; ZFS file systems OMV lists ${before} -> ${after}; pending ${await pending()}`,
      );
      fact(
        `configuration backups: ${(await ssh(opts.ssh, "ls /etc/openmediavault/config-zfs-*.xml 2>/dev/null | wc -l")).trim()}`,
      );
      await applyAll();
      const again = await runTask(
        "Zfs",
        "doDiscoverBg",
        { addMissing: true, deleteStale: false },
        "zfsDiscoverAgain",
      );
      fact(
        `doDiscoverBg with nothing to add: task HTTP ${again.status}; pending ${await pending()}`,
      );
      await ssh(opts.ssh, `zfs destroy ${POOL}/${OUTSIDE}`);
      const stale = await runTask(
        "Zfs",
        "doDiscoverBg",
        { addMissing: true, deleteStale: true },
        "zfsDiscoverStale",
      );
      const afterStale = (
        await ok("FileSystemMgmt", "getList", GET_ALL)
      ).data.filter((f) => f.type === "zfs").length;
      fact(
        `doDiscoverBg delete stale after zfs destroy: task HTTP ${stale.status}; ZFS file systems OMV lists ${afterStale}; pending ${await pending()}`,
      );
      if ((await ok("Config", "isDirty")) !== false) {
        await applyAll();
      }
    });

    // ---- 5. RAID-Z1: refusals ----
    await deleteTestPool();
    await applyAll();
    await clearAndWipe(opts.disks);
    await createPool("raidz1", [b, c, d]);
    await step("RAID-Z1", async () => {
      const attach = await s.call("Zfs", "deviceAttach", {
        pool: POOL,
        olddevice: await memberPath(b),
        newdevice: await offered(e),
      });
      record("zfsDeviceAttach", "raidzMember", attach.status, attach.body);
      fact(
        `deviceAttach to a RAID-Z1 member: ${said(attach)}; layout ${await layout()}`,
      );
      const detach = await s.call("Zfs", "deviceDetach", {
        pool: POOL,
        device: await memberPath(b),
      });
      fact(`deviceDetach of a RAID-Z1 member: ${said(detach)}`);
      const expand = await s.call("Zfs", "expandPool", {
        name: POOL,
        vdevtype: "basic",
        devices: [await offered(e)],
        force: false,
        devalias: "id",
      });
      record("zfsExpandPool", "mismatchRaidz", expand.status, expand.body);
      fact(
        `expandPool of a RAID-Z1 with a basic group: ${said(expand)}; layout ${await layout()}`,
      );
    });
  } finally {
    try {
      if ((await pools()).some((p) => p.name === POOL)) {
        await deleteTestPool();
      }
      if ((await ok("Config", "isDirty")) !== false) {
        await applyAll();
      }
      await clearAndWipe(opts.disks);
      fact(
        `after cleanup: pools ${(await pools()).length}; pending ${await pending()}`,
      );
    } finally {
      await s.call("Session", "logout");
      for (const line of [...results, ...facts.map((f) => scrub(f))]) {
        console.log(line);
      }
      if (results.some((l) => l.startsWith("FAIL"))) {
        process.exitCode = 1;
      }
    }
  }
}

main().catch((err) => {
  // The message is ours, the network's or the server's; it never carries a credential.
  console.error(`capture failed: ${err.message}`);
  process.exitCode = 1;
});
