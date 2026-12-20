// SPDX-License-Identifier: GPL-3.0-or-later
// One firewall list, IPv4 or IPv6 (phase 5 network design 11.3 to 11.9; redesign-network 7): the
// toolbar ("Add a rule", "Block everything else…" only when the list does not already end so), the
// rules in order with their marks, and the page's one save bar. Every change goes into one draft
// (network/firewallDraft.ts): the rule dialog's button puts its rule into the list; a move moves the
// row; Delete strikes the row through with Undo in its place; Block everything else adds its three
// rules. The check runs on the draft; the save bar takes its class: Not affected saves, May cut opens
// the change flow in a dialog (1.4), Refused keeps Save unavailable with the reason and, when the
// connection is known, "Allow this page first". Saving reads the connection again, then writes the
// whole list once (or only deletions, or only new rules at the end), and is refused when the stored
// rules changed since the draft began (R4).
import { isRpcError } from "@atrium-ui/react-api-omv/transport";
import {
  Button,
  ConfirmDialog,
  Dialog,
  DialogContent,
  EmptyState,
  FirewallRuleList,
  IsolatedIdentifier,
  ServerMessage,
  Skeleton,
  StatusPill,
  TableToolbar,
  useToast,
  type FirewallAction,
  type FirewallRuleRow,
  type NowAfterRow,
} from "@atrium-ui/react-ui-components";
import { useRef, useState, type ReactNode } from "react";
import { Trans, useTranslation } from "react-i18next";
import type { FirewallContext } from "../../hooks/useFirewallContext.ts";
import { useFirewallWords } from "../../hooks/useFirewallWords.ts";
import type { NetworkApi } from "../../hooks/useNetworkApi.ts";
import { opensFlow } from "../../hooks/useNetworkWords.ts";
import { useNetworkWrites } from "../../hooks/useNetworkWrites.ts";
import { confirmationFor, type FlowObject } from "../../network/changeFlow.ts";
import type { FirewallRule } from "../../network/dto.ts";
import { checkList, type ListCheck } from "../../network/firewallCheck.ts";
import {
  deleteInDraft,
  draftCall,
  draftChanges,
  draftMarks,
  inOrder,
  isNewInDraft,
  liveRules,
  undoDelete,
  withLive,
  withRequest,
  type DraftCall,
  type DraftMark,
  type FirewallDraft,
} from "../../network/firewallDraft.ts";
import { planEdit, ruleChanges } from "../../network/firewallEdits.ts";
import {
  allowPageDraft,
  blockEverythingElseRules,
  newRuleRequest,
  offersBlockEverythingElse,
  readRule,
  type RuleAction,
} from "../../network/firewallModel.ts";
import { classifyFirewall, type Impact } from "../../network/impact.ts";
import type { Family } from "../../network/ip.ts";
import { ruleRow } from "../../network/ruleWords.ts";
import { NodeSlot } from "../atoms/NodeSlot.tsx";
import {
  CheckLineWords,
  FirewallCheckLine,
  VerdictSentence,
} from "../molecules/FirewallCheckLine.tsx";
import {
  ActionWords,
  NoteWords,
  PeerWords,
  RuleSentence,
  TrafficWords,
} from "../molecules/FirewallRuleWords.tsx";
import { ReadFailed } from "../molecules/ReadFailed.tsx";
import {
  FirewallRuleDialog,
  type RuleDialogMode,
  type RuleDialogSubmit,
} from "./FirewallRuleDialog.tsx";
import { NetworkChangeFlow, type NetworkChange } from "./NetworkChangeFlow.tsx";
import { NetworkSaveBar } from "./NetworkSaveBar.tsx";

const ACTION_ICON: Record<RuleAction, FirewallAction> = {
  accept: "allow",
  reject: "refuse",
  drop: "ignore",
  log: "log",
  count: "count",
};

interface Row extends FirewallRuleRow {
  rule: FirewallRule;
}

type OpenRequest = { kind: "rule"; mode: RuleDialogMode } | { kind: "block" };
type Open = OpenRequest & { key: number };

const NO_IMPACT: Impact = { class: "none", findings: [] };

async function runDraftCall(api: NetworkApi, call: DraftCall, family: Family) {
  switch (call.kind) {
    case "setRule":
      for (const request of call.requests) {
        await api.setRule(request);
      }
      return;
    case "setRules":
      await api.setRules(call.write);
      return;
    case "deleteRules":
      for (const uuid of call.uuids) {
        await api.deleteRule(uuid, family);
      }
      return;
    case "none":
      return;
    case "cannotSendBack":
      throw new Error("A list that cannot be sent back was written.");
  }
}

