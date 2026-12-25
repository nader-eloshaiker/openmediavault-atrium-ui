// SPDX-License-Identifier: GPL-3.0-or-later
// Changing a pool's disks (slice 23): when each change can apply, which disks it may name, the pool's
// data layout an added group must match, and the requests, read from the mock's hand-written reports
// (which the model's tests check read like the captures).
import type { ZfsPoolDevice } from "@atrium-ui/react-api-omv/generated";
import { describe, expect, it } from "vitest";
import {
  newZfsMockState,
  poolDevices,
  poolReport,
} from "../mocks/zfsScenarios.ts";
import type { ZfsChoices, ZfsDiskChoice } from "./zfsChoices.ts";
import { matchDisks, parsePoolReport, poolState } from "./zfsModel.ts";
import {
  addVdevDecision,
  addVdevRequest,
  attachDecision,
  attachRequest,
  attachTargets,
  copiesAfterAttach,
  copiesAfterDetach,
  detachDecision,
  detachRequest,
  detachTargets,
  expandDecision,
  expandProblem,
  expandRequest,
  joinsExisting,
  newDisksDecision,
  poolDataLayout,
} from "./zfsPoolChanges.ts";

/** A story's pool as the page reads it: its report, its disks and its state. */
function pool(story: string, name = "tank") {
  const state = newZfsMockState(story);
  const p = state.pools.find((x) => x.name === name);
  if (p === undefined) {
    throw new Error(`no pool ${name} in ${story}`);
  }
  const report = parsePoolReport(poolReport(state, p));
  const disks = matchDisks(
    report,
    poolDevices(p) as unknown as ZfsPoolDevice[],
  );
  return {
    report,
    disks,
    state: poolState({ state: "ONLINE", status: "OK" }, report),
  };
}

const someEmpty = {
  state: "known",
  empty: [{ byId: "/dev/disk/by-id/ata-NEW" } as ZfsDiskChoice],
  reuse: [],
  unusable: [],
} as ZfsChoices;
const noneEmpty = { ...someEmpty, empty: [] } as ZfsChoices;

describe("new disks", () => {
  it("are offered only once the NAS's disks are read and one is empty", () => {
    expect(newDisksDecision({ state: "loading" })).toEqual({
      allowed: false,
      blocker: { kind: "disksLoading" },
    });
    expect(newDisksDecision({ state: "failed", error: null })).toEqual({
      allowed: false,
      blocker: { kind: "disksUnread" },
    });
    expect(newDisksDecision(noneEmpty)).toEqual({
      allowed: false,
      blocker: { kind: "noEmptyDisks" },
    });
    expect(newDisksDecision(someEmpty)).toEqual({ allowed: true });
    // Not read yet: the pool's page reads them once a dialog opens, which decides again.
    expect(newDisksDecision(null)).toEqual({ allowed: true });
  });
});

describe("the pool's own gate", () => {
  it("refuses every change while another change of this session runs", () => {
    const { state, disks, report } = pool("admin");
    for (const decision of [
      addVdevDecision(state, disks, someEmpty, true),
      expandDecision(state, disks, report, someEmpty, true),
      attachDecision(state, disks, someEmpty, true),
      detachDecision(state, disks, true),
    ]) {
      expect(decision).toEqual({
        allowed: false,
        blocker: { kind: "changing" },
      });
    }
  });

  it("refuses while the disks' roles are not known", () => {
    const { state, report } = pool("admin");
    expect(
      addVdevDecision(state, { known: false }, someEmpty, false),
    ).toMatchObject({ blocker: { kind: "rolesUnknown" } });
    expect(
      expandDecision(state, { known: false }, report, someEmpty, false),
    ).toMatchObject({ blocker: { kind: "rolesUnknown" } });
  });
});

