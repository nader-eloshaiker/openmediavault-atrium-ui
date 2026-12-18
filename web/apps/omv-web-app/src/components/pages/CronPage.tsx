// SPDX-License-Identifier: GPL-3.0-or-later
// System > Scheduled tasks (docs/design/redesign-system.md 13), for administrators: which commands the
// NAS runs by itself, when, and as whom. The status says how many tasks there are, how many are on,
// and how many run as root. Then one row per task: when it runs in words ("Every day at 03:00", "At
// every restart"), the command in code type (cut short; whole on the task's page), its tags, the
// account it runs as, and On or Off. The whole row opens the task. With none yet: one line and "Add a
// scheduled task".
//
// Reads Cron.getList (the user-defined kind only), the pending modules and the NAS's time zone.
// Opening it only reads (UI-4). A normal user who types the address gets the "only administrators"
// page, and nothing is called first. Commands and tags are the server's text, rendered as text (UI-2).
import type { CronJobStored } from "@atrium-ui/react-api-omv/generated";
import {
  buttonClass,
  EmptyState,
  ExternalLink,
  FlowPicture,
  Icon,
  List,
  ListRow,
  Page,
  PageHeader,
  PageSection,
  RowIcon,
  RowLink,
  Skeleton,
  StatusLabel,
} from "@atrium-ui/react-ui-components";
import { Link } from "@tanstack/react-router";
import { CalendarClock, Plus, Power, UserRound } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useCronWords } from "../../hooks/useCronWords.ts";
import { useSystemInformation } from "../../hooks/useSystemInformation.ts";
import { useCronJobs, useTimeSettings } from "../../hooks/useSystemReads.ts";
import { CLASSIC } from "../../navigation/navigation.ts";
import { pendingModules } from "../../pending/modules.ts";
import { useSession } from "../../session/sessionContext.ts";
import { useMemoryStore } from "../../shell/memoryStore.ts";
import {
  cronSummary,
  executionOf,
  readSchedule,
  runsAsRoot,
  tagsOf,
  taskName,
} from "../../system/cronModel.ts";
import { cronPending, systemSession } from "../../system/systemSession.ts";
import { PageTitle } from "../atoms/PageTitle.tsx";
import { ReadFailed } from "../molecules/ReadFailed.tsx";
import { ServiceAnswer } from "../molecules/ServiceAnswer.tsx";
import { AdminOnlyPage } from "./AdminOnlyPage.tsx";

export function CronPage() {
  const { t } = useTranslation();
  const session = useSession();
  if (session.status !== "signedIn") {
    return null;
  }
  if (session.role !== "admin") {
    return <AdminOnlyPage title={t("system.cron.title")} />;
  }
  return <Cron />;
}

function AddLink() {
  const { t } = useTranslation();
  return (
    <Link to="/system/cron/add" className={buttonClass({ variant: "primary" })}>
      <Plus aria-hidden="true" className="size-4" />
      {t("system.cron.add")}
    </Link>
  );
}

