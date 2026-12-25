// SPDX-License-Identifier: GPL-3.0-or-later
// The file permissions model (slice 23) on the contract's examples: the read as the page orders it,
// the draft, what changed, the request each choice sends, what a save takes away, and the small digit
// helpers.
import { CONTRACT_EXAMPLES } from "@atrium-ui/react-api-omv/examples";
import type { FileAcl } from "@atrium-ui/react-api-omv/generated";
import { describe, expect, it } from "vitest";
import {
  accountChoices,
  aclBase,
  aclChanges,
  aclDraft,
  aclLoss,
  aclRequest,
  bitNames,
  clearedEntries,
  isMainEntry,
  isSendableName,
  letters,
  lostBits,
  needsReplace,
  removedEntries,
  withBit,
  type AclDraft,
} from "./fileAclModel.ts";

const UUID = "00000000-0000-4000-8000-000000000001";
// The examples are deeply read-only; the page gets the same shape from the query, as FileAcl.
const asRead = (example: unknown): FileAcl => example as FileAcl;
const WITH = aclBase(
  asRead(CONTRACT_EXAMPLES.shareMgmtGetFileACL.withEntries.value),
);
const UNKNOWN = aclBase(
  asRead(CONTRACT_EXAMPLES.shareMgmtGetFileACL.unknownEntry.value),
);
const edit = (patch: Partial<AclDraft>, base = WITH): AclDraft => ({
  ...aclDraft(base),
  ...patch,
});
const entries = (over: Record<string, string>, base = WITH) =>
  ({ ...aclDraft(base).entries, ...over }) as AclDraft["entries"];

describe("the read", () => {
  it("lists groups, then users, each with an entry first and then by name", () => {
    expect(WITH.entries.map((e) => e.id)).toEqual([
      "group:family",
      "group:root",
      "group:sambashare",
      "group:users",
      "group:www-data",
      "user:alex",
      "user:admin",
      "user:backup",
      "user:example-admin",
      "user:root",
      "user:sam",
      "user:www-data",
    ]);
  });

  it("marks system accounts, accounts OMV does not know and names that cannot be sent", () => {
    const sam = WITH.entries.find((e) => e.id === "user:sam");
    expect(sam).toMatchObject({ system: false, known: true, sendable: true });
    const root = WITH.entries.find((e) => e.id === "user:root");
    expect(root).toMatchObject({ system: true, known: true });
    const left = UNKNOWN.entries.find((e) => e.id === "user:1004");
    expect(left).toMatchObject({ known: false, stored: 7, sendable: true });
    expect(isSendableName("<img src=x>")).toBe(false);
    expect(isSendableName("alex")).toBe(true);
    expect(isSendableName("")).toBe(false);
  });

  it("shows the accounts made in OMV and every entry first, system accounts after", () => {
    expect(WITH.entries.filter(isMainEntry).map((e) => e.name)).toEqual([
      "family",
      "alex",
      "example-admin",
      "sam",
    ]);
    expect(UNKNOWN.entries.filter(isMainEntry).map((e) => e.name)).toEqual([
      "family",
      "1004",
      "alex",
      "example-admin",
    ]);
  });

  it("offers the known accounts as owner and group, keeping the current one", () => {
    expect(accountChoices(WITH, "user", "root")).toEqual([
      "admin",
      "alex",
      "backup",
      "example-admin",
      "root",
      "sam",
      "www-data",
    ]);
    expect(accountChoices(UNKNOWN, "user", "4242")[0]).toBe("4242");
  });
});

describe("the draft and what changed", () => {
  it("starts as the read, with both choices off, and holds no change", () => {
    const draft = aclDraft(WITH);
    expect(draft).toMatchObject({
      owner: "root",
      group: "users",
      user: 7,
      groupPerms: 7,
      other: 5,
      recursive: false,
      replace: false,
    });
    expect(draft.entries["user:alex"]).toBe("7");
    expect(draft.entries["user:sam"]).toBe("unset");
    expect(aclChanges(WITH, draft)).toEqual([]);
  });

  it("lists each change in the page's order", () => {
    const draft = edit({
      owner: "alex",
      other: 0,
      entries: entries({ "user:sam": "5" }),
      recursive: true,
    });
    expect(aclChanges(WITH, draft).map((c) => c.kind)).toEqual([
      "owner",
      "perms",
      "entry",
      "recursive",
    ]);
  });
});

