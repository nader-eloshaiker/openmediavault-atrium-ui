// SPDX-License-Identifier: GPL-3.0-or-later
// The NFS page's own rules (docs/design/redesign-services.md 2 and 4; services design 0.4, 0.5, 0.10,
// 0.11). Pure, so every case is tested.
//
// - The page holds one draft against what was read: the switch, the NFS versions offered (slice 20),
//   the stored entries to remove, the stored entries whose access changes, and the entries added from
//   "Share a folder…". Each counts as one change in the save bar while it differs from what was read.
// - Saving writes in a fixed order (2.4): turning NFS off first (NFS.setSettings with `enable` and the
//   versions chosen, or as read just before), a change of the versions alone next, then the removals, the access changes and the new entries, and
//   turning NFS on last, as a folder's page does. Each write is read-change-write (0.11): a changed
//   entry is read with NFS.getShare just before.
// - The checks of 0.10 run on the page's reads before the save starts, and again on fresh reads just
//   before the first write: an entry removed or changed in another place since the page read it stops
//   the save, and a new entry is checked against the folders, the entries and the settings read then.
// - A written step leaves the draft, so after a failure "Try again" starts at the write that failed.
import type {
  NfsSettings,
  NfsShare,
  NfsShareRow,
  SharedFolder,
} from "@atrium-ui/react-api-omv/generated";
import { reachClient, type NfsReachAnswer } from "../sharedFolders/nfsReach.ts";
import { sameClient, type ClientValue } from "./clientRules.ts";
import {
  entriesByFolder,
  entryAccess,
  entryClient,
  entryRefusal,
  folderRefusal,
  hasVersions,
  type AccessChoice,
  type EntryRefusal,
  type FolderRefusal,
} from "./nfsModel.ts";

/** An entry added from "Share a folder…", not saved yet. */
export interface NfsAddedEntry extends NfsReachAnswer {
  /** Stable while it is drafted: "new-1". Never sent. */
  key: string;
  folderUuid: string;
}

/** What the reader changed on the page, against what was read. */
export interface NfsPageDraft {
  /** The switch; null while it is as stored. */
  enable: boolean | null;
  /** The NFS versions offered, in OMV's spelling ("3", "4.2"); null while as stored. */
  versions: readonly string[] | null;
  /** Stored entries to remove, by `uuid`. */
  removed: readonly string[];
  /** Stored entries whose access changes, by `uuid`. */
  access: Readonly<Record<string, AccessChoice>>;
  added: readonly NfsAddedEntry[];
}

export const EMPTY_NFS_DRAFT: NfsPageDraft = {
  enable: null,
  versions: null,
  removed: [],
  access: {},
  added: [],
};

export interface NfsPageChanges {
  /** The new value of the switch, when it changed. */
  enable?: boolean;
  /** The NFS versions to offer, in OMV's order, when they changed. */
  versions?: string[];
  removed: NfsShareRow[];
  access: { entry: NfsShareRow; access: AccessChoice }[];
  added: NfsAddedEntry[];
  /** The switch, the versions, and each entry removed, changed or added. */
  count: number;
}

/**
 * The NFS versions the page offers as switches, in OMV's order (rpc.nfs.setsettings). NFSv2 is
 * offered only when it is stored already: current Linux kernels serve it no longer.
 */
export const NFS_VERSIONS = ["3", "4", "4.1", "4.2"] as const;
const OMV_ORDER = ["2", ...NFS_VERSIONS] as const;

/** The versions in OMV's order, without repeats and without anything OMV does not offer. */
export const inVersionOrder = (versions: readonly string[]): string[] =>
  OMV_ORDER.filter((v) => versions.includes(v));

/** The versions as the page shows them: the draft's, else as stored. */
export const shownVersions = (
  settings: Pick<NfsSettings, "versions">,
  draft: Pick<NfsPageDraft, "versions">,
): readonly string[] => draft.versions ?? settings.versions;

/** The switches the page draws: NFS_VERSIONS, with NFSv2 first while it is stored. */
export const versionChoices = (
  settings: Pick<NfsSettings, "versions">,
): readonly string[] =>
  settings.versions.includes("2") ? ["2", ...NFS_VERSIONS] : NFS_VERSIONS;

/** The draft's versions with one turned on or off; back to null when that is what is stored. */
export function withVersion(
  settings: Pick<NfsSettings, "versions">,
  draft: NfsPageDraft,
  version: string,
  on: boolean,
): NfsPageDraft {
  const now = shownVersions(settings, draft);
  const next = inVersionOrder(
    on ? [...now, version] : now.filter((v) => v !== version),
  );
  return {
    ...draft,
    versions: sameVersions(next, settings.versions) ? null : next,
  };
}

