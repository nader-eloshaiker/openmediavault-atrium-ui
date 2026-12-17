// SPDX-License-Identifier: GPL-3.0-or-later
import { CONTRACT_EXAMPLES } from "@atrium-ui/react-api-omv/examples";
import { RpcError } from "@atrium-ui/react-api-omv/transport";
import { describe, expect, it } from "vitest";
import {
  checkBlocker,
  isNotCheckedYet,
  scheduleOf,
  searchPackages,
  softwareRequest,
  toUpdatesDraft,
  updatesChanges,
  updatesRequest,
  updatesSaveSteps,
  upgradeSummary,
  type UpdatesDraft,
} from "./updatesModel.ts";

const KERNEL = CONTRACT_EXAMPLES.aptEnumerateUpgraded.kernel.value;
const TWO = CONTRACT_EXAMPLES.aptEnumerateUpgraded.two.value;

const rpcError = (message: string, status = 500) =>
  new RpcError({
    status,
    code: 0,
    message,
    operationId: "aptEnumerateUpgraded",
  });

describe("isNotCheckedYet", () => {
  it("knows OMV's refusal before the first refresh, and nothing else", () => {
    expect(
      isNotCheckedYet(
        rpcError(
          CONTRACT_EXAMPLES.aptEnumerateUpgraded.notChecked.value.message,
        ),
      ),
    ).toBe(true);
    expect(isNotCheckedYet(rpcError("Failed to read the file."))).toBe(false);
    expect(isNotCheckedYet(new Error("The index of upgradeable"))).toBe(false);
    expect(isNotCheckedYet(undefined)).toBe(false);
  });
});

describe("upgradeSummary", () => {
  it("counts the packages and the new ones, and names a kernel and openmediavault itself", () => {
    expect(upgradeSummary(KERNEL)).toEqual({
      count: 6,
      added: 1,
      restart: ["kernel", "openmediavault"],
    });
  });

  it.each([
    [[{ name: "linux-image-amd64", oldversion: "1" }], ["kernel"]],
    [[{ name: "openmediavault", oldversion: "1" }], ["openmediavault"]],
    [[{ name: "openmediavault-zfs", oldversion: "1" }], []],
    [[{ name: "linux-headers-amd64", oldversion: "1" }], []],
    [[], []],
  ])("restart reasons of %j: %j", (packages, restart) => {
    expect(upgradeSummary(packages).restart).toEqual(restart);
  });

  it("says nothing needs a restart for two library updates", () => {
    expect(upgradeSummary(TWO)).toEqual({ count: 2, added: 1, restart: [] });
  });
});

describe("searchPackages", () => {
  it.each([
    ["", 6],
    ["  ", 6],
    ["openssl", 1],
    ["ssl", 2],
    ["OPENSSL", 1],
    ["linux image", 2],
    ["stable-security kernel", 0],
    ["stable-updates", 1],
    ["nothing-like-this", 0],
  ])("%j finds %i", (search, found) => {
    expect(searchPackages(KERNEL, search)).toHaveLength(found);
  });
});

describe("checkBlocker", () => {
  it.each([
    [{ pending: undefined, checking: false, installing: false }, null],
    [{ pending: [], checking: false, installing: false }, null],
    [{ pending: ["apticron"], checking: false, installing: false }, null],
    [
      { pending: ["apt", "nginx"], checking: false, installing: false },
      "pending",
    ],
    [{ pending: ["apt"], checking: true, installing: false }, "running"],
    [{ pending: [], checking: true, installing: true }, "installing"],
  ] as const)("%j is %j", (state, blocker) => {
    expect(checkBlocker(state)).toBe(blocker);
  });
});

describe("the settings", () => {
  const stored: UpdatesDraft = toUpdatesDraft(
    { unattendedupgrade: true, notificationschedule: "daily" },
    { proposed: false, partner: false },
  );

  it("keeps a schedule OMV accepts", () => {
    expect(scheduleOf("weekly")).toBe("weekly");
    expect(scheduleOf("daily")).toBe("daily");
    expect(scheduleOf("monthly")).toBe("daily");
  });

  it("lists the changes in the page's order and plans the pending write first", () => {
    const draft = { ...stored, partner: true, unattendedupgrade: false };
    const changed = updatesChanges(stored, draft);
    expect(changed).toEqual(["unattendedupgrade", "partner"]);
    expect(updatesSaveSteps(changed)).toEqual(["updates", "software"]);
    expect(updatesSaveSteps(["proposed"])).toEqual(["software"]);
    expect(updatesSaveSteps(["notificationschedule"])).toEqual(["updates"]);
    expect(updatesChanges(stored, stored)).toEqual([]);
  });

  it("replaces only the changed fields of the settings read just before", () => {
    const draft = { ...stored, notificationschedule: "weekly" as const };
    expect(
      updatesRequest(
        { unattendedupgrade: false, notificationschedule: "daily" },
        stored,
        draft,
      ),
    ).toEqual({ unattendedupgrade: false, notificationschedule: "weekly" });
    expect(
      softwareRequest({ proposed: true, partner: false }, stored, {
        ...stored,
        partner: true,
      }),
    ).toEqual({ proposed: true, partner: true });
  });
});
