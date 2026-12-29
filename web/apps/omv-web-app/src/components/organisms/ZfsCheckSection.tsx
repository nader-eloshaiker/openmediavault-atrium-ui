// SPDX-License-Identifier: GPL-3.0-or-later
// "Check this pool" (phase 5 ZFS design 6; owner, P12): "Check now…" when idle, "Stop checking…" while
// checked, "Continue checking…" and "Stop checking…" while paused (no pause here, D19), each after a
// plain confirmation that says the disks are woken and kept busy for hours. On confirm the pool is read
// again; a change since refuses. Refused, with the reason beside the button, while the pool is Critical,
// Unknown or being rebuilt. The check runs in ZFS and is the pool's state, not a task (D20).
// Under the buttons, the ZFS plugin's scrub jobs of this pool or of all pools, with a link to add one
// (slice 31); without the plugin's pages here, the link to its scrub jobs as before.
import { isRpcError } from "@atrium-ui/react-api-omv/transport";
import {
  Button,
  Icon,
  PageSection,
  ServerMessage,
  StatusLabel,
} from "@atrium-ui/react-ui-components";
import { useId, useImperativeHandle, useRef, useState, type Ref } from "react";
import { useTranslation } from "react-i18next";
import { useNow } from "../../hooks/useNow.ts";
import { useZfsApi } from "../../hooks/useZfsApi.ts";
import type { PoolView } from "../../hooks/useZfsView.ts";
import { useZfsWords } from "../../hooks/useZfsWords.tsx";
import { scrubJobCovers } from "../../zfs/zfsJobs.ts";
import {
  checkDecision,
  findPool,
  parsePoolReport,
  poolState,
} from "../../zfs/zfsModel.ts";
import {
  CheckedDialog,
  type CheckedPhase,
} from "../molecules/CheckedDialog.tsx";
import { PluginPageLink } from "../molecules/PluginPageLink.tsx";
import { ZfsJobList } from "./ZfsJobList.tsx";

const SCRUB_JOBS: `/#/${string}` = "/#/storage/zfs/scrubjobs";

type Act = "start" | "stop" | "resume";

/** The "What to do now" card's "Check now…" opens the same dialog. */
export interface ZfsCheckHandle {
  start(opener: HTMLButtonElement): void;
}