const sameVersions = (a: readonly string[], b: readonly string[]): boolean =>
  a.length === b.length && a.every((v) => b.includes(v));

/**
 * The stored entries the draft removes or changes that a fresh read no longer has: deleted in another
 * place. They are no change any longer, so the page takes them out of the draft and says why.
 */
export function nfsDraftGone(
  draft: NfsPageDraft,
  shares: readonly NfsShareRow[],
): string[] {
  const stored = new Set(shares.map((s) => s.uuid));
  return [...new Set([...draft.removed, ...Object.keys(draft.access)])].filter(
    (uuid) => !stored.has(uuid),
  );
}

/** The draft without the given stored entries. */
export function withoutNfsEntries(
  draft: NfsPageDraft,
  uuids: readonly string[],
): NfsPageDraft {
  const drop = new Set(uuids);
  return {
    ...draft,
    removed: draft.removed.filter((u) => !drop.has(u)),
    access: Object.fromEntries(
      Object.entries(draft.access).filter(([u]) => !drop.has(u)),
    ),
  };
}

/** The draft measured against the stored settings and entries; a part that matches them is no change. */
export function nfsPageChanges(
  settings: Pick<NfsSettings, "enable" | "versions">,
  shares: readonly NfsShareRow[],
  draft: NfsPageDraft,
): NfsPageChanges {
  const enable =
    draft.enable !== null && draft.enable !== settings.enable
      ? draft.enable
      : undefined;
  const versions =
    draft.versions !== null && !sameVersions(draft.versions, settings.versions)
      ? inVersionOrder(draft.versions)
      : undefined;
  const removed = shares.filter((s) => draft.removed.includes(s.uuid));
  const access = shares.flatMap((entry) => {
    const chosen = draft.access[entry.uuid];
    if (chosen === undefined || draft.removed.includes(entry.uuid)) {
      return [];
    }
    return entryAccess(entry).kind === chosen
      ? []
      : [{ entry, access: chosen }];
  });
  const added = [...draft.added];
  return {
    ...(enable === undefined ? {} : { enable }),
    ...(versions === undefined ? {} : { versions }),
    removed,
    access,
    added,
    count:
      (enable === undefined ? 0 : 1) +
      (versions === undefined ? 0 : 1) +
      removed.length +
      access.length +
      added.length,
  };
}

/** Whether the draft holds nothing: the page then reads again on focus. */
export const nfsDraftEmpty = (draft: NfsPageDraft): boolean =>
  draft.enable === null &&
  draft.removed.length === 0 &&
  Object.keys(draft.access).length === 0 &&
  draft.added.length === 0;

/** The next free key for a new entry: "new-1", "new-2"… */
export function nextAddedKey(added: readonly NfsAddedEntry[]): string {
  let n = 1;
  while (added.some((e) => e.key === `new-${String(n)}`)) {
    n += 1;
  }
  return `new-${String(n)}`;
}

// ---- The folders, grouped (4) ---------------------------------------------------------------------

/** One shared folder of the list, with its stored entries and the ones added on this page. */
export interface NfsFolderGroup {
  folderUuid: string;
  /** The folder in ShareMgmt.getList; undefined when it is gone or not read. */
  folder: SharedFolder | undefined;
  /** Its name: from the folder, else the entry's computed name. */
  name: string;
  /** The folder is gone from the list (read, and not found). */
  gone: boolean;
  entries: NfsShareRow[];
  added: NfsAddedEntry[];
}

/** The entries grouped by folder, a deleted folder first, then by name. */
export function nfsGroups(
  shares: readonly NfsShareRow[],
  folders: readonly SharedFolder[] | undefined,
  added: readonly NfsAddedEntry[],
): NfsFolderGroup[] {
  const groups = new Map<string, NfsFolderGroup>();
  const group = (folderUuid: string, fallback: string): NfsFolderGroup => {
    const found = groups.get(folderUuid);
    if (found !== undefined) {
      return found;
    }
    const folder = folders?.find((f) => f.uuid === folderUuid);
    const made: NfsFolderGroup = {
      folderUuid,
      folder,
      name: folder?.name ?? fallback,
      gone: folders !== undefined && folder === undefined,
      entries: [],
      added: [],
    };
    groups.set(folderUuid, made);
    return made;
  };
  for (const { folderUuid, entries } of entriesByFolder(shares)) {
    group(folderUuid, entries[0]?.sharedfoldername ?? "").entries.push(
      ...entries,
    );
  }
  for (const entry of added) {
    group(entry.folderUuid, "").added.push(entry);
  }
  const rank = (g: NfsFolderGroup) => (g.gone ? 0 : 1);
  return [...groups.values()].sort(
    (a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name),
  );
}

