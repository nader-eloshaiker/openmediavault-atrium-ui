// SPDX-License-Identifier: GPL-3.0-or-later
// A shared folder's file permissions (ShareMgmt.getFileACL and setFileACL, slice 23): what the read
// holds, the reader's draft, what changed, the request a save sends and what it takes away. Pure.
//
// What OMV does with a request (sharemgmt.inc, OMV 8.6.1): an owner or group sent is set with chown
// (on everything inside with `recursive`); each named entry sent is written as an access entry and a
// default entry (inherited by new files) with `setfacl -M`, which only adds or changes entries; with
// `replace` every named entry is removed first (`--remove-all`), so only the entries sent are left.
// So an entry the reader clears is gone only with `replace`: without it the save is held back and the
// page says so (`needsReplace`). Owner and group are sent only when changed, because with `recursive`
// they are set on every file inside. The owner's, group's and everyone else's permissions are sent
// when changed, and always with `recursive`, which is what "Apply to everything inside" asks for.
import type {
  FileAcl,
  FileAclAccount,
  FileAclNamedEntry,
  FileAclPerms,
  ShareMgmtSetFileAclRequest,
} from "@atrium-ui/react-api-omv/generated";

export type AclKind = "user" | "group";

/** A named entry's choice: no entry of its own ("unset"), or its permission digit as text. */
export type EntryValue =
  "unset" | "0" | "1" | "2" | "3" | "4" | "5" | "6" | "7";

/** The choices offered on every row: Read and write, Read-only, No access, Not set. */
export const NORMAL_ENTRY_VALUES: readonly EntryValue[] = [
  "7",
  "5",
  "0",
  "unset",
];
/** Every value a row can hold, in the order they are drawn; the odd digits only where stored. */
export const ENTRY_VALUES: readonly EntryValue[] = [
  "7",
  "5",
  "0",
  "unset",
  "1",
  "2",
  "3",
  "4",
  "6",
];
/** The values that let the account in. */
export const ENTRY_GIVES_ACCESS: readonly EntryValue[] = [
  "1",
  "2",
  "3",
  "4",
  "5",
  "6",
  "7",
];

/** OMV's `username` format (the contract's Username): a name outside it cannot be sent back. */
const ACCOUNT_NAME = /^[a-zA-Z0-9_.][a-zA-Z0-9_.-]*\$?$/u;
export const isSendableName = (name: string): boolean =>
  name.length > 0 && ACCOUNT_NAME.test(name);

export interface AclEntry {
  /** "user:alex", "group:family". */
  id: string;
  kind: AclKind;
  name: string;
  /** Its own permissions on the folder now; null when it has none. */
  stored: number | null;
  /** A system account rather than one made in OMV. */
  system: boolean;
  /** OMV knows the account (an entry left by a deleted account has no number). */
  known: boolean;
  /** Its name can be sent back (OMV's name format). */
  sendable: boolean;
}

export interface AclBase {
  owner: string | null;
  group: string | null;
  perms: { user: number | null; group: number | null; other: number | null };
  /** Groups first, then users; each: with an entry first, then by name. */
  entries: readonly AclEntry[];
}

export interface AclDraft {
  owner: string;
  group: string;
  user: number | null;
  groupPerms: number | null;
  other: number | null;
  /** By entry id. */
  entries: Readonly<Record<string, EntryValue>>;
  /** Apply to everything inside. */
  recursive: boolean;
  /** Replace existing entries. */
  replace: boolean;
}

const byName = (a: AclEntry, b: AclEntry) =>
  a.name.localeCompare(b.name, undefined, { numeric: true });

const entryOf =
  (kind: AclKind) =>
  (account: FileAclAccount): AclEntry => {
    const known = (kind === "user" ? account.uid : account.gid) !== undefined;
    return {
      id: `${kind}:${account.name}`,
      kind,
      name: account.name,
      stored: account.perms,
      system: account.system === true,
      known,
      sendable: isSendableName(account.name),
    };
  };

/** The read, as the page works with it. */
export function aclBase(read: FileAcl): AclBase {
  const order = (list: AclEntry[]) =>
    list.sort(
      (a, b) =>
        Number(a.stored === null) - Number(b.stored === null) || byName(a, b),
    );
  return {
    owner: read.owner,
    group: read.group,
    perms: {
      user: read.acl.user,
      group: read.acl.group,
      other: read.acl.other,
    },
    entries: [
      ...order(read.acl.groups.map(entryOf("group"))),
      ...order(read.acl.users.map(entryOf("user"))),
    ],
  };
}