export function ZfsCheckSection({
  id,
  view,
  changing,
  onChanged,
  handle,
}: {
  id: string;
  view: PoolView;
  changing: boolean;
  onChanged: () => void;
  handle?: Ref<ZfsCheckHandle>;
}) {
  const { t } = useTranslation();
  const words = useZfsWords();
  const api = useZfsApi();
  const now = useNow(60_000);
  const reasonId = useId();
  const costId = useId();
  const openerRef = useRef<HTMLButtonElement | null>(null);
  const pool = view.row.path;
  const decision = checkDecision(view.state, changing);
  const [open, setOpen] = useState<Act | null>(null);
  const [phase, setPhase] = useState<CheckedPhase>({ kind: "confirm" });
  const [error, setError] = useState<{ text: string; cause: unknown } | null>(
    null,
  );
  const scan = view.report.known ? view.report.scan : null;
  const finished = scan?.kind === "check" && scan.status === "finished";
  const percent =
    view.state.scan?.percent == null
      ? ""
      : words.percentText(view.state.scan.percent);

  const start = (act: Act, opener: HTMLButtonElement) => {
    openerRef.current = opener;
    setError(null);
    setPhase({ kind: "confirm" });
    setOpen(act);
  };

  useImperativeHandle(handle, () => ({
    start: (opener: HTMLButtonElement) => {
      if (decision.allowed && decision.action === "start") {
        start("start", opener);
      }
    },
  }));

  const confirm = async () => {
    if (open === null) {
      return;
    }
    const act = open;
    setPhase({ kind: "confirm", rechecking: true });
    try {
      const [rows, text] = await Promise.all([api.list(), api.report(pool)]);
      const row = findPool(rows, pool);
      const now =
        row === undefined
          ? null
          : checkDecision(poolState(row, parsePoolReport(text)), false);
      const still =
        now !== null &&
        now.allowed &&
        (act === "stop"
          ? now.action === "stop" || now.action === "resume"
          : now.action === act);
      if (!still) {
        setPhase({ kind: "confirm" });
        setError({ text: t("zfsCheck.changed"), cause: undefined });
        return;
      }
      setPhase({ kind: "confirm", running: true });
      if (act === "stop") {
        await api.stopScrub(pool);
      } else {
        await api.scrub(pool);
      }
      setOpen(null);
      onChanged();
    } catch (cause) {
      setPhase({ kind: "confirm" });
      setError({ text: t("zfsCheck.failed"), cause });
    }
  };

  const reason = (): string => {
    if (decision.allowed) {
      return "";
    }
    switch (decision.blocker.kind) {
      case "critical":
        return t("zfsCheck.refused.critical");
      case "rebuilding":
        return t("zfsCheck.refused.rebuilding");
      default:
        return words.blockerText(decision.blocker);
    }
  };

  const titles: Record<Act, string> = {
    start: t("zfsCheck.startTitle", { pool }),
    stop: t("zfsCheck.stopTitle", { pool }),
    resume: t("zfsCheck.resumeTitle", { pool }),
  };
  const bodies: Record<Act, string> = {
    start: t("zfsCheck.startBody"),
    stop: t("zfsCheck.stopBody"),
    resume: t("zfsCheck.resumeBody", { percent }),
  };
  const confirms: Record<Act, string> = {
    start: t("zfsCheck.startConfirm"),
    stop: t("zfsCheck.stopConfirm"),
    resume: t("zfsCheck.resumeConfirm"),
  };

  return (
    <PageSection
      id={id}
      heading={t("zfsCheck.title")}
      icon={<Icon name="check-health" size={20} motion="none" />}
    >
      {/* The last check's words first (redesign-zfs 3.3). */}
      <LastCheck view={view} now={now} />
      {finished && scan.repaired !== null && !/^0B?$/.test(scan.repaired) ? (
        <p className="max-w-prose">
          {t("zfsCheck.repaired", { amount: scan.repaired })}
        </p>
      ) : null}
      {finished && scan.errors !== null && scan.errors > 0 ? (
        <p className="max-w-prose">
          {t("zfsCheck.unrepaired", { count: scan.errors })}
        </p>
      ) : null}
      {decision.allowed ? (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          {decision.action === "start" ? (
            <Button
              variant="neutral"
              aria-describedby={costId}
              onClick={(e) => start("start", e.currentTarget)}
            >
              {t("zfsCheck.start")}
            </Button>
          ) : null}
          {decision.action === "resume" ? (
            <Button
              variant="neutral"
              aria-describedby={costId}
              onClick={(e) => start("resume", e.currentTarget)}
            >
              {t("zfsCheck.resume")}
            </Button>
          ) : null}
          {decision.action !== "start" ? (
            <Button
              variant="neutral"
              onClick={(e) => start("stop", e.currentTarget)}
            >
              {t("zfsCheck.stop")}
            </Button>
          ) : null}
          {/* What a scrub costs, beside the button that starts one: the reader must see it then. */}
          {decision.action === "stop" ? null : (
            <p
              id={costId}
              className="max-w-prose min-w-0 flex-[1_1_16rem] text-sm text-muted-foreground"
            >
              {t("zfsCheck.cost")}
            </p>
          )}
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="neutral"
            disabled
            focusableWhenDisabled
            aria-describedby={reasonId}
          >
            {t("zfsCheck.start")}
          </Button>
          <p id={reasonId} className="max-w-prose">
            {reason()}
          </p>
        </div>
      )}
      <ZfsJobList
        page="scrubjobs"
        covers={(row) => scrubJobCovers(row, pool)}
        heading={t("zfsJobs.scrub.heading")}
        label={t("zfsJobs.scrub.label", { pool })}
        empty={t("zfsJobs.scrub.empty", { pool })}
        failed={t("zfsJobs.scrub.failed")}
        addWords={t("zfsJobs.scrub.add")}
        fallback={
          <p className="text-sm">
            <PluginPageLink plugin="zfs" page="scrubjobs" classic={SCRUB_JOBS}>
              {t("classicTask.scrubSchedules")}
            </PluginPageLink>
          </p>
        }
      />
      <CheckedDialog
        open={open !== null}
        onClose={() => setOpen(null)}
        phase={phase}
        checkingTitle=""
        checkingLabel=""
        title={open === null ? "" : titles[open]}
        description={open === null ? "" : bodies[open]}
        confirmLabel={open === null ? "" : confirms[open]}
        recheckingLabel={t("zfsCheck.checkingAgain")}
        runningLabel={open === null ? "" : confirms[open]}
        cancelLabel={t("zfsCheck.cancel")}
        closeLabel={t("zfsDevice.close")}
        error={
          error === null ? undefined : (
            <>
              <p className="text-critical-label">{error.text}</p>
              {isRpcError(error.cause) ? (
                <ServerMessage label={t("app.serverMessage")}>
                  {error.cause.message}
                </ServerMessage>
              ) : null}
            </>
          )
        }
        onConfirm={() => void confirm()}
        openerRef={openerRef}
      />
    </PageSection>
  );
}

function LastCheck({ view, now }: { view: PoolView; now: number }) {
  const { t } = useTranslation();
  const words = useZfsWords();
  if (view.reportRead === "loading") {
    return null;
  }
  const last = words.lastCheck(
    view.row,
    view.reportRead === "read" ? view.report : null,
    now,
  );
  return (
    <div className="flex max-w-prose flex-col gap-line">
      <p className="font-semibold">
        {/* "Not known" alone says nothing: it is named as the last check's. */}
        {last.main === t("zfsCheck.notKnown")
          ? `${t("zfsPool.fact.lastCheck")}: ${last.main}`
          : last.main}
        {last.date === null ? null : (
          <span className="font-normal text-muted-foreground">
            {" "}
            ({last.date})
          </span>
        )}
      </p>
      {last.age.kind === "overdue" ? (
        <p className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-sm">
          <StatusLabel status="warning">{t("zfsCheck.overdue")}</StatusLabel>
          <span className="text-muted-foreground">{t("zfs.checkAdvice")}</span>
        </p>
      ) : null}
      {last.age.kind === "never" ? (
        <p className="text-sm text-muted-foreground">{t("zfs.checkAdvice")}</p>
      ) : null}
    </div>
  );
}