/** The folders shared as stored: each folder with an entry once, by name. */
export function sharedNames(
  shares: readonly NfsShareRow[],
  folders: readonly SharedFolder[] | undefined,
): string[] {
  return nfsGroups(shares, folders, [])
    .filter((g) => !g.gone)
    .map((g) => g.name);
}

/** The folders that any computer can open as stored (0.5): their names, by name. */
export function anyComputerNames(
  shares: readonly NfsShareRow[],
  folders: readonly SharedFolder[] | undefined,
): string[] {
  return nfsGroups(shares, folders, [])
    .filter(
      (g) =>
        !g.gone &&
        g.entries.some((e) => {
          const kind = entryClient(e).kind;
          return kind === "any" || kind === "anyWithPassword";
        }),
    )
    .map((g) => g.name);
}

/** Whether removing these entries leaves a folder with no entry at all (the bar says so, 4). */
export function lastOfFolder(
  entry: Pick<NfsShareRow, "sharedfolderref">,
  shares: readonly NfsShareRow[],
  draft: Pick<NfsPageDraft, "removed" | "added">,
): boolean {
  const kept = shares.some(
    (s) =>
      s.sharedfolderref === entry.sharedfolderref &&
      !draft.removed.includes(s.uuid),
  );
  const adding = draft.added.some(
    (a) => a.folderUuid === entry.sharedfolderref,
  );
  return !kept && !adding;
}

// ---- "Share a folder…" (4) ------------------------------------------------------------------------

/** The words for why a folder cannot be shared over NFS. */
export const REFUSAL_KEY = {
  nameSpace: "nfs.share.folderNameSpace",
  pathSpace: "nfs.share.folderSpace",
  notOk: "nfs.share.folderNotOk",
} as const satisfies Record<FolderRefusal, string>;

/** A shared folder as the dialog offers it: refused ones stay listed, unavailable, with the reason. */
export interface NfsFolderChoice {
  folder: SharedFolder;
  refusal: FolderRefusal | null;
}

/** Every shared folder by name, each with what 0.10 refuses about it. */
export function nfsFolderChoices(
  folders: readonly SharedFolder[],
): NfsFolderChoice[] {
  return [...folders]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((folder) => ({
      folder,
      refusal: folderRefusal(folder, folder.status === "OK"),
    }));
}

/** The folder the dialog starts on: the first that can be shared and has no entry yet, else the first that can. */
export function firstFolderChoice(
  choices: readonly NfsFolderChoice[],
  shares: readonly Pick<NfsShareRow, "sharedfolderref">[],
  added: readonly NfsAddedEntry[],
): string | null {
  const open = choices.filter((c) => c.refusal === null);
  const used = new Set([
    ...shares.map((s) => s.sharedfolderref),
    ...added.map((a) => a.folderUuid),
  ]);
  return (
    open.find((c) => !used.has(c.folder.uuid))?.folder.uuid ??
    open[0]?.folder.uuid ??
    null
  );
}

/** Why the dialog's Add is refused, from the page's reads. */
export type AddRefusal =
  | { kind: "address" }
  | { kind: "home" }
  | { kind: "duplicate"; client: string }
  | { kind: "folder"; refusal: FolderRefusal };

/**
 * The dialog's checks (0.10): the folder can be shared, who may connect is valid, and that computer
 * or network is not already let in to the folder by a kept or added entry. The client on success.
 */
export function addRefusal(input: {
  folder: SharedFolder;
  answer: Pick<NfsReachAnswer, "reach" | "text">;
  homeNetwork: string | null;
  shares: readonly NfsShareRow[];
  draft: Pick<NfsPageDraft, "removed" | "added">;
}): { refusal: AddRefusal } | { client: string } {
  const refused = folderRefusal(input.folder, input.folder.status === "OK");
  if (refused !== null) {
    return { refusal: { kind: "folder", refusal: refused } };
  }
  const client = reachClient(input.answer, input.homeNetwork);
  if (client === null) {
    return {
      refusal: { kind: input.answer.reach === "home" ? "home" : "address" },
    };
  }
  const others = [
    ...input.shares
      .filter(
        (s) =>
          s.sharedfolderref === input.folder.uuid &&
          !input.draft.removed.includes(s.uuid),
      )
      .map((s) => s.client),
    ...input.draft.added
      .filter((a) => a.folderUuid === input.folder.uuid)
      .flatMap((a) => {
        const c = reachClient(a, input.homeNetwork);
        return c === null ? [] : [c];
      }),
  ];
  const same = others.find((other) => sameClient(other, client));
  if (same !== undefined) {
    return { refusal: { kind: "duplicate", client: same } };
  }
  return { client };
}

