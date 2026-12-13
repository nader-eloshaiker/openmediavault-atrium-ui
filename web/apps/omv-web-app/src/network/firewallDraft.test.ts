// SPDX-License-Identifier: GPL-3.0-or-later
// network/firewallDraft.ts: the Firewall page's draft (redesign-network 7): new, changed, moved and
// deleted rows, their marks, Undo, and the fewest calls that store it.
import { describe, expect, it } from "vitest";
import { NEW_OBJECT_UUID } from "./dto.ts";
import {
  deleteInDraft,
  draftCall,
  draftChanges,
  draftMarks,
  inOrder,
  liveRules,
  startDraft,
  undoDelete,
  withLive,
} from "./firewallDraft.ts";
import { planEdit } from "./firewallEdits.ts";
import {
  NEW_RULE_DRAFT,
  newRuleRequest,
  type RuleDraft,
} from "./firewallModel.ts";
import { rules } from "./fixtures.testing.ts";

const STORED = rules(
  { dport: "22", source: "192.0.2.0/24" },
  { action: "REJECT", dport: "445" },
  { action: "DROP", dport: "137" },
);
const SSH_REFUSE: RuleDraft = {
  ...NEW_RULE_DRAFT,
  action: "reject",
  port: { kind: "text", text: "22" },
};

const add = (where: "end" | "top") => {
  const draft = startDraft(STORED);
  const plan = planEdit(liveRules(draft), 4, {
    kind: "add",
    draft: SSH_REFUSE,
    where: { kind: where },
  });
  return withLive(draft, plan.after, [newRuleRequest(SSH_REFUSE, 4)]);
};

describe("the draft", () => {
  it("starts as the stored list, with nothing to save", () => {
    const draft = startDraft(STORED);
    expect(draftChanges(draft)).toEqual([]);
    expect(draftCall(draft, 4)).toEqual({ kind: "none" });
  });

  it("adds a rule at the end with a draft identifier, saved as one setRule", () => {
    const draft = add("end");
    const fresh = draft.rows[3]?.rule;
    expect(fresh?.uuid).toBe("draft-1");
    expect(draftMarks(draft).get("draft-1")).toBe("new");
    expect(draftCall(draft, 4)).toMatchObject({
      kind: "setRule",
      requests: [{ uuid: NEW_OBJECT_UUID, rulenum: -1, dport: "22" }],
    });
  });

  it("writes the whole list once for a rule at the top, the new rule with OMV's new-object identifier", () => {
    const call = draftCall(add("top"), 4);
    expect(call.kind).toBe("setRules");
    if (call.kind === "setRules") {
      expect(call.write.request.map((r) => [r.rulenum, r.uuid])).toEqual([
        [0, NEW_OBJECT_UUID],
        [1, STORED[0]?.uuid],
        [2, STORED[1]?.uuid],
        [3, STORED[2]?.uuid],
      ]);
    }
  });

  it("keeps a deleted rule in place, numbers the rest without it, and Undo puts it back", () => {
    const uuid = STORED[1]?.uuid ?? "";
    const deleted = deleteInDraft(startDraft(STORED), uuid);
    expect(deleted.rows.map((r) => r.deleted)).toEqual([false, true, false]);
    expect(liveRules(deleted).map((r) => r.dport)).toEqual(["22", "137"]);
    expect(draftCall(deleted, 4)).toEqual({
      kind: "deleteRules",
      uuids: [uuid],
    });
    expect(draftChanges(undoDelete(deleted, uuid))).toEqual([]);
  });

  it("takes a new rule out at once when it is deleted", () => {
    expect(deleteInDraft(add("end"), "draft-1").rows).toHaveLength(3);
  });

  it("keeps a deleted row after the rule it followed when a rule is added before it", () => {
    const uuid = STORED[1]?.uuid ?? "";
    const draft = deleteInDraft(startDraft(STORED), uuid);
    const plan = planEdit(liveRules(draft), 4, {
      kind: "add",
      draft: SSH_REFUSE,
      where: { kind: "top" },
    });
    const after = withLive(draft, plan.after);
    expect(after.rows.map((r) => [r.rule.dport, r.deleted])).toEqual([
      ["22", false],
      ["22", false],
      ["445", true],
      ["137", false],
    ]);
  });

  it("marks a moved rule and writes the whole list", () => {
    const [a, b, c] = STORED.map((r) => r.uuid);
    const moved = inOrder(startDraft(STORED), [b ?? "", a ?? "", c ?? ""]);
    // A swap moves one rule.
    expect([...draftMarks(moved).values()]).toEqual(["moved"]);
    expect(draftCall(moved, 4).kind).toBe("setRules");
  });
});