function Cron() {
  const { t } = useTranslation();
  const jobs = useCronJobs({ focus: true });
  const time = useTimeSettings();
  const info = useSystemInformation();
  const memory = useMemoryStore(systemSession);
  const modules = pendingModules(info.data?.dirtyModules);
  const pending = cronPending(memory, modules);
  const rows = jobs.data?.data;
  const summary = rows === undefined ? null : cronSummary(rows);
  const nas = info.data?.hostname ?? t("system.cron.picture.nas");

  let body;
  if (rows === undefined && jobs.isError) {
    body = (
      <ReadFailed
        error={jobs.error}
        onRetry={() => void jobs.refetch()}
        retrying={jobs.isFetching}
      >
        {t("system.cron.loadFailed")}
      </ReadFailed>
    );
  } else if (rows === undefined) {
    body = (
      <div aria-busy="true" className="flex max-w-4xl flex-col gap-5">
        <p role="status" className="sr-only">
          {t("system.cron.loading")}
        </p>
        {[0, 1, 2].map((i) => (
          <div key={i} aria-hidden="true" className="flex flex-col gap-2">
            <Skeleton className="w-56" />
            <Skeleton className="w-80 max-w-full" />
          </div>
        ))}
      </div>
    );
  } else if (rows.length === 0) {
    body = (
      <EmptyState
        className="max-w-4xl"
        icon={<CalendarClock />}
        title={t("system.cron.empty.title")}
        action={<AddLink />}
      >
        {t("system.cron.empty.text")}
      </EmptyState>
    );
  } else {
    body = (
      <div className="flex flex-col gap-group">
        <div>
          <AddLink />
        </div>
        <CronList rows={rows} nasZone={time.data?.timezone} />
      </div>
    );
  }

  return (
    <Page>
      <PageHeader
        title={<PageTitle>{t("system.cron.title")}</PageTitle>}
        about={t("system.cron.about")}
        aside={
          summary === null ? null : (
            <FlowPicture
              steps={[
                {
                  id: "schedule",
                  icon: <CalendarClock />,
                  name: t("system.cron.picture.schedule"),
                },
                {
                  id: "nas",
                  icon: <Icon name="nas" size={24} motion="none" />,
                  name: nas,
                  current: true,
                },
              ]}
              joins={[
                summary.on > 0
                  ? t("system.cron.picture.runs")
                  : t("system.cron.picture.off"),
              ]}
              live={summary.on > 0}
              size="compact"
              label={t(
                summary.on > 0
                  ? "system.cron.picture.labelOn"
                  : "system.cron.picture.labelOff",
                { nas },
              )}
            />
          )
        }
      >
        {summary === null ? null : (
          <ServiceAnswer
            status={summary.on > 0 ? "ok" : "disabled"}
            word={
              summary.count === 0
                ? t("system.cron.answer.none")
                : t("system.cron.answer.count", { count: summary.count })
            }
            pending={pending}
            after={
              summary.asRoot > 0 ? (
                <p className="text-sm text-muted-foreground">
                  {t("system.cron.answer.asRoot", { count: summary.asRoot })}
                </p>
              ) : undefined
            }
          >
            {summary.count === 0
              ? null
              : t("system.cron.answer.on", { count: summary.on })}
          </ServiceAnswer>
        )}
      </PageHeader>
      <PageSection>{body}</PageSection>
      <footer className="text-sm text-muted-foreground">
        <ExternalLink href={CLASSIC.cron} newTabLabel={t("app.newTab")}>
          {t("system.cron.classicLink")}
        </ExternalLink>
      </footer>
    </Page>
  );
}

function CronList({
  rows,
  nasZone,
}: {
  rows: readonly CronJobStored[];
  nasZone: string | undefined;
}) {
  const { t } = useTranslation();
  const words = useCronWords(nasZone);
  return (
    <List aria-label={t("system.cron.list")} className="max-w-4xl">
      {rows.map((job) => {
        const execution = executionOf(job.execution);
        const tags = tagsOf(job.comment);
        const root = runsAsRoot(job.username);
        return (
          <ListRow key={job.uuid} className="flex-wrap gap-y-2">
            <RowIcon>
              {execution === "reboot" ? <Power /> : <CalendarClock />}
            </RowIcon>
            <span className="flex min-w-0 flex-[1_1_16rem] flex-col gap-1">
              <RowLink
                render={
                  <Link to="/system/cron/$uuid" params={{ uuid: job.uuid }} />
                }
              >
                {words.when(execution, readSchedule(job))}
                <span className="sr-only">
                  {", "}
                  {taskName(job, t("system.cron.task"))}
                </span>
              </RowLink>
              <code
                className="block truncate font-mono text-sm text-foreground"
                dir="ltr"
              >
                {job.command}
              </code>
              {tags.length > 0 ? (
                <span className="text-sm text-muted-foreground">
                  <bdi dir="auto">{tags.join(", ")}</bdi>
                </span>
              ) : null}
            </span>
            <span className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-1 text-sm">
              <span
                className={
                  root
                    ? "inline-flex items-center gap-1 font-medium text-foreground"
                    : "inline-flex items-center gap-1 text-muted-foreground"
                }
              >
                <UserRound aria-hidden="true" className="size-4" />
                {t("system.cron.row.as", { user: job.username })}
              </span>
              <StatusLabel status={job.enable ? "ok" : "disabled"}>
                {job.enable
                  ? t("system.cron.row.on")
                  : t("system.cron.row.off")}
              </StatusLabel>
            </span>
          </ListRow>
        );
      })}
    </List>
  );
}