describe("the pool's data layout", () => {
  it("reads a mirror's width, a RAID-Z group's width, and a stripe as basic", () => {
    expect(poolDataLayout(pool("admin").report)).toEqual({
      layout: "mirror",
      width: 2,
    });
    expect(poolDataLayout(pool("zfsRaidz1").report)).toEqual({
      layout: "raidz1",
      width: 3,
    });
    expect(poolDataLayout(pool("zfsStripe").report)).toEqual({
      layout: "basic",
      width: 1,
    });
    expect(poolDataLayout(pool("admin", "backup").report)).toEqual({
      layout: "basic",
      width: 1,
    });
    expect(poolDataLayout({ known: false })).toBeNull();
  });

  it("counts too few disks for the layout", () => {
    expect(expandProblem("mirror", 0)).toBe("noDisks");
    expect(expandProblem("mirror", 1)).toBe("tooFew");
    expect(expandProblem("mirror", 2)).toBeNull();
    expect(expandProblem("raidz2", 3)).toBe("tooFew");
    expect(expandProblem("basic", 1)).toBeNull();
  });
});

describe("attach and detach", () => {
  it("attaches to a mirror's or a single disk, never to a RAID-Z group's", () => {
    const mirror = pool("admin");
    expect(attachTargets(mirror.disks)).toHaveLength(2);
    expect(
      attachDecision(mirror.state, mirror.disks, someEmpty, false),
    ).toEqual({ allowed: true });
    const single = pool("admin", "backup");
    expect(attachTargets(single.disks)).toHaveLength(1);
    const raidz = pool("zfsRaidz1");
    expect(attachTargets(raidz.disks)).toHaveLength(0);
    expect(attachDecision(raidz.state, raidz.disks, someEmpty, false)).toEqual({
      allowed: false,
      blocker: { kind: "noAttachTarget" },
    });
  });

  it("detaches only from a mirror that keeps a working disk", () => {
    const mirror = pool("admin");
    expect(detachTargets(mirror.disks)).toHaveLength(2);
    expect(detachDecision(mirror.state, mirror.disks, false)).toEqual({
      allowed: true,
    });
    const single = pool("admin", "backup");
    expect(detachDecision(single.state, single.disks, false)).toEqual({
      allowed: false,
      blocker: { kind: "noMirror" },
    });
  });

  it("counts the copies before and after", () => {
    const { disks } = pool("admin");
    const single = pool("admin", "backup").disks;
    if (!disks.known || !single.known) {
      throw new Error("roles not known");
    }
    const [first] = disks.disks;
    const [only] = single.disks;
    if (first === undefined || only === undefined) {
      throw new Error("no disk");
    }
    expect(copiesAfterDetach(first)).toBe(1);
    expect(copiesAfterAttach(first)).toBe(3);
    expect(copiesAfterAttach(only)).toBe(2);
  });
});

describe("a log or special disk joins the one the pool has", () => {
  it("only when the pool has one of that kind", () => {
    const { report } = pool("admin");
    expect(joinsExisting("log", report)).toBe(false);
    expect(joinsExisting("cache", report)).toBe(false);
    const groups = pool("zfsGroups").report;
    expect(joinsExisting("cache", groups)).toBe(false);
  });
});

describe("the requests", () => {
  const id = "/dev/disk/by-id/ata-NEW";

  it("name the disks by id and never force", () => {
    expect(addVdevRequest("tank", "log", id)).toEqual({
      pool: "tank",
      vdevtype: "log",
      device: id,
      devalias: "id",
    });
    expect(expandRequest("tank", "mirror", [id, `${id}2`])).toEqual({
      name: "tank",
      vdevtype: "mirror",
      devices: [id, `${id}2`],
      force: false,
      devalias: "id",
    });
    expect(attachRequest("tank", "/dev/disk/by-id/ata-OLD", id)).toEqual({
      pool: "tank",
      olddevice: "/dev/disk/by-id/ata-OLD",
      newdevice: id,
    });
    expect(detachRequest("tank", id)).toEqual({ pool: "tank", device: id });
  });
});
