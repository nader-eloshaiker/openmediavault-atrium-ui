// SPDX-License-Identifier: GPL-3.0-or-later
// Prototype: Firewall, redesigned (docs/design/redesign-network.md 7). Whether this page is let in, as
// the status and as the lanes; IPv4 and IPv6; the rules in their order. Every change goes into one draft
// that the save bar counts; the check runs on the draft, so the lanes and the bar show what it would do
// before it is saved. Development only (UI-11): nothing is read or written (UI-4).
import {
  Button,
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
  Page,
  PageSection,
  PairStack,
  SegmentedChoice,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableToolbar,
} from "@atrium-ui/react-ui-components";
import {
  ArrowDownToLine,
  Check,
  CornerUpLeft,
  Ellipsis,
  NotebookPen,
  Plus,
  Shield,
} from "lucide-react";
import { type ReactNode, useState } from "react";
import { ClassicLine, NothingYet } from "../services/servicePage.tsx";
import { RULES, type Rule, type RuleAction } from "./data.ts";
import {
  type Impact,
  NetHeader,
  NetSaveBar,
  type Note,
  type Review,
  Status,
  WarnLine,
} from "./parts.tsx";
import { FirewallLanes, type Lane, type LaneState } from "./pictures.tsx";
import { RECOVERY_FIREWALL } from "./recovery.ts";

interface DraftRule extends Rule {
  added?: boolean;
  changed?: boolean;
  deleted?: boolean;
}

const BLOCK_REST: DraftRule = {
  id: "rest",
  action: "Drop",
  direction: "Incoming",
  protocol: "All",
  comment: "Block everything else",
  added: true,
};

function startDraft(state: string): DraftRule[] {
  const list: DraftRule[] = RULES.map((r) => ({ ...r }));
  switch (state) {
    case "draft":
    case "review":
      return [
        ...list.map((r) =>
          r.id === "r2" ? { ...r, who: "192.0.2.0/24", changed: true } : r,
        ),
        BLOCK_REST,
      ];
    case "refused":
      return [
        ...list.map((r) => (r.id === "r2" ? { ...r, deleted: true } : r)),
        BLOCK_REST,
      ];
    case "deleted":
      return list.map((r) => (r.id === "r4" ? { ...r, deleted: true } : r));
    case "empty":
      return [];
    default:
      return list;
  }
}

const ACTION_ICON: Record<RuleAction, ReactNode> = {
  Accept: <Check aria-hidden="true" />,
  Reject: <CornerUpLeft aria-hidden="true" />,
  Drop: <ArrowDownToLine aria-hidden="true" />,
  Log: <NotebookPen aria-hidden="true" />,
};

/** The check (network 11.5), on the draft: what it does to this page, SSH and other traffic. */
function check(list: readonly DraftRule[]): {
  page: LaneState;
  ssh: LaneState;
  other: LaneState;
} {
  const live = list.filter((r) => !r.deleted && r.direction === "Incoming");
  const blocksRest = live.some(
    (r) => r.action === "Drop" && r.protocol === "All",
  );
  const pageRule = live.find((r) => r.port === "80" && r.action === "Accept");
  const sshRule = live.find((r) => r.port === "22" && r.action === "Accept");
  const lane = (rule: DraftRule | undefined): LaneState =>
    rule ? (rule.who ? "some" : "in") : blocksRest ? "blocked" : "in";
  return {
    page: lane(pageRule),
    ssh: lane(sshRule),
    other: blocksRest ? "blocked" : "in",
  };
}

const RESULT: Record<LaneState, string> = {
  in: "Let in",
  blocked: "Blocked",
  some: "Only 192.0.2.0/24",
  unsure: "Cannot tell",
};