export const entryValueOf = (stored: number | null): EntryValue =>
  stored === null ? "unset" : (String(stored) as EntryValue);

const digitOf = (value: EntryValue): FileAclPerms | null =>
  value === "unset" ? null : (Number(value) as FileAclPerms);

/** The draft at rest: what the folder has now, and both choices off. */
export function aclDraft(base: AclBase): AclDraft {
  const entries: Record<string, EntryValue> = {};
  for (const entry of base.entries) {
    entries[entry.id] = entryValueOf(entry.stored);
  }
  return {
    owner: base.owner ?? "",
    group: base.group ?? "",
    user: base.perms.user,
    groupPerms: base.perms.group,
    other: base.perms.other,
    entries,
    recursive: false,
    replace: false,
  };
}

/** The entries shown first: the ones made in OMV, and every one with an entry of its own. */
export const isMainEntry = (entry: AclEntry): boolean =>
  !entry.system || !entry.known || entry.stored !== null;

export type PermWho = "user" | "group" | "other";

export type AclChange =
  | { kind: "owner"; to: string }
  | { kind: "group"; to: string }
  | { kind: "perms"; who: PermWho; to: number }
  | { kind: "entry"; entry: AclEntry; to: EntryValue }
  | { kind: "recursive" }
  | { kind: "replace" };

const draftPerms = (draft: AclDraft): Record<PermWho, number | null> => ({
  user: draft.user,
  group: draft.groupPerms,
  other: draft.other,
});

const entryValue = (draft: AclDraft, entry: AclEntry): EntryValue =>
  draft.entries[entry.id] ?? entryValueOf(entry.stored);

/** What the draft changes, in the page's order. */
export function aclChanges(base: AclBase, draft: AclDraft): AclChange[] {
  const changes: AclChange[] = [];
  if (draft.owner !== (base.owner ?? "")) {
    changes.push({ kind: "owner", to: draft.owner });
  }
  if (draft.group !== (base.group ?? "")) {
    changes.push({ kind: "group", to: draft.group });
  }
  const now = draftPerms(draft);
  for (const who of ["user", "group", "other"] as const) {
    const to = now[who];
    if (to !== null && to !== base.perms[who]) {
      changes.push({ kind: "perms", who, to });
    }
  }
  for (const entry of base.entries) {
    const to = entryValue(draft, entry);
    if (to !== entryValueOf(entry.stored)) {
      changes.push({ kind: "entry", entry, to });
    }
  }
  if (draft.recursive) {
    changes.push({ kind: "recursive" });
  }
  if (draft.replace) {
    changes.push({ kind: "replace" });
  }
  return changes;
}

/** The entries the reader cleared: they have an entry now and "Not set" in the draft. */
export const clearedEntries = (base: AclBase, draft: AclDraft): AclEntry[] =>
  base.entries.filter(
    (e) => e.stored !== null && entryValue(draft, e) === "unset",
  );

/**
 * A cleared entry stays on the disk without "Replace existing entries" (setfacl -M only adds and
 * changes): the save waits until it is turned on or the entry is set again.
 */
export const needsReplace = (base: AclBase, draft: AclDraft): AclEntry[] =>
  draft.replace ? [] : clearedEntries(base, draft);

/**
 * What a save with "Replace existing entries" removes: every entry the folder has that is not sent,
 * the cleared ones and those whose name cannot be sent back. Nothing without it.
 */
export const removedEntries = (base: AclBase, draft: AclDraft): AclEntry[] =>
  draft.replace
    ? base.entries.filter(
        (e) =>
          e.stored !== null &&
          (!e.sendable || entryValue(draft, e) === "unset"),
      )
    : [];

/** The named entries a save sends, by kind. */
function sentEntries(
  base: AclBase,
  draft: AclDraft,
  kind: AclKind,
): FileAclNamedEntry[] {
  // With either choice the whole list is sent: Replace keeps only what is sent, and "Apply to
  // everything inside" sets every entry on every file. Otherwise only what changed.
  const all = draft.replace || draft.recursive;
  const out: FileAclNamedEntry[] = [];
  for (const entry of base.entries) {
    if (entry.kind !== kind || !entry.sendable) {
      continue;
    }
    const value = entryValue(draft, entry);
    const digit = digitOf(value);
    if (digit === null) {
      continue;
    }
    if (all || value !== entryValueOf(entry.stored)) {
      out.push({ name: entry.name, perms: digit });
    }
  }
  return out;
}