// ---- The writes, in order (2.4) -------------------------------------------------------------------

export type NfsPageStep =
  /**
   * NFS.setSettings: `enable` (as read just before when it does not change) and the versions chosen
   * (as read just before when they do not change).
   */
  | { kind: "settings"; enable?: boolean; versions?: string[] }
  /** NFS.deleteShare. */
  | { kind: "remove"; uuid: string; client: string; folderUuid: string }
  /** NFS.setShare on the entry read with NFS.getShare, only its access changed. */
  | {
      kind: "access";
      uuid: string;
      client: string;
      folderUuid: string;
      access: AccessChoice;
    }
  /** NFS.setShare, new. */
  | {
      kind: "add";
      key: string;
      client: string;
      folderUuid: string;
      access: AccessChoice;
    };

/**
 * The writes of a save in 2.4's order: turning off, the removals, the access changes, the new entries,
 * then turning on. A new entry whose client is not valid is left out (the checks refuse the save first).
 */
export function nfsPageSteps(
  changes: NfsPageChanges,
  homeNetwork: string | null,
): NfsPageStep[] {
  const steps: NfsPageStep[] = [];
  // Turning off goes first, so nothing is reachable while entries change; turning on goes last, as on
  // a folder's page, so NFS starts with its entries in place and a failed entry leaves it off.
  // The versions go with the switch's step; changed alone, they go first, so the entries are
  // checked on the settings they will meet.
  const versions =
    changes.versions === undefined ? {} : { versions: changes.versions };
  if (changes.enable === false) {
    steps.push({ kind: "settings", enable: false, ...versions });
  } else if (changes.enable === undefined && changes.versions !== undefined) {
    steps.push({ kind: "settings", ...versions });
  }
  for (const entry of changes.removed) {
    steps.push({
      kind: "remove",
      uuid: entry.uuid,
      client: entry.client,
      folderUuid: entry.sharedfolderref,
    });
  }
  for (const { entry, access } of changes.access) {
    steps.push({
      kind: "access",
      uuid: entry.uuid,
      client: entry.client,
      folderUuid: entry.sharedfolderref,
      access,
    });
  }
  for (const entry of changes.added) {
    const client = reachClient(entry, homeNetwork);
    if (client !== null) {
      steps.push({
        kind: "add",
        key: entry.key,
        client,
        folderUuid: entry.folderUuid,
        access: entry.access,
      });
    }
  }
  if (changes.enable === true) {
    steps.push({ kind: "settings", enable: true, ...versions });
  }
  return steps;
}

/** The draft with a written step's part taken out: what is still to save. */
export function afterNfsStep(
  draft: NfsPageDraft,
  step: NfsPageStep,
): NfsPageDraft {
  switch (step.kind) {
    case "settings":
      return { ...draft, enable: null, versions: null };
    case "remove": {
      const { [step.uuid]: _gone, ...access } = draft.access;
      return {
        ...draft,
        removed: draft.removed.filter((u) => u !== step.uuid),
        access,
      };
    }
    case "access": {
      const { [step.uuid]: _done, ...access } = draft.access;
      return { ...draft, access };
    }
    case "add":
      return {
        ...draft,
        added: draft.added.filter((e) => e.key !== step.key),
      };
  }
}

// ---- Checked before the save, and again on fresh reads (0.10) -------------------------------------

export type NfsPageProblem =
  /** Turning NFS on, or adding while it is off, with no NFS version chosen; or none left chosen. */
  | { kind: "noVersions" }
  /** A new entry refused: its folder, who may connect, or a duplicate. */
  | { kind: "added"; key: string; folderUuid: string; refusal: AddRefusal }
  /** A new entry's folder is gone from the list. */
  | { kind: "gone"; key: string; folderUuid: string }
  /** An entry to remove or change is not stored as the page read it any longer. */
  | { kind: "changed" };

