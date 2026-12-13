// SPDX-License-Identifier: GPL-3.0-or-later
// One firewall list's draft (redesign-network 7): every change on the Firewall page goes into it and
// is saved at once, counted by the page's one save bar. A new or changed rule, a move, Block
// everything else and Allow this page first change the draft; Delete leaves the rule in place,
// struck through, until it is saved or undone. The check (firewallCheck.ts) runs on the draft's live
// rules. Saving plans the fewest calls that make the stored list the draft's: deletions alone are
// deleteRule calls, new rules at the end alone are setRule calls with `rulenum` -1, anything else is
// one setRules (or setRules6) with the whole list. Pure.
import {
  NEW_OBJECT_UUID,
  type FirewallRule,
  type SetRuleRequest,
} from "./dto.ts";
import { numbered, ruleChanges, type RuleChange } from "./firewallEdits.ts";
import {
  setRulesRequest,
  sortRules,
  type RulesWrite,
} from "./firewallModel.ts";
import type { Family } from "./ip.ts";

export interface DraftRow {
  rule: FirewallRule;
  /** Deleted in the draft: shown struck through until saved or undone. */
  deleted: boolean;
  /** A new rule's setRule request, kept so it can be added at the end on its own. */
  request?: SetRuleRequest;
}

export interface FirewallDraft {
  /** The stored list the draft started from, in order. */
  base: readonly FirewallRule[];
  /** The rows in the order shown, deleted ones in their place. */
  rows: readonly DraftRow[];
  /** The next number for a new rule's identifier in the draft. */
  next: number;
}

const DRAFT_ID = "draft-";

/** A rule that exists only in the draft. */
export const isNewInDraft = (rule: FirewallRule): boolean =>
  rule.uuid.startsWith(DRAFT_ID);

export function startDraft(stored: readonly FirewallRule[]): FirewallDraft {
  const base = sortRules(stored);
  return {
    base,
    rows: base.map((rule) => ({ rule, deleted: false })),
    next: 1,
  };
}

/** The rules the draft would store, in order, numbered 0 to n-1. */
export const liveRules = (draft: FirewallDraft): FirewallRule[] =>
  numbered(draft.rows.filter((row) => !row.deleted).map((row) => row.rule));

/**
 * The draft with its live rules replaced by `after` (a plan made on the live rules), deleted rows kept
 * after the live rule they followed. Each rule in `after` with OMV's new-object identifier is new: it
 * takes a draft identifier and, in order, one of `requests`.
 */
export function withLive(
  draft: FirewallDraft,
  after: readonly FirewallRule[],
  requests: readonly SetRuleRequest[] = [],
): FirewallDraft {
  const anchored = new Map<string | null, DraftRow[]>();
  let anchor: string | null = null;
  for (const row of draft.rows) {
    if (row.deleted) {
      anchored.set(anchor, [...(anchored.get(anchor) ?? []), row]);
    } else {
      anchor = row.rule.uuid;
    }
  }
  const kept = new Map(
    draft.rows.filter((r) => !r.deleted).map((r) => [r.rule.uuid, r]),
  );
  let next = draft.next;
  let fresh = 0;
  const rows: DraftRow[] = [...(anchored.get(null) ?? [])];
  anchored.delete(null);
  for (const rule of after) {
    let row: DraftRow;
    if (rule.uuid === NEW_OBJECT_UUID) {
      const uuid = `${DRAFT_ID}${String(next)}`;
      next += 1;
      row = {
        rule: { ...rule, uuid },
        deleted: false,
        request: requests[fresh],
      };
      fresh += 1;
    } else {
      row = { ...kept.get(rule.uuid), rule, deleted: false };
    }
    rows.push(row);
    rows.push(...(anchored.get(rule.uuid) ?? []));
    anchored.delete(rule.uuid);
  }
  for (const rest of anchored.values()) {
    rows.push(...rest);
  }
  return { ...draft, rows, next };
}

/** A new rule changed in the draft keeps its draft identifier and takes its new request. */
export function withRequest(
  draft: FirewallDraft,
  uuid: string,
  request: SetRuleRequest,
): FirewallDraft {
  return {
    ...draft,
    rows: draft.rows.map((row) =>
      row.rule.uuid === uuid ? { ...row, request } : row,
    ),
  };
}

/** The rows in a new order (the list's move), by identifier. */
export function inOrder(
  draft: FirewallDraft,
  order: readonly string[],
): FirewallDraft {
  const byId = new Map(draft.rows.map((row) => [row.rule.uuid, row]));
  return {
    ...draft,
    rows: order.flatMap((uuid) => {
      const row = byId.get(uuid);
      return row === undefined ? [] : [row];
    }),
  };
}