/** The request a save sends. */
export function aclRequest(
  uuid: string,
  base: AclBase,
  draft: AclDraft,
): ShareMgmtSetFileAclRequest {
  const request: ShareMgmtSetFileAclRequest = {
    uuid,
    file: "/",
    recursive: draft.recursive,
    replace: draft.replace,
    users: sentEntries(base, draft, "user"),
    groups: sentEntries(base, draft, "group"),
  };
  if (draft.owner !== "" && draft.owner !== (base.owner ?? "")) {
    request.owner = draft.owner;
  }
  if (draft.group !== "" && draft.group !== (base.group ?? "")) {
    request.group = draft.group;
  }
  const now = draftPerms(draft);
  const field = {
    user: "userperms",
    group: "groupperms",
    other: "otherperms",
  } as const;
  for (const who of ["user", "group", "other"] as const) {
    const to = now[who];
    if (to !== null && (draft.recursive || to !== base.perms[who])) {
      request[field[who]] = to as FileAclPerms;
    }
  }
  return request;
}

/** What the confirmation says a save does and takes away. */
export interface AclLoss {
  /** Removed for good by Replace. */
  removed: AclEntry[];
  /** Everything inside is overwritten. */
  recursive: boolean;
  /** The new owner or group, set on everything inside too when `recursive`. */
  owner: string | null;
  group: string | null;
  /** Entries given to new files inside (every named entry sent). */
  inherited: number;
  /** Entries that lose some of their permissions, with what they lose as a digit. */
  narrowed: { entry: AclEntry; lost: number }[];
  /** The owner, the group or everyone else losing some of their permissions. */
  narrowedPerms: { who: PermWho; lost: number }[];
}

const bits = (n: number | null) => (n === null ? 0 : n);

export function aclLoss(base: AclBase, draft: AclDraft): AclLoss {
  const request = aclRequest("", base, draft);
  const removed = removedEntries(base, draft);
  const narrowed: AclLoss["narrowed"] = [];
  for (const entry of base.entries) {
    const to = digitOf(entryValue(draft, entry));
    if (entry.stored === null || removed.includes(entry) || to === null) {
      continue;
    }
    const lost = lostBits(entry.stored, to);
    if (lost !== 0) {
      narrowed.push({ entry, lost });
    }
  }
  const now = draftPerms(draft);
  const narrowedPerms: AclLoss["narrowedPerms"] = [];
  for (const who of ["user", "group", "other"] as const) {
    const to = now[who];
    const lost = to === null ? 0 : lostBits(base.perms[who], to);
    if (lost !== 0) {
      narrowedPerms.push({ who, lost });
    }
  }
  return {
    removed,
    recursive: draft.recursive,
    owner: request.owner ?? null,
    group: request.group ?? null,
    inherited: request.users.length + request.groups.length,
    narrowed,
    narrowedPerms,
  };
}

/** A permission digit as the three letters `ls` shows: "rwx", "r-x", "---". */
export const letters = (n: number): string =>
  `${n & 4 ? "r" : "-"}${n & 2 ? "w" : "-"}${n & 1 ? "x" : "-"}`;

export type PermBit = 4 | 2 | 1;

/** The permissions `from` has and `to` does not, as a digit. */
export const lostBits = (from: number | null, to: number | null): number =>
  bits(from) & ~bits(to);

/** A digit's permissions by name, in the order read, write, execute. */
export const bitNames = (n: number): ("read" | "write" | "execute")[] => [
  ...(n & 4 ? (["read"] as const) : []),
  ...(n & 2 ? (["write"] as const) : []),
  ...(n & 1 ? (["execute"] as const) : []),
];

/** A digit with one bit set or cleared. */
export const withBit = (n: number | null, bit: PermBit, on: boolean): number =>
  on ? bits(n) | bit : bits(n) & ~bit;

/** The account names offered as owner (users) or group (groups), with the current one kept. */
export function accountChoices(
  base: AclBase,
  kind: AclKind,
  current: string | null,
): string[] {
  const names = base.entries
    .filter((e) => e.kind === kind && e.known && e.sendable)
    .map((e) => e.name)
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  if (current !== null && current !== "" && !names.includes(current)) {
    names.unshift(current);
  }
  return names;
}