describe("a cleared entry", () => {
  const cleared = edit({ entries: entries({ "group:family": "unset" }) });

  it("needs Replace existing entries, because setfacl -M only adds and changes", () => {
    expect(clearedEntries(WITH, cleared).map((e) => e.name)).toEqual([
      "family",
    ]);
    expect(needsReplace(WITH, cleared).map((e) => e.name)).toEqual(["family"]);
    expect(removedEntries(WITH, cleared)).toEqual([]);
  });

  it("is removed with Replace, and only the entries kept are sent", () => {
    const draft = { ...cleared, replace: true };
    expect(needsReplace(WITH, draft)).toEqual([]);
    expect(removedEntries(WITH, draft).map((e) => e.name)).toEqual(["family"]);
    expect(aclRequest(UUID, WITH, draft)).toEqual({
      uuid: UUID,
      file: "/",
      recursive: false,
      replace: true,
      users: [{ name: "alex", perms: 7 }],
      groups: [],
    });
  });
});

describe("the request", () => {
  it("sends only what changed without either choice", () => {
    const draft = edit({
      other: 0,
      entries: entries({ "user:sam": "5" }),
    });
    expect(aclRequest(UUID, WITH, draft)).toEqual({
      uuid: UUID,
      file: "/",
      recursive: false,
      replace: false,
      otherperms: 0,
      users: [{ name: "sam", perms: 5 }],
      groups: [],
    });
  });

  it("sends the owner and group only when changed", () => {
    expect(
      aclRequest(UUID, WITH, edit({ owner: "alex", recursive: true })),
    ).toMatchObject({ owner: "alex" });
    expect(
      aclRequest(UUID, WITH, edit({ recursive: true })),
    ).not.toHaveProperty("owner");
    expect(
      aclRequest(UUID, WITH, edit({ recursive: true })),
    ).not.toHaveProperty("group");
  });

  it("sends every permission and every entry with Apply to everything inside", () => {
    expect(aclRequest(UUID, WITH, edit({ recursive: true }))).toEqual({
      uuid: UUID,
      file: "/",
      recursive: true,
      replace: false,
      userperms: 7,
      groupperms: 7,
      otherperms: 5,
      users: [{ name: "alex", perms: 7 }],
      groups: [{ name: "family", perms: 5 }],
    });
  });

  it("keeps an entry OMV does not know, by its name", () => {
    expect(
      aclRequest(UUID, UNKNOWN, edit({ replace: true }, UNKNOWN)).users,
    ).toEqual([
      { name: "1004", perms: 7 },
      { name: "alex", perms: 5 },
    ]);
  });

  it("never sends a name OMV's format refuses; with Replace it is removed and said", () => {
    const read: FileAcl = {
      file: "data",
      owner: "root",
      group: "users",
      acl: {
        user: 7,
        group: 7,
        other: 5,
        users: [{ name: "<b>x</b>", perms: 7 }],
        groups: [],
      },
    };
    const base = aclBase(read);
    const draft = { ...aclDraft(base), replace: true };
    expect(aclRequest(UUID, base, draft).users).toEqual([]);
    expect(removedEntries(base, draft).map((e) => e.name)).toEqual([
      "<b>x</b>",
    ]);
  });
});

describe("what a save takes away", () => {
  it("names removed entries, narrowed entries and permissions, and the inside", () => {
    const draft = edit({
      other: 0,
      entries: entries({ "user:alex": "5", "group:family": "unset" }),
      replace: true,
      recursive: true,
      owner: "alex",
    });
    const loss = aclLoss(WITH, draft);
    expect(loss.removed.map((e) => e.name)).toEqual(["family"]);
    expect(loss.narrowed.map((n) => [n.entry.name, letters(n.lost)])).toEqual([
      ["alex", "-w-"],
    ]);
    expect(loss.narrowedPerms).toEqual([{ who: "other", lost: 5 }]);
    expect(loss).toMatchObject({
      recursive: true,
      owner: "alex",
      group: null,
      inherited: 1,
    });
  });

  it("takes nothing away when access only grows", () => {
    const loss = aclLoss(WITH, edit({ entries: entries({ "user:sam": "7" }) }));
    expect(loss).toMatchObject({
      removed: [],
      narrowed: [],
      narrowedPerms: [],
      recursive: false,
      inherited: 1,
    });
  });
});

describe("digits", () => {
  it.each([
    [7, "rwx"],
    [5, "r-x"],
    [6, "rw-"],
    [0, "---"],
  ])("%i reads as %s", (n, text) => {
    expect(letters(n)).toBe(text);
  });

  it("sets and clears one permission", () => {
    expect(withBit(5, 2, true)).toBe(7);
    expect(withBit(7, 4, false)).toBe(3);
    expect(withBit(null, 1, true)).toBe(1);
  });

  it("says what is lost by name", () => {
    expect(lostBits(7, 5)).toBe(2);
    expect(bitNames(lostBits(7, 0))).toEqual(["read", "write", "execute"]);
    expect(bitNames(0)).toEqual([]);
  });
});
