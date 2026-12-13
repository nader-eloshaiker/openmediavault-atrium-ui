// SPDX-License-Identifier: GPL-3.0-or-later
// Network > Firewall, "Firewall rules" (phase 5 network design 11; redesign-network 7), for
// administrators. The header answers what the rules do to this page: the status ("This page is let
// in", "Some computers only", "Cannot tell"), the count for both lists and what happens to traffic no
// rule matches, with the firewall lanes beside it. The IPv4 and IPv6 lists are two views of one page
// (P2), chosen on the page, not in the address (14.2). Each list has its own draft, kept until it is
// saved or discarded; the header and the lanes show what the draft would do. While a draft holds a
// change the page does not read again on focus, and leaving it asks first. A normal user who types
// the address gets the "only administrators" page, and nothing is called.
import {
  ExternalLink,
  FirewallLanes,
  Page,
  PageHeader,
  PageSection,
  PageTab,
  PageTabs,
  Skeleton,
  type FirewallLane,
  type Status,
} from "@atrium-ui/react-ui-components";
import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import {
  useFirewallContext,
  type FirewallContext,
} from "../../hooks/useFirewallContext.ts";
import {
  useFirewallRules4,
  useFirewallRules6,
} from "../../hooks/useNetworkReads.ts";
import { useSystemInformation } from "../../hooks/useSystemInformation.ts";
import { CLASSIC } from "../../navigation/navigation.ts";
import type { FirewallRule } from "../../network/dto.ts";
import { checkList, type ListCheck } from "../../network/firewallCheck.ts";
import {
  draftChanges,
  liveRules,
  startDraft,
  type FirewallDraft,
} from "../../network/firewallDraft.ts";
import { offersBlockEverythingElse } from "../../network/firewallModel.ts";
import type { Family } from "../../network/ip.ts";
import { networkSession } from "../../network/networkSession.ts";
import { pendingModules } from "../../pending/modules.ts";
import { useSession } from "../../session/sessionContext.ts";
import { useMemoryStore } from "../../shell/memoryStore.ts";
import { PageTitle } from "../atoms/PageTitle.tsx";
import {
  CheckLineWords,
  VerdictSentence,
} from "../molecules/FirewallCheckLine.tsx";
import { LeaveGuard } from "../molecules/LeaveGuard.tsx";
import { ServiceAnswer } from "../molecules/ServiceAnswer.tsx";
import { FirewallRules } from "../organisms/FirewallRules.tsx";
import { AdminOnlyPage } from "./AdminOnlyPage.tsx";

export function FirewallPage() {
  const { t } = useTranslation();
  const session = useSession();
  if (session.status !== "signedIn") {
    return null;
  }
  if (session.role !== "admin") {
    return <AdminOnlyPage title={t("firewall.title")} />;
  }
  return <Firewall />;
}

const FAMILIES: readonly Family[] = [4, 6];

function Firewall() {
  const { t } = useTranslation();
  const [family, setFamily] = useState<Family>(4);
  const [drafts, setDrafts] = useState<Record<Family, FirewallDraft | null>>({
    4: null,
    6: null,
  });
  const changed = (f: Family) => {
    const draft = drafts[f];
    return draft !== null && draftChanges(draft).length > 0;
  };
  const unsaved = changed(4) || changed(6);
  // While a draft holds a change, the page does not read again on focus: what it shows stays put.
  const focus = !unsaved;
  const context = useFirewallContext({ focus });
  const v4 = useFirewallRules4({ focus });
  const v6 = useFirewallRules6({ focus });
  const queries = { 4: v4, 6: v6 } as const;
  const info = useSystemInformation();
  const memory = useMemoryStore(networkSession);
  const pending =
    pendingModules(info.data?.dirtyModules).includes("iptables") &&
    memory.rulesSaved.length > 0;

  const draftOf = (f: Family): FirewallDraft | null => {
    const data = queries[f].data;
    return drafts[f] ?? (data === undefined ? null : startDraft(data));
  };
  const draft = draftOf(family);
  const live = draft === null ? null : liveRules(draft);
  const check =
    live === null || !context.settled
      ? null
      : checkList(live, family, context.check);
  const countOf = (f: Family): number | null => {
    const each = draftOf(f);
    return each === null ? null : liveRules(each).length;
  };

  return (
    <Page>
      <PageHeader
        title={<PageTitle>{t("firewall.title")}</PageTitle>}
        about={t("network.term.firewall")}
        aside={
          check === null || live === null ? null : (
            <Lanes check={check} live={live} context={context} />
          )
        }
      >
        {check === null || live === null ? (
          <Skeleton className="h-6 w-80 max-w-full" />
        ) : (
          <FirewallAnswer
            check={check}
            live={live}
            v4={countOf(4)}
            v6={countOf(6)}
            pending={pending}
          />
        )}
      </PageHeader>
      <PageSection>
        <div className="flex min-w-0 flex-col gap-group">
          <PageTabs aria-label={t("firewall.tabs")}>
            {FAMILIES.map((each) => (
              <PageTab
                key={each}
                current={each === family}
                render={
                  <button type="button" onClick={() => setFamily(each)} />
                }
              >
                {t(each === 4 ? "firewall.tab.ipv4" : "firewall.tab.ipv6")}
              </PageTab>
            ))}
          </PageTabs>
          <FirewallRules
            key={family}
            family={family}
            query={queries[family]}
            draft={draft ?? startDraft([])}
            onDraft={(next) =>
              // A draft with nothing left to save gives way to the stored list, so a new read shows.
              setDrafts((d) => ({
                ...d,
                [family]:
                  next !== null && draftChanges(next).length > 0 ? next : null,
              }))
            }
            context={context}
          />
        </div>
      </PageSection>
      <LeaveGuard when={unsaved} />
      <footer className="text-sm text-muted-foreground">
        <ExternalLink href={CLASSIC.firewall} newTabLabel={t("app.newTab")}>
          {t("firewall.classicLink")}
        </ExternalLink>
      </footer>
    </Page>
  );
}

