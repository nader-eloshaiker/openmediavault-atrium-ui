#!/usr/bin/env node
// SPDX-License-Identifier: GPL-3.0-or-later
// Record a shared folder's file permissions (ShareMgmt.getFileACL and setFileACL) on the disposable
// test VM: a new folder with no entry of its own; entries for a person and a group; what an entry
// becomes once its account is deleted; "Apply to everything inside" (recursive); "Replace existing
// entries" (replace), with entries and with none; a name the system does not know; and a folder on a
// file system OMV does not mark as having POSIX ACLs (ZFS; OMV cannot make a shared folder on FAT,
// whose files have no owner). ERASES THE TWO DISKS IT IS GIVEN.
//
//   node tools/contract-capture/fileacl.mjs --ext4 /dev/sdb --zfs /dev/sdc --ssh <destination>
//
// Only for the test VM in $ATRIUM_UI_ENV (default ~/.config/atrium-ui/test.env), never the owner's
// server. It needs the ZFS plugin. It refuses to start while configuration changes are pending,
// while a test person or group or any ZFS pool exists, and for any disk the server's (or the ZFS
// plugin's) candidate list does not offer.
//
// --ssh runs fixed, test-only commands on the VM, each with values this tool has checked: making a
// folder and a file inside a folder it made, ZFS's acltype of the test pool, `getfacl` of those
// (what the task did on the disk, which the RPC does not show: the default entries, and the files
// inside), and clearing ZFS's marks from the disk.
//
// It ends, also after a failure, by removing the shared folders, people and group it made,
// deleting its pool, unmounting its file system, applying what is pending and quick-wiping the two disks. Replies are
// scrubbed and verified as by capture.mjs and written as draft examples the same way. Credentials,
// the host, the passwords and the disks' identifiers are never printed.
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import {
  ENV_PATH,
  Session,
  followTask,
  loadEnv,
  openCapture,
} from "./capture.mjs";

const GET_ALL = { start: 0, limit: null, sortfield: null, sortdir: null };
const GET_ALL_SEARCH = { ...GET_ALL, search: null };
const NEW = "fa4b1c66-ef79-11e5-87a0-0002b3a176b4";
const DISK = /^\/dev\/[sv]d[a-z]$/;
const SSH_DESTINATION = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
// A folder this tool made: under /srv, of safe characters only.
const SAFE_PATH = /^\/(?:srv|tank)\/[A-Za-z0-9._/-]+$/;
const BY_ID = /^\/dev\/disk\/by-id\/[A-Za-z0-9._:+-]+$/;
const POOL = "tank";
// The interface's fixed settings for a new pool (design phase-5-zfs 12.1).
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
// Documentation names (design 11.2), never the owner's.
const PEOPLE = ["alex", "sam"];
const GROUP = "family";