/**
 * What stops the save before anything is written, from the page's own reads. `settings` are the stored
 * settings; turning NFS on (by the switch) needs a version chosen, stored or in the draft, and the
 * versions are never all turned off.
 */
export function nfsPageProblems(input: {
  changes: NfsPageChanges;
  draft: NfsPageDraft;
  settings: Pick<NfsSettings, "versions">;
  shares: readonly NfsShareRow[];
  folders: readonly SharedFolder[] | undefined;
  homeNetwork: string | null;
}): NfsPageProblem[] {
  const problems: NfsPageProblem[] = [];
  const versions = input.changes.versions ?? input.settings.versions;
  if (
    (input.changes.enable === true && versions.length === 0) ||
    input.changes.versions?.length === 0
  ) {
    problems.push({ kind: "noVersions" });
  }
  const earlier: NfsAddedEntry[] = [];
  for (const entry of input.changes.added) {
    const folder = input.folders?.find((f) => f.uuid === entry.folderUuid);
    if (folder === undefined) {
      if (input.folders !== undefined) {
        problems.push({
          kind: "gone",
          key: entry.key,
          folderUuid: entry.folderUuid,
        });
      }
      earlier.push(entry);
      continue;
    }
    const checked = addRefusal({
      folder,
      answer: entry,
      homeNetwork: input.homeNetwork,
      shares: input.shares,
      draft: { removed: input.draft.removed, added: earlier },
    });
    if ("refusal" in checked) {
      problems.push({
        kind: "added",
        key: entry.key,
        folderUuid: entry.folderUuid,
        refusal: checked.refusal,
      });
    }
    earlier.push(entry);
  }
  return problems;
}

/** What is read again immediately before the first write. */
export interface NfsPageReads {
  folders: readonly SharedFolder[];
  shares: readonly NfsShare[];
  settings: Pick<NfsSettings, "enable" | "versions">;
}

/** The refusal of 0.10 on fresh reads for the steps about to run, or null. */
export function nfsPageRecheck(
  steps: readonly NfsPageStep[],
  now: NfsPageReads,
): NfsPageProblem | null {
  for (const step of steps) {
    if (
      (step.kind === "remove" || step.kind === "access") &&
      !now.shares.some((s) => s.uuid === step.uuid && s.client === step.client)
    ) {
      return { kind: "changed" };
    }
  }
  const settingsStep = steps.find(
    (s): s is Extract<NfsPageStep, { kind: "settings" }> =>
      s.kind === "settings",
  );
  if (
    settingsStep?.enable === true &&
    settingsStep.versions === undefined &&
    !hasVersions(now.settings)
  ) {
    return { kind: "noVersions" };
  }
  // The entries as they stand when the additions run: the removals done, each addition kept.
  const removing = steps.flatMap((s) => (s.kind === "remove" ? [s.uuid] : []));
  const kept: NfsShare[] = now.shares.filter((s) => !removing.includes(s.uuid));
  for (const step of steps) {
    if (step.kind !== "add") {
      continue;
    }
    const value: ClientValue =
      step.client === "*"
        ? { choice: "any", text: "" }
        : {
            choice: step.client.includes("/") ? "network" : "one",
            text: step.client,
          };
    const checked = entryRefusal({
      folderUuid: step.folderUuid,
      folders: now.folders,
      shares: kept,
      // Turning NFS on is the settings step's own check; an entry added while NFS stays off waits
      // for it to be turned on, and needs no version now.
      settings: { enable: true, versions: now.settings.versions },
      value,
    });
    if ("refusal" in checked) {
      return refusalProblem(step, checked.refusal);
    }
    kept.push({
      uuid: step.key,
      sharedfolderref: step.folderUuid,
      mntentref: "",
      client: checked.client,
      options: step.access,
    } as NfsShare);
  }
  return null;
}

function refusalProblem(
  step: Extract<NfsPageStep, { kind: "add" }>,
  refusal: EntryRefusal,
): NfsPageProblem {
  const at = { key: step.key, folderUuid: step.folderUuid };
  switch (refusal.kind) {
    case "gone":
      return { kind: "gone", ...at };
    case "noVersions":
      return { kind: "noVersions" };
    case "folder":
      return {
        kind: "added",
        ...at,
        refusal: { kind: "folder", refusal: refusal.refusal },
      };
    case "duplicate":
      return {
        kind: "added",
        ...at,
        refusal: { kind: "duplicate", client: refusal.client },
      };
    case "client":
      return { kind: "added", ...at, refusal: { kind: "address" } };
  }
}