/** Whether the list ends by blocking what no rule above lets in (11.6). */
const endsBlocked = (live: readonly FirewallRule[]) =>
  live.length > 0 && !offersBlockEverythingElse(live);

/**
 * The header's answer (redesign-network 7): network 11.5's result for this page as a status, the
 * count for both lists, and what happens to traffic no rule matches.
 */
function FirewallAnswer({
  check,
  live,
  v4,
  v6,
  pending,
}: {
  check: ListCheck;
  live: readonly FirewallRule[];
  v4: number | null;
  v6: number | null;
  pending: boolean;
}) {
  const { t } = useTranslation();
  const verdict = check.page.verdict;
  let status: Status;
  let word: string;
  let why: ReactNode = null;
  if (!check.checked) {
    status = "ok";
    word = t("firewall.answer.notChecked");
  } else {
    switch (verdict.kind) {
      case "letIn":
        status = "ok";
        word = t("firewall.answer.letIn");
        break;
      case "onlySome":
      case "blockedSome":
        status = "warning";
        word = t("firewall.answer.some");
        why = <VerdictSentence check={check} />;
        break;
      case "cannotTell":
        status = "warning";
        word = t("firewall.answer.cannotTell");
        why = <VerdictSentence check={check} />;
        break;
      case "blockedAll":
        status = "critical";
        word = t("firewall.answer.blocked");
        why = <VerdictSentence check={check} />;
        break;
    }
  }
  const counts =
    v4 === null || v6 === null
      ? null
      : t("firewall.answer.counts", {
          v4: t("firewall.answer.rules4", { count: v4 }),
          v6: t("firewall.answer.rules6", { count: v6 }),
        });
  return (
    <div
      data-slot="firewall-check"
      data-verdict={check.checked ? verdict.kind : "notChecked"}
      className="min-w-0"
    >
      <ServiceAnswer
        status={status}
        word={word}
        pending={pending}
        after={
          <div className="flex flex-col gap-line text-sm text-muted-foreground">
            {why === null ? null : <p className="text-foreground">{why}</p>}
            {check.lines.map((line, i) => (
              <p key={`${line.code}-${String(i)}`}>
                <CheckLineWords line={line} />
              </p>
            ))}
            <p>
              {t(
                endsBlocked(live)
                  ? "firewall.answer.restBlocked"
                  : "firewall.answer.restAccepted",
              )}
            </p>
          </div>
        }
      >
        {counts}
      </ServiceAnswer>
    </div>
  );
}

/** The firewall lanes (redesign-network 1.3): this page, SSH when it is on, and other traffic. */
function Lanes({
  check,
  live,
  context,
}: {
  check: ListCheck;
  live: readonly FirewallRule[];
  context: FirewallContext;
}) {
  const { t } = useTranslation();
  const result = (state: FirewallLane["state"]) => t(`firewall.lane.${state}`);
  const verdict = check.page.verdict.kind;
  const pageState: FirewallLane["state"] = !check.checked
    ? "in"
    : verdict === "letIn"
      ? "in"
      : verdict === "blockedAll"
        ? "blocked"
        : verdict === "cannotTell"
          ? "unsure"
          : "some";
  const lanes: FirewallLane[] = [
    {
      id: "page",
      name: t("firewall.lane.page"),
      port: String(context.check.ports.page),
      state: pageState,
      result: result(pageState),
    },
  ];
  const ssh = context.check.ssh;
  if (ssh.kind !== "off") {
    const codes = check.lines.map((line) => line.code);
    const state: FirewallLane["state"] =
      ssh.kind === "unread"
        ? "unsure"
        : codes.includes("firewall.sshBlocked")
          ? "blocked"
          : codes.includes("firewall.sshSome")
            ? "some"
            : "in";
    lanes.push({
      id: "ssh",
      name: t("firewall.lane.ssh"),
      port: ssh.kind === "on" ? String(ssh.port) : undefined,
      state,
      result: result(state),
    });
  }
  const restState: FirewallLane["state"] = endsBlocked(live) ? "blocked" : "in";
  lanes.push({
    id: "rest",
    name: t("firewall.lane.rest"),
    state: restState,
    result: result(restState),
  });
  const general = context.connection.general;
  return (
    <FirewallLanes
      lanes={lanes}
      nasName={general.state === "ok" ? general.data.hostname : "NAS"}
      label={lanes
        .map((lane) =>
          t("firewall.lane.say", {
            name: lane.name,
            result: lane.result,
          }),
        )
        .join(" ")}
      className="mt-8 w-full sm:w-[26rem]"
    />
  );
}