export function FirewallLab({
  state,
  onNote,
}: {
  state: string;
  onNote: Note;
}) {
  const [family, setFamily] = useState<"ipv4" | "ipv6">(
    state === "ipv6" ? "ipv6" : "ipv4",
  );
  const [draft, setDraft] = useState<DraftRule[]>(() => startDraft(state));
  const [saved, setSaved] = useState<DraftRule[]>(() =>
    state === "empty" ? [] : RULES.map((r) => ({ ...r })),
  );

  const shown = family === "ipv6" ? [] : draft;
  const result = check(draft);
  const lanes: Lane[] = [
    {
      id: "page",
      name: "This page",
      port: "80",
      state: result.page,
      result: RESULT[result.page],
    },
    {
      id: "ssh",
      name: "SSH",
      port: "22",
      state: result.ssh,
      result: RESULT[result.ssh],
    },
    {
      id: "other",
      name: "Other traffic",
      state: result.other,
      result: result.other === "blocked" ? "Dropped" : "Accepted",
    },
  ];

  const changes = draft.filter((r) => r.added || r.changed || r.deleted).length;
  const live = draft.filter((r) => !r.deleted);
  const ruleWord = (n: number) => (n === 1 ? "1 rule" : `${String(n)} rules`);

  const allowFirst = () => {
    setDraft((d) => [
      {
        id: "allow",
        action: "Accept",
        direction: "Incoming",
        protocol: "TCP",
        port: "80",
        portName: "this page",
        who: "192.0.2.0/24",
        comment: "This page",
        added: true,
      },
      ...d,
    ]);
  };

  let impact: Impact = { class: "none" };
  let review: Review | undefined;
  const others: string[] = [];
  if (changes > 0) {
    if (result.page === "blocked") {
      impact = {
        class: "refused",
        text: "These rules would block this page for every computer, this one too.",
        fix: (
          <Button variant="neutral" size="sm" onClick={allowFirst}>
            Allow this page first
          </Button>
        ),
      };
    } else if (result.page === "some") {
      impact = {
        class: "mayCut",
        text: "These rules let only 192.0.2.0/24 open this page. This page cannot tell whether this browser is one of them.",
      };
      review = {
        title: "Review the firewall rules",
        picture: (
          <FirewallLanes
            lanes={lanes}
            label="After the change: what the rules let in"
          />
        ),
        rows: draft
          .filter((r) => r.added || r.changed || r.deleted)
          .map((r) => ({
            label: `Rule ${String(draft.indexOf(r) + 1)}`,
            now: r.added
              ? "None"
              : describe(saved.find((s) => s.id === r.id) ?? r),
            after: r.deleted ? "Deleted" : describe(r),
          })),
        confirmText: "firewall",
        confirmPrompt: "Type firewall to confirm.",
        current: saved
          .map((r, n) => `${String(n + 1)}. ${describe(r)}`)
          .join("\n"),
        recovery: RECOVERY_FIREWALL,
        movedTo: null,
      };
    }
    if (result.ssh === "blocked") {
      others.push("SSH is blocked for every computer.");
    }
  }

  const status =
    result.page === "in"
      ? { kind: "ok" as const, word: "This page is let in." }
      : result.page === "some"
        ? {
            kind: "warning" as const,
            word: "This page is let in for some computers only.",
          }
        : { kind: "critical" as const, word: "This page would be blocked." };

  const lanesPicture = (
    <FirewallLanes
      lanes={lanes}
      label={`This page: ${lanes[0]?.result ?? ""}. SSH: ${lanes[1]?.result ?? ""}. Other traffic: ${lanes[2]?.result ?? ""}.`}
    />
  );

  const update = (id: string, patch: Partial<DraftRule>) => {
    setDraft((d) => d.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };
  const move = (id: string, by: -1 | 1) => {
    setDraft((d) => {
      const at = d.findIndex((r) => r.id === id);
      const to = at + by;
      if (at < 0 || to < 0 || to >= d.length) {
        return d;
      }
      const next = [...d];
      const [rule] = next.splice(at, 1);
      if (rule) {
        next.splice(to, 0, { ...rule, changed: rule.added ? undefined : true });
      }
      return next;
    });
  };

  return (
    <Page className="max-w-6xl">
      <NetHeader
        icon={<Shield />}
        title="Firewall"
        about={
          <p>
            The rules are checked from the top. The first rule that matches a
            connection decides. A change here can block this page, so the page
            checks the rules before it saves them.
          </p>
        }
      >
        <Status
          status={status.kind}
          word={status.word}
          after={
            <p className="ls-cell-line">
              Traffic that no rule matches is{" "}
              {result.other === "blocked" ? "dropped" : "accepted"}.
            </p>
          }
        >
          {state === "empty"
            ? "No rules."
            : `${ruleWord(live.length)} for IPv4, none for IPv6.`}
        </Status>
      </NetHeader>

      <div className="nl-hero nl-hero-lanes">{lanesPicture}</div>

      <PageSection id="rules" heading="Rules">
        <PairStack>
          <SegmentedChoice
            aria-label="Address family"
            value={family}
            onValueChange={setFamily}
            options={[
              { value: "ipv4", label: "IPv4" },
              { value: "ipv6", label: "IPv6" },
            ]}
          />
          {shown.length === 0 ? (
            <NothingYet
              title={
                family === "ipv6"
                  ? "No rules for IPv6. All IPv6 traffic is accepted."
                  : "No rules. All traffic is accepted."
              }
              action={
                <Button
                  variant="primary"
                  onClick={() => {
                    onNote("Opens Add a rule.");
                  }}
                >
                  <Plus aria-hidden="true" />
                  Add a rule
                </Button>
              }
            />
          ) : (
            <>
              <TableToolbar aria-label="Rules" className="lg-toolbar">
                <Button
                  variant="primary"
                  onClick={() => {
                    onNote("Opens Add a rule. Its button is Add to the list.");
                  }}
                >
                  <Plus aria-hidden="true" />
                  Add a rule
                </Button>
                <Button
                  variant="neutral"
                  onClick={() => {
                    setDraft((d) =>
                      d.some((r) => r.id === "rest") ? d : [...d, BLOCK_REST],
                    );
                  }}
                >
                  Block everything else…
                </Button>
              </TableToolbar>
              {state === "rules" ? (
                <WarnLine>
                  Rule 5 logs rsync server connections and lets them through.
                </WarnLine>
              ) : null}
              <Table aria-label="Rules" frameLabel="Rules">
                <TableHeader>
                  <TableRow>
                    <TableHead>#</TableHead>
                    <TableHead>Action</TableHead>
                    <TableHead>Direction</TableHead>
                    <TableHead>Port</TableHead>
                    <TableHead>Source or destination</TableHead>
                    <TableHead>Comment</TableHead>
                    <TableHead>
                      <span className="sr-only">More</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {shown.map((r, n) => (
                    <TableRow
                      key={r.id}
                      className="nl-rule"
                      data-deleted={r.deleted || undefined}
                    >
                      <TableCell narrow="hidden">
                        <span className="nl-num">{n + 1}</span>
                      </TableCell>
                      <TableCell narrow="title">
                        <span className="nl-action">
                          <span className="nl-num nl-num-narrow">{n + 1}</span>
                          {ACTION_ICON[r.action]}
                          {r.action}
                          {r.added ? (
                            <span className="nl-changed">New</span>
                          ) : r.changed ? (
                            <span className="nl-changed">Changed</span>
                          ) : r.deleted ? (
                            <span className="nl-changed">Deleted</span>
                          ) : null}
                        </span>
                      </TableCell>
                      <TableCell label="Direction">{r.direction}</TableCell>
                      <TableCell label="Port">
                        <span className="nl-mono">
                          {r.protocol}
                          {r.port ? ` ${r.port}` : ""}
                        </span>
                        {r.portName ? (
                          <span className="nl-iface-kind"> ({r.portName})</span>
                        ) : null}
                      </TableCell>
                      <TableCell label="Source or destination">
                        <span className="nl-mono">{r.who ?? "Any"}</span>
                      </TableCell>
                      <TableCell
                        label="Comment"
                        narrow={r.comment ? "line" : "hidden"}
                      >
                        {r.comment}
                      </TableCell>
                      <TableCell className="lg-end" narrow="aside">
                        {r.deleted ? (
                          <Button
                            variant="plain"
                            size="sm"
                            onClick={() => {
                              update(r.id, { deleted: undefined });
                            }}
                          >
                            Undo
                          </Button>
                        ) : (
                          <Menu>
                            <MenuTrigger
                              render={
                                <Button
                                  variant="plain"
                                  size="icon-sm"
                                  aria-label={`More for rule ${String(n + 1)}`}
                                />
                              }
                            >
                              <Ellipsis aria-hidden="true" />
                            </MenuTrigger>
                            <MenuContent align="end">
                              <MenuItem
                                onClick={() => {
                                  onNote(
                                    `Opens rule ${String(n + 1)}. Its button is Change the rule.`,
                                  );
                                }}
                              >
                                Edit…
                              </MenuItem>
                              <MenuItem
                                disabled={n === 0}
                                onClick={() => {
                                  move(r.id, -1);
                                }}
                              >
                                Move up
                              </MenuItem>
                              <MenuItem
                                disabled={n === shown.length - 1}
                                onClick={() => {
                                  move(r.id, 1);
                                }}
                              >
                                Move down
                              </MenuItem>
                              <MenuSeparator />
                              <MenuItem
                                onClick={() => {
                                  if (r.added) {
                                    setDraft((d) =>
                                      d.filter((x) => x.id !== r.id),
                                    );
                                  } else {
                                    update(r.id, { deleted: true });
                                  }
                                }}
                              >
                                Delete
                              </MenuItem>
                            </MenuContent>
                          </Menu>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </>
          )}
          <ClassicLine
            link="Firewall in the classic interface"
            href="/#/network/firewall"
          />
        </PairStack>
      </PageSection>

      <NetSaveBar
        count={changes}
        words={
          changes === 1 ? "1 rule changed" : `${String(changes)} rules changed`
        }
        impact={impact}
        others={others}
        review={review}
        reviewOpen={state === "review"}
        onDiscard={() => {
          setDraft(saved.map((r) => ({ ...r })));
        }}
        onSaved={() => {
          const next = draft
            .filter((r) => !r.deleted)
            .map(({ added: _a, changed: _c, deleted: _d, ...r }) => r);
          setSaved(next);
          setDraft(next);
          onNote("Saved. The rules wait in the band until they are applied.");
        }}
      />
    </Page>
  );
}

function describe(r: Rule): string {
  return `${r.action} ${r.direction.toLowerCase()} ${r.protocol}${r.port ? ` ${r.port}` : ""} from ${r.who ?? "any"}`;
}