/** The connection's network for this list's family, for "Allow this page first" (11.6). */
function allowPageFor(
  context: FirewallContext,
  family: Family,
): ReturnType<typeof allowPageDraft> | null {
  const connection = context.check.connection;
  return connection.kind === "known" &&
    connection.network !== null &&
    connection.network.family === family
    ? allowPageDraft(connection.network, context.check.ports.page)
    : null;
}

export function FirewallRules({
  family,
  query,
  draft,
  onDraft,
  context,
}: {
  family: Family;
  /** The stored list's read. */
  query: {
    data: readonly FirewallRule[] | undefined;
    isError: boolean;
    error: unknown;
    isFetching: boolean;
    refetch: () => Promise<unknown>;
  };
  /** The list's draft: the stored list until something changes. */
  draft: FirewallDraft;
  /** A change to the draft; null puts the stored list back. */
  onDraft: (draft: FirewallDraft | null) => void;
  context: FirewallContext;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const writes = useNetworkWrites();
  const words = useFirewallWords();
  const addRef = useRef<HTMLButtonElement>(null);
  const saveRef = useRef<HTMLButtonElement>(null);
  const keyRef = useRef(0);
  const returnRef = useRef<HTMLElement | null>(null);
  const [open, setOpen] = useState<Open | null>(null);
  const [visible, setVisible] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<ReactNode>(null);
  const [flow, setFlow] = useState<NetworkChange | null>(null);

  const names = context.names;
  const live = liveRules(draft);

  const openDialog = (next: OpenRequest) => {
    keyRef.current += 1;
    returnRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : addRef.current;
    setOpen({ ...next, key: keyRef.current });
    setVisible(true);
  };
  const closeDialog = () => setVisible(false);
  const change = (next: FirewallDraft) => {
    setNotice(null);
    onDraft(next);
  };

  const failure = (cause: unknown): ReactNode => (
    <span className="flex flex-col gap-1">
      <span>{t("firewall.saveFailed")}</span>
      {isRpcError(cause) ? (
        <ServerMessage label={t("app.serverMessage")}>
          {cause.message}
        </ServerMessage>
      ) : null}
    </span>
  );

  /** "Now" and "After", rule by rule (1.4 item 2). */
  const changeRows = (
    before: readonly FirewallRule[],
    after: readonly FirewallRule[],
  ): NowAfterRow[] =>
    ruleChanges(before, after).map((c, i): NowAfterRow => {
      const sentence = (rule: FirewallRule, position: number) => (
        <RuleSentence row={ruleRow(readRule(rule, position), names)} />
      );
      switch (c.kind) {
        case "added":
          return {
            id: `added-${String(i)}`,
            label: t("firewall.rowLabel", { n: c.position }),
            now: t("firewall.noRule"),
            after: sentence(c.rule, c.position),
            changed: true,
          };
        case "removed":
          return {
            id: `removed-${String(i)}`,
            label: t("firewall.rowLabel", { n: c.position }),
            now: sentence(c.rule, c.position),
            after: t("firewall.noRule"),
            changed: true,
          };
        case "changed":
          return {
            id: `changed-${String(i)}`,
            label: t("firewall.rowLabel", { n: c.position }),
            now: sentence(c.before, c.position),
            after: sentence(c.after, c.position),
            changed: true,
          };
        case "moved": {
          const row = ruleRow(readRule(c.rule, c.from), names);
          return {
            id: `moved-${String(i)}`,
            label: (
              <span>
                <ActionWords word={row.then} />
                {": "}
                <TrafficWords traffic={row.traffic} />
              </span>
            ),
            now: t("firewall.position", { n: c.from }),
            after: t("firewall.position", { n: c.to }),
            changed: true,
          };
        }
      }
    });

  const otherLines = (check: ListCheck) =>
    check.lines
      .filter(
        (line) =>
          line.code !== "firewall.sameNetwork" &&
          line.code !== "firewall.ipv4Page" &&
          line.code !== "firewall.ipv6Page",
      )
      .map((line, i) => ({
        id: `${line.code}-${String(i)}`,
        text: <CheckLineWords line={line} />,
      }));

  const object: FlowObject = { kind: "firewall", family };

  /**
   * Save the draft (11.7; redesign-network 7): read the connection again, run the check on the
   * draft, refuse a Refused one, hand a May cut one to the change flow, write a Not affected one.
   */
  const save = async () => {
    if (saving) {
      return;
    }
    setSaving(true);
    setNotice(null);
    try {
      const reading = await context.connection.refresh();
      const check = checkList(live, family, {
        ...context.check,
        connection: reading.connection,
      });
      const impact = classifyFirewall(check);
      if (impact.class === "refused") {
        setNotice(
          <p role="alert" className="text-sm text-critical-label">
            <VerdictSentence check={check} />
          </p>,
        );
        return;
      }
      const call = draftCall(draft, family);
      if (call.kind === "none") {
        onDraft(null);
        return;
      }
      if (call.kind === "cannotSendBack") {
        setNotice(
          <p role="alert" className="text-sm text-critical-label">
            <Trans
              i18nKey="firewall.cannotSendBack"
              components={{ n: <NodeSlot value={String(call.position)} /> }}
            />
          </p>,
        );
        return;
      }
      const write = writes.firewall({
        family,
        before: draft.base,
        write: (api) => runDraftCall(api, call, family),
      });
      if (opensFlow(impact)) {
        const general = context.connection.general;
        setFlow({
          object,
          action: "firewall",
          rows: changeRows(draft.base, live),
          impact,
          others: otherLines(check),
          note: words.rulesNote(draft.base, names),
          confirmation: confirmationFor(object, impact),
          write,
          hostname: general.state === "ok" ? general.data.hostname : "",
        });
        return;
      }
      const result = await write();
      if (result.kind === "changedSince") {
        setNotice(
          <p role="alert" className="text-sm text-critical-label">
            {t("firewall.changedSince")}
          </p>,
        );
        return;
      }
      toast.show({ title: t("firewall.saved") });
      onDraft(null);
      void query.refetch();
      addRef.current?.focus();
    } catch (cause) {
      setNotice(
        <p role="alert" className="text-sm text-critical-label">
          {failure(cause)}
        </p>,
      );
    } finally {
      setSaving(false);
    }
  };

  const submitRule = ({ edit, plan }: RuleDialogSubmit) => {
    if (edit.kind === "add") {
      change(withLive(draft, plan.after, [newRuleRequest(edit.draft, family)]));
    } else if (edit.kind === "change") {
      const next = withLive(draft, plan.after);
      change(
        isNewInDraft(edit.rule)
          ? withRequest(
              next,
              edit.rule.uuid,
              newRuleRequest(edit.draft, family),
            )
          : next,
      );
    }
    closeDialog();
  };

  const allow = allowPageFor(context, family);
  const allowFirst = () => {
    if (allow === null) {
      return;
    }
    const plan = planEdit(live, family, {
      kind: "add",
      draft: allow.draft,
      where: allow.where,
    });
    change(withLive(draft, plan.after, [newRuleRequest(allow.draft, family)]));
  };

  // ---- The view ----------------------------------------------------------------------------------

  let content: ReactNode;
  if (query.data === undefined && query.isError) {
    content = (
      <ReadFailed
        error={query.error}
        onRetry={() => void query.refetch()}
        retrying={query.isFetching}
      >
        {t("firewall.loadFailed")}
      </ReadFailed>
    );
  } else if (query.data === undefined) {
    content = (
      <div className="flex flex-col gap-group" aria-busy="true">
        <p role="status" className="sr-only">
          {t("firewall.loading")}
        </p>
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-9 w-full" />
        ))}
      </div>
    );
  } else {
    const check = context.settled
      ? checkList(live, family, context.check)
      : null;
    const impact = check === null ? NO_IMPACT : classifyFirewall(check);
    const changes = draftChanges(draft);
    const marks = draftMarks(draft);
    const basePosition = new Map(
      draft.base.map((rule, i) => [rule.uuid, i + 1]),
    );
    let n = 0;
    const rows: Row[] = draft.rows.map(({ rule, deleted }) => {
      const position = deleted ? (basePosition.get(rule.uuid) ?? 0) : (n += 1);
      const read = readRule(rule, position);
      const row = ruleRow(read, names);
      const mark = marks.get(rule.uuid);
      return {
        id: rule.uuid,
        rule,
        position,
        deleted,
        mark: mark === undefined ? undefined : <DraftMarkPill mark={mark} />,
        action: read.action === null ? "count" : ACTION_ICON[read.action],
        traffic: <TrafficWords traffic={row.traffic} />,
        peer: <PeerWords row={row} />,
        note: <NoteWords row={row} />,
      };
    });
    const counts = {
      added: changes.filter((c) => c.kind === "added").length,
      changed: changes.filter((c) => c.kind === "changed").length,
      moved: changes.filter((c) => c.kind === "moved").length,
      deleted: changes.filter((c) => c.kind === "removed").length,
    };
    // A deletion names its rules (UI-8: the object, in the bar): "rules 3 and 5 deleted".
    const deletedAt = changes.flatMap((c) =>
      c.kind === "removed" ? [String(c.position)] : [],
    );
    const summary = (["added", "changed", "moved", "deleted"] as const)
      .filter((kind) => counts[kind] > 0)
      .map((kind) =>
        kind === "deleted"
          ? t("firewall.draft.deletedRules", {
              count: deletedAt.length,
              list: new Intl.ListFormat(undefined, {
                style: "long",
                type: "conjunction",
              }).format(deletedAt),
            })
          : t(`firewall.draft.${kind}`, { count: counts[kind] }),
      )
      .join(", ");
    const refused = impact.class === "refused";
    content = (
      <div className="flex min-w-0 flex-col gap-group">
        {rows.length === 0 && !offersBlockEverythingElse(live) ? null : (
          <TableToolbar aria-label={t("firewall.title")}>
            <div className="flex flex-wrap items-center gap-2">
              {/* One primary per region: with no rules the empty state holds "Add a rule". */}
              {rows.length === 0 ? null : (
                <Button
                  ref={addRef}
                  variant="primary"
                  disabled={saving}
                  onClick={() =>
                    openDialog({ kind: "rule", mode: { kind: "add" } })
                  }
                >
                  {t("firewall.add")}
                </Button>
              )}
              {offersBlockEverythingElse(live) ? (
                <Button
                  variant="neutral"
                  disabled={saving}
                  onClick={() => openDialog({ kind: "block" })}
                >
                  {t("firewall.blockRest")}
                </Button>
              ) : null}
            </div>
          </TableToolbar>
        )}
        <div className="min-w-0">
          <FirewallRuleList<Row>
            rules={rows}
            labels={{
              name: t("firewall.title"),
              columns: {
                position: t("firewall.col.position"),
                then: t("firewall.col.then"),
                traffic: t("firewall.col.traffic"),
                peer: t("firewall.col.who"),
                note: t("firewall.col.note"),
                actions: t("firewall.col.actions"),
              },
              actions: {
                allow: t("firewall.action.accept"),
                refuse: t("firewall.action.reject"),
                ignore: t("firewall.action.drop"),
                log: t("firewall.action.log"),
                count: t("firewall.action.count"),
              },
              moveUp: (p) => t("firewall.moveUp", { n: p }),
              moveDown: (p) => t("firewall.moveDown", { n: p }),
              alreadyFirst: t("firewall.alreadyFirst"),
              alreadyLast: t("firewall.alreadyLast"),
              change: t("firewall.change"),
              changeName: (p) => t("firewall.changeName", { n: p }),
              delete: t("firewall.delete"),
              deleteName: (p) => t("firewall.deleteName", { n: p }),
              moved: (_from, to) => t("firewall.moved", { to }),
              orderUnsaved: null,
              discard: null,
              undo: t("firewall.undo"),
              undoName: (p) => t("firewall.undoName", { n: p }),
              deletedWord: t("firewall.deletedWord"),
            }}
            onOrderChange={(next) =>
              change(
                inOrder(
                  draft,
                  next.map((row) => row.rule.uuid),
                ),
              )
            }
            onChange={(row, position) =>
              openDialog({
                kind: "rule",
                mode: { kind: "change", rule: row.rule, position },
              })
            }
            onDelete={(row) => change(deleteInDraft(draft, row.rule.uuid))}
            onUndo={(row) => change(undoDelete(draft, row.rule.uuid))}
            saving={saving}
            empty={
              <EmptyState
                action={
                  <Button
                    ref={addRef}
                    variant="primary"
                    disabled={saving}
                    onClick={() =>
                      openDialog({ kind: "rule", mode: { kind: "add" } })
                    }
                  >
                    {t("firewall.add")}
                  </Button>
                }
              >
                {t("firewall.empty")}
              </EmptyState>
            }
          />
        </div>
        <NetworkSaveBar
          count={changes.length}
          words={t("firewall.draft.words", {
            list: `${summary.charAt(0).toUpperCase()}${summary.slice(1)}`,
          })}
          impact={impact}
          location={context.connection.location}
          refusal={
            check === null ? undefined : <VerdictSentence check={check} />
          }
          others={check === null ? [] : otherLines(check)}
          saving={saving}
          saveRef={saveRef}
          onSave={() => void save()}
          onDiscard={() => {
            setNotice(null);
            onDraft(null);
          }}
          extra={
            refused && allow !== null ? (
              <Button variant="neutral" onClick={allowFirst}>
                {t("firewall.allowFirst")}
              </Button>
            ) : undefined
          }
          notice={notice === null ? undefined : notice}
        />
      </div>
    );
  }

  return (
    <>
      {content}
      {open?.kind === "rule" ? (
        <FirewallRuleDialog
          key={open.key}
          open={visible}
          onClose={closeDialog}
          family={family}
          mode={open.mode}
          stored={live}
          context={context}
          saving={false}
          error={null}
          onSubmit={submitRule}
          finalFocus={returnRef}
        />
      ) : null}
      {open?.kind === "block" ? (
        <BlockDialog
          key={open.key}
          open={visible}
          family={family}
          live={live}
          context={context}
          onClose={closeDialog}
          onAllowPage={(prefill) =>
            openDialog({ kind: "rule", mode: { kind: "add", prefill } })
          }
          onConfirm={() => {
            const plan = planEdit(live, family, { kind: "block" });
            change(
              withLive(draft, plan.after, blockEverythingElseRules(family)),
            );
            closeDialog();
          }}
        />
      ) : null}
      {flow === null ? null : (
        <Dialog open onOpenChange={() => undefined}>
          <DialogContent
            aria-label={t("iface.reviewDialog")}
            className="@container w-[min(48rem,calc(100vw-2rem))]"
          >
            <NetworkChangeFlow
              change={flow}
              onBack={() => setFlow(null)}
              onCancel={() => setFlow(null)}
              onDone={() => {
                setFlow(null);
                onDraft(null);
                void query.refetch();
              }}
            />
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}

/** "New", "Changed", "Moved": a rule's change in the draft, in the pending family (style guide 5.8). */
function DraftMarkPill({ mark }: { mark: DraftMark }) {
  const { t } = useTranslation();
  return <StatusPill status="pending">{t(`firewall.mark.${mark}`)}</StatusPill>;
}

/** "Block everything else coming in" (11.6): its three rules go into the draft. */
function BlockDialog({
  open,
  family,
  live,
  context,
  onClose,
  onAllowPage,
  onConfirm,
}: {
  open: boolean;
  family: Family;
  live: readonly FirewallRule[];
  context: FirewallContext;
  onClose: () => void;
  onAllowPage: (prefill: ReturnType<typeof allowPageDraft>) => void;
  onConfirm: () => void;
}) {
  const { t } = useTranslation();
  const plan = planEdit(live, family, { kind: "block" });
  const check = context.settled
    ? checkList(plan.after, family, context.check)
    : null;
  const refused = check !== null && classifyFirewall(check).class === "refused";
  const allow = allowPageFor(context, family);
  const networkText =
    allow !== null && allow.draft.other.kind === "network"
      ? allow.draft.other.text
      : "";
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          onClose();
        }
      }}
      title={t("fwBlock.title")}
      description={t("fwBlock.after")}
      confirmLabel={t("fwBlock.confirm")}
      cancelLabel={t("fwBlock.cancel")}
      onConfirm={onConfirm}
    >
      <div className="flex flex-col gap-2">
        <p>{t("fwBlock.adds")}</p>
        <ol className="flex list-decimal flex-col gap-1 ps-6">
          <li>
            {t("fwBlock.self")}
            <span className="block text-sm text-muted-foreground">
              {t("fwBlock.selfWhy")}
            </span>
          </li>
          <li>
            {t("fwBlock.replies")}
            <span className="block text-sm text-muted-foreground">
              {t("fwBlock.repliesWhy")}
            </span>
          </li>
          <li>{t("fwBlock.refuse")}</li>
        </ol>
      </div>
      {refused ? (
        <div className="flex flex-col items-start gap-2" role="status">
          <p>{t("fwBlock.notAllowed")}</p>
          {allow === null ? null : (
            <Button variant="neutral" onClick={() => onAllowPage(allow)}>
              <Trans
                i18nKey="fwBlock.allowPage"
                components={{
                  network: <IsolatedIdentifier value={networkText} />,
                }}
              />
            </Button>
          )}
        </div>
      ) : check === null ? null : (
        <FirewallCheckLine check={check} />
      )}
    </ConfirmDialog>
  );
}