/** Delete: a new rule goes; a stored one stays in place, struck through. */
export function deleteInDraft(
  draft: FirewallDraft,
  uuid: string,
): FirewallDraft {
  return {
    ...draft,
    rows: draft.rows.flatMap((row) =>
      row.rule.uuid !== uuid
        ? [row]
        : isNewInDraft(row.rule)
          ? []
          : [{ ...row, deleted: true }],
    ),
  };
}

export function undoDelete(draft: FirewallDraft, uuid: string): FirewallDraft {
  return {
    ...draft,
    rows: draft.rows.map((row) =>
      row.rule.uuid === uuid ? { ...row, deleted: false } : row,
    ),
  };
}

/**
 * The fewest rules that moved: the rules on both lists outside the longest run that kept its order
 * (a swap moves one rule, not two).
 */
function movedRules(
  base: readonly FirewallRule[],
  live: readonly FirewallRule[],
): Set<string> {
  const at = new Map(base.map((rule, i) => [rule.uuid, i]));
  const common = live.filter((rule) => at.has(rule.uuid));
  const order = common.map((rule) => at.get(rule.uuid) ?? 0);
  // Longest increasing run of stored positions, with the way back through it.
  const tails: number[] = [];
  const before: number[] = Array.from({ length: order.length }, () => -1);
  for (const [i, value] of order.entries()) {
    let lo = 0;
    let hi = tails.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if ((order[tails[mid] ?? 0] ?? 0) < value) {
        lo = mid + 1;
      } else {
        hi = mid;
      }
    }
    before[i] = lo > 0 ? (tails[lo - 1] ?? -1) : -1;
    tails[lo] = i;
  }
  const kept = new Set<string>();
  for (let i = tails.at(-1) ?? -1; i >= 0; i = before[i] ?? -1) {
    const rule = common[i];
    if (rule !== undefined) {
      kept.add(rule.uuid);
    }
  }
  return new Set(
    common.filter((rule) => !kept.has(rule.uuid)).map((rule) => rule.uuid),
  );
}

/**
 * What the draft changes, rule by rule, for the save bar's count and marks: a rule counts as moved
 * only when it is one of the fewest rules that moved.
 */
export function draftChanges(draft: FirewallDraft): RuleChange[] {
  const live = liveRules(draft);
  const moved = movedRules(draft.base, live);
  return ruleChanges(draft.base, live).filter(
    (change) => change.kind !== "moved" || moved.has(change.rule.uuid),
  );
}

export type DraftMark = "new" | "changed" | "moved";

/** The mark beside each changed rule, by identifier. */
export function draftMarks(draft: FirewallDraft): Map<string, DraftMark> {
  const marks = new Map<string, DraftMark>();
  for (const change of draftChanges(draft)) {
    switch (change.kind) {
      case "added":
        marks.set(change.rule.uuid, "new");
        break;
      case "changed":
        marks.set(change.after.uuid, "changed");
        break;
      case "moved":
        marks.set(change.rule.uuid, "moved");
        break;
      case "removed":
        break;
    }
  }
  return marks;
}

export type DraftCall =
  | { kind: "setRule"; requests: readonly SetRuleRequest[] }
  | { kind: "setRules"; write: Extract<RulesWrite, { ok: true }> }
  | { kind: "deleteRules"; uuids: readonly string[] }
  | { kind: "none" }
  /** A stored rule this page cannot send back as read: the list cannot be written whole. */
  | { kind: "cannotSendBack"; position: number };

/** The calls that store the draft (one write for the whole list, unless fewer calls do it). */
export function draftCall(draft: FirewallDraft, family: Family): DraftCall {
  const live = liveRules(draft);
  const changes = ruleChanges(draft.base, live);
  if (changes.length === 0) {
    return { kind: "none" };
  }
  if (changes.every((c) => c.kind === "removed")) {
    return { kind: "deleteRules", uuids: changes.map((c) => c.rule.uuid) };
  }
  const appended = live.slice(draft.base.length);
  const requests = draft.rows
    .filter((row) => !row.deleted && isNewInDraft(row.rule))
    .map((row) => row.request);
  if (
    changes.every(
      (c) => c.kind === "added" && c.position > draft.base.length,
    ) &&
    appended.length === requests.length &&
    requests.every((r) => r !== undefined)
  ) {
    return { kind: "setRule", requests };
  }
  const write = setRulesRequest(
    live.map((rule) =>
      isNewInDraft(rule) ? { ...rule, uuid: NEW_OBJECT_UUID } : rule,
    ),
    family,
  );
  return write.ok
    ? { kind: "setRules", write }
    : { kind: "cannotSendBack", position: write.position };
}