function args(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i += 2) {
    const [flag, value] = [argv[i], argv[i + 1]];
    if (!["--ext4", "--zfs", "--ssh"].includes(flag)) {
      throw new Error(`unknown argument ${flag}`);
    }
    out[flag.slice(2)] = value;
  }
  if (
    !DISK.test(String(out.ext4)) ||
    !DISK.test(String(out.zfs)) ||
    out.ext4 === out.zfs
  ) {
    throw new Error(
      "--ext4 and --zfs take two different whole-disk device files such as /dev/sdb",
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
      ? "accepted"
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
    } catch (e) {
      fact(`STEP FAILED ${name}: ${scrub(e.message).slice(0, 300)}`);
    }
  };
  const folders = async () => (await ok("ShareMgmt", "getList", GET_ALL)).data;
  const folderPath = async (uuid) => {
    const f = (await folders()).find((x) => x.uuid === uuid);
    const p = `${f?.mntent?.dir ?? ""}/${f?.reldirpath ?? ""}`
      .replace(/\/+$/, "")
      .replace(/\/+/g, "/");
    if (!SAFE_PATH.test(p) || p.includes("..")) {
      throw new Error("a folder path this tool did not expect");
    }
    return p;
  };
  /** getfacl of a path this tool made, the access and default entries, without its header. */
  const onDisk = async (p) =>
    (
      await ssh(
        opts.ssh,
        `getfacl --omit-header --no-effective -- '${p}' 2>&1 | tr '\\n' ' '`,
      )
    ).trim();
  /**
   * Start setFileACL and follow it to the end. The task's last poll is recorded as
   * execGetOutput.<name>Finished (or Failed) unless `rec` is noRecord; the handle only when `start`
   * is set (one handle example is enough).
   */
  const setAcl = async (name, params, rec = record, start = false) => {
    const started = await s.call("ShareMgmt", "setFileACL", params);
    if (start || started.status !== 200) {
      rec(
        "shareMgmtSetFileACL",
        start ? "started" : name,
        started.status,
        started.body,
      );
    }
    if (started.status !== 200) {
      return { started, last: null };
    }
    const last = await followTask(
      s,
      started.body.response,
      name,
      rec,
      {},
      { tries: 240 },
    );
    return { started, last };
  };
  const taskSaid = ({ started, last }) =>
    started.status !== 200
      ? `start ${said(started)}`
      : last.status === 200
        ? `finished, output ${JSON.stringify(scrub(String(last.body.response.output ?? "")).slice(0, 200))}`
        : `task ${said(last)}`;

  // ---- preconditions ----
  if ((await ok("Config", "isDirty")) !== false) {
    throw new Error(
      "the VM has pending configuration changes; apply or revert them first",
    );
  }
  const users = (await ok("UserMgmt", "getUserList", GET_ALL_SEARCH)).data.map(
    (u) => u.name,
  );
  const groups = (
    await ok("UserMgmt", "getGroupList", GET_ALL_SEARCH)
  ).data.map((g) => g.name);
  if (PEOPLE.some((p) => users.includes(p)) || groups.includes(GROUP)) {
    throw new Error("a test person or group already exists; remove it first");
  }
  const candidates = await runTask(
    "FileSystemMgmt",
    "getCandidatesBg",
    {},
    "fsCandidates",
  );
  const offered = new Set(
    JSON.parse(candidates.body.response.output).map((c) => c.devicefile),
  );
  if (!offered.has(opts.ext4)) {
    throw new Error(
      `${opts.ext4} is not among the server's candidates; nothing was changed`,
    );
  }
  if ((await ok("Zfs", "getPoolStatus")).length !== 0) {
    throw new Error(
      "the VM has a ZFS pool; this tool runs only on a VM without any",
    );
  }
  // The description names the disk as "Model [/dev/sdc, 8.00 GiB]" (OMV 8.6) or as
  // "/dev/sdc [Model, 8.00 GiB, S/N …]" (OMV 8.9).
  const zfsOffered = (await ok("Zfs", "getEmptyCandidates")).find(
    (x) =>
      x.description?.includes(`[${opts.zfs},`) ||
      x.description?.startsWith(`${opts.zfs} [`),
  );
  if (!zfsOffered || !BY_ID.test(zfsOffered.devicefile)) {
    throw new Error(
      `${opts.zfs} is not among the ZFS plugin's candidates; nothing was changed`,
    );
  }

  const made = {
    folders: [],
    people: [],
    group: false,
    mounts: [],
    pool: false,
    wiped: [],
  };
  const mount = async (disk, comment) => {
    const candidate = (await ok("FileSystemMgmt", "getMountCandidates")).find(
      (f) =>
        f.parentdevicefile === disk ||
        f.devicefile === disk ||
        f.canonicaldevicefile?.startsWith(disk),
    );
    if (!candidate) {
      throw new Error(`the file system on ${disk} is not a mount candidate`);
    }
    const entry = await ok("FileSystemMgmt", "setMountPoint", {
      id: candidate.canonicaldevicefile,
      usagewarnthreshold: 85,
      comment,
    });
    made.mounts.push(entry.dir);
    await applyAll();
    return entry.uuid;
  };
  const newFolder = async (name, mntentref) => {
    const uuid = (
      await ok("ShareMgmt", "set", {
        uuid: NEW,
        name,
        comment: "",
        mntentref,
        reldirpath: `${name}/`,
        mode: "775",
      })
    ).uuid;
    made.folders.push(uuid);
    await applyAll();
    return uuid;
  };

  try {
    // ---- The file systems, the people and the folders ----
    made.wiped.push(opts.ext4);
    const created = await runTask(
      "FileSystemMgmt",
      "create",
      { devicefile: opts.ext4, type: "ext4" },
      "createExt4",
    );
    if (created.status !== 200) {
      throw new Error("creating EXT4 failed");
    }
    const ext4 = await mount(opts.ext4, "Media");
    made.wiped.push(opts.zfs);
    await ok("Zfs", "addPool", {
      ...POOL_SETTINGS,
      pooltype: "basic",
      name: POOL,
      devices: [zfsOffered.devicefile],
    });
    made.pool = true;
    await applyAll();
    const zfsRow = (await ok("ShareMgmt", "getCandidates")).find((c) =>
      /tank/.test(c.description),
    );
    if (!zfsRow) {
      throw new Error("the test pool is not offered for shared folders");
    }
    const zfs = zfsRow.uuid;
    fact(
      `ZFS acltype of the test pool: ${(await ssh(opts.ssh, `zfs get -H -o value acltype ${POOL}`)).trim()}`,
    );

    for (const name of PEOPLE) {
      await ok("UserMgmt", "setUser", {
        name,
        groups: ["users"],
        password: randomBytes(18).toString("base64url"),
        email: "",
        comment: "",
        disallowusermod: false,
        sshpubkeys: [],
      });
      made.people.push(name);
    }
    await ok("UserMgmt", "setGroup", {
      name: GROUP,
      comment: "",
      members: [],
    });
    made.group = true;
    await applyAll();

    const data = await newFolder("data", ext4);
    const dataPath = await folderPath(data);
    const card = await newFolder("photos", zfs);
    const rows = await folders();
    fact(
      `posixacl in getList: EXT4 ${rows.find((f) => f.uuid === data)?.mntent?.posixacl}, ZFS ${rows.find((f) => f.uuid === card)?.mntent?.posixacl}`,
    );
    const root = { uuid: data, file: "/" };

    // ---- 1. A new folder: no entry of its own ----
    await capture(
      "shareMgmtGetFileACL",
      "plain",
      "ShareMgmt",
      "getFileACL",
      root,
    );
    fact(`a new folder on the disk: ${await onDisk(dataPath)}`);

    // ---- 2. Entries for a person and a group ----
    const pending0 = await pending();
    const first = await setAcl(
      "fileAcl",
      {
        ...root,
        recursive: false,
        replace: false,
        owner: "root",
        group: "users",
        userperms: 7,
        groupperms: 7,
        otherperms: 5,
        users: [{ name: "alex", perms: 7 }],
        groups: [{ name: GROUP, perms: 5 }],
      },
      record,
      true,
    );
    fact(
      `setFileACL with entries: ${taskSaid(first)}; pending before ${pending0}, after ${await pending()}`,
    );
    await capture(
      "shareMgmtGetFileACL",
      "withEntries",
      "ShareMgmt",
      "getFileACL",
      root,
    );
    fact(`with entries, on the disk: ${await onDisk(dataPath)}`);

    // ---- 3. Apply to everything inside ----
    await step("recursive", async () => {
      await ssh(
        opts.ssh,
        `mkdir -p '${dataPath}/inside' && echo x > '${dataPath}/inside/file.txt' && chmod 600 '${dataPath}/inside/file.txt'`,
      );
      fact(
        `inside, before: folder ${await onDisk(`${dataPath}/inside`)}; file ${await onDisk(`${dataPath}/inside/file.txt`)}`,
      );
      const notRecursive = await setAcl(
        "notRecursive",
        {
          ...root,
          recursive: false,
          replace: false,
          users: [{ name: "sam", perms: 5 }],
          groups: [],
        },
        noRecord,
      );
      fact(
        `not recursive: ${taskSaid(notRecursive)}; inside file now ${await onDisk(`${dataPath}/inside/file.txt`)}`,
      );
      const recursive = await setAcl(
        "recursive",
        {
          ...root,
          recursive: true,
          replace: false,
          owner: "alex",
          group: GROUP,
          userperms: 7,
          groupperms: 5,
          otherperms: 0,
          users: [{ name: "sam", perms: 6 }],
          groups: [],
        },
        noRecord,
      );
      fact(
        `recursive: ${taskSaid(recursive)}; folder ${await onDisk(dataPath)}; inside folder ${await onDisk(`${dataPath}/inside`)}; inside file ${await onDisk(`${dataPath}/inside/file.txt`)}`,
      );
    });

    // ---- 4. Replace existing entries ----
    await step("replace", async () => {
      const replaced = await setAcl(
        "replace",
        {
          ...root,
          recursive: false,
          replace: true,
          users: [],
          groups: [{ name: GROUP, perms: 7 }],
        },
        noRecord,
      );
      fact(
        `replace with one group entry: ${taskSaid(replaced)}; on the disk ${await onDisk(dataPath)}`,
      );
      const emptied = await setAcl(
        "replaceAll",
        { ...root, recursive: false, replace: true, users: [], groups: [] },
        noRecord,
      );
      fact(
        `replace with no entries and no digits: ${taskSaid(emptied)}; on the disk ${await onDisk(dataPath)}`,
      );
      const nothing = await setAcl(
        "nothing",
        { ...root, recursive: false, replace: false, users: [], groups: [] },
        noRecord,
      );
      fact(
        `nothing to do (no replace, no entries, no owner, no digits): ${taskSaid(nothing)}`,
      );
    });

    // ---- 5. An entry for an account that is then deleted ----
    await step("deleted account", async () => {
      await setAcl(
        "forSam",
        {
          ...root,
          recursive: false,
          replace: false,
          users: [
            { name: "sam", perms: 7 },
            { name: "alex", perms: 5 },
          ],
          groups: [],
        },
        noRecord,
      );
      await ok("UserMgmt", "deleteUser", { name: "sam" });
      made.people = made.people.filter((p) => p !== "sam");
      await applyAll();
      await capture(
        "shareMgmtGetFileACL",
        "unknownEntry",
        "ShareMgmt",
        "getFileACL",
        root,
      );
      fact(`after deleting sam, on the disk: ${await onDisk(dataPath)}`);
    });

    // ---- 6. Refusals ----
    await step("unknown name", async () => {
      const unknown = await setAcl("fileAcl", {
        ...root,
        recursive: false,
        replace: false,
        users: [{ name: "nosuchperson", perms: 7 }],
        groups: [],
      });
      fact(
        `an entry for a name the system does not know: ${taskSaid(unknown)}; on the disk ${await onDisk(dataPath)}`,
      );
      const owner = await setAcl(
        "unknownOwner",
        {
          ...root,
          recursive: false,
          replace: false,
          owner: "nosuchperson",
          users: [],
          groups: [],
        },
        noRecord,
      );
      fact(`an owner the system does not know: ${taskSaid(owner)}`);
      const deep = await s.call("ShareMgmt", "getFileACL", {
        uuid: data,
        file: "/../",
      });
      fact(`getFileACL with "..": ${said(deep)}`);
      const missing = await s.call("ShareMgmt", "getFileACL", {
        uuid: data,
        file: "/nosuchfolder",
      });
      fact(
        `getFileACL of a path that is not there: ${said(missing)} ${missing.status === 200 ? JSON.stringify(scrub(missing.body.response)).slice(0, 200) : ""}`,
      );
    });
    await step("ZFS", async () => {
      const zfsRoot = { uuid: card, file: "/" };
      const read = await s.call("ShareMgmt", "getFileACL", zfsRoot);
      fact(`getFileACL on ZFS: ${said(read)}`);
      const entries = await setAcl(
        "zfs",
        {
          ...zfsRoot,
          recursive: false,
          replace: false,
          users: [{ name: "alex", perms: 7 }],
          groups: [],
        },
        noRecord,
      );
      fact(
        `setFileACL with an entry on ZFS: ${taskSaid(entries)}; on the disk ${await onDisk(await folderPath(card))}`,
      );
      const digits = await setAcl(
        "zfsDigits",
        {
          ...zfsRoot,
          recursive: false,
          replace: false,
          owner: "alex",
          userperms: 7,
          groupperms: 5,
          otherperms: 5,
          users: [],
          groups: [],
        },
        noRecord,
      );
      fact(
        `setFileACL with an owner and digits only on ZFS: ${taskSaid(digits)}`,
      );
    });
  } finally {
    try {
      for (const uuid of made.folders) {
        const r = await s.call("ShareMgmt", "delete", {
          uuid,
          recursive: false,
        });
        if (r.status !== 200) {
          fact(`cleanup: a shared folder was not deleted (${said(r)})`);
        }
      }
      for (const name of made.people) {
        await s.call("UserMgmt", "deleteUser", { name });
      }
      if (made.group) {
        await s.call("UserMgmt", "deleteGroup", { name: GROUP });
      }
      if ((await ok("Config", "isDirty")) !== false) {
        await applyAll();
      }
      if (made.pool) {
        const last = await runTask(
          "Zfs",
          "deleteObjectBg",
          { type: "Pool", name: POOL, mp: `/${POOL}`, recursive: false },
          "deletePool",
        );
        fact(`cleanup: pool deleted ${last.status === 200}`);
      }
      for (const dir of made.mounts) {
        await s.call("FileSystemMgmt", "umountByDir", { dir });
      }
      if ((await ok("Config", "isDirty")) !== false) {
        await applyAll();
      }
      for (const disk of made.wiped) {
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
      fact(`after cleanup: pending ${await pending()}`);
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
