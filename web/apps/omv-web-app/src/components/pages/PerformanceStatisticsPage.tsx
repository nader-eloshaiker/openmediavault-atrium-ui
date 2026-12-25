// SPDX-License-Identifier: GPL-3.0-or-later
// Diagnostics > Performance statistics (slice 24; UI-10, third exception, owner 2026-12-25), for
// administrators: openmediavault's own graph pictures of the statistics it collects, as the classic
// interface shows them. Six static routes, one per tab (UI-4), linked by PageTabs. A tab shows one
// graph for one period at a time, the picture large and its facts beside it; the Network and File
// systems tabs first choose the interface or the file system, from OMV's own list reads. The
// picture's address comes from the transport (graphImageAddress), from a graph name of perfGraphs.ts
// and a period of the fixed list; this page never builds it, and a name the transport refuses shows a
// note with no picture. "Redraw graphs" runs Rrd.generate as a task, then reads every picture again.
// When the statistics are off, the page says so and points to Monitoring, and shows no graph.
import {
  GRAPH_PERIODS,
  graphImageAddress,
  type GraphPeriod,
} from "@atrium-ui/react-api-omv/plugins";
import { isRpcError } from "@atrium-ui/react-api-omv/transport";
import {
  Button,
  EmptyState,
  FactList,
  FactListItem,
  FactListLabel,
  FactListValue,
  InlineAlert,
  Page,
  PageHeader,
  PageSection,
  PageTab,
  PageTabs,
  SegmentedChoice,
  ServerMessage,
  Skeleton,
} from "@atrium-ui/react-ui-components";
import { Link } from "@tanstack/react-router";
import { ChartLine, RefreshCw } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useMountedWithRoot } from "../../hooks/useFsReads.ts";
import { useFsWords } from "../../hooks/useFsWords.ts";
import { useStoredInterfaces } from "../../hooks/useNetworkReads.ts";
import { usePerfGraphRedraw } from "../../hooks/usePerfGraphRedraw.ts";
import { usePerfStats } from "../../hooks/useSystemReads.ts";
import {
  fileSystemGraphs,
  FIXED_GRAPHS,
  interfaceGraphs,
  isFixedTab,
  PERF_TABS,
  shownItem,
  type ItemGraph,
  type PerfTab,
} from "../../perfStats/perfGraphs.ts";
import { perfStatsSession } from "../../perfStats/perfStatsSession.ts";
import { useSession } from "../../session/sessionContext.ts";
import { useMemoryStore } from "../../shell/memoryStore.ts";
import { useShowTask } from "../../shell/taskDialog.ts";
import { PageTitle } from "../atoms/PageTitle.tsx";
import { ReadFailed } from "../molecules/ReadFailed.tsx";
import { GraphPicture } from "../organisms/PluginGraph.tsx";
import { AdminOnlyPage } from "./AdminOnlyPage.tsx";

const TAB_ROUTE = {
  cpu: "/diagnostics/performance-statistics/cpu",
  load: "/diagnostics/performance-statistics/load",
  memory: "/diagnostics/performance-statistics/memory",
  "network-interfaces":
    "/diagnostics/performance-statistics/network-interfaces",
  df: "/diagnostics/performance-statistics/df",
  uptime: "/diagnostics/performance-statistics/uptime",
} as const satisfies Record<PerfTab, string>;

const routerLinkClass =
  "rounded-sm text-link underline underline-offset-2 hover:no-underline";

/** Seconds since 1970, as the picture's `time` value: a new one reads the pictures again. */
const now = () => Math.floor(Date.now() / 1000);

export function PerformanceStatisticsPage({ tab }: { tab: PerfTab }) {
  const { t } = useTranslation();
  const session = useSession();
  if (session.status !== "signedIn") {
    return null;
  }
  if (session.role !== "admin") {
    return <AdminOnlyPage title={t("perfStats.title")} />;
  }
  return <PerfStats tab={tab} />;
}

/** The six tabs, each a route's page. */
export const CpuGraphsPage = () => <PerformanceStatisticsPage tab="cpu" />;
export const LoadGraphsPage = () => <PerformanceStatisticsPage tab="load" />;
export const MemoryGraphsPage = () => (
  <PerformanceStatisticsPage tab="memory" />
);
export const NetworkGraphsPage = () => (
  <PerformanceStatisticsPage tab="network-interfaces" />
);
export const FileSystemsGraphsPage = () => (
  <PerformanceStatisticsPage tab="df" />
);
export const UptimeGraphsPage = () => (
  <PerformanceStatisticsPage tab="uptime" />
);

function PerfStats({ tab }: { tab: PerfTab }) {
  const { t } = useTranslation();
  const stats = usePerfStats();
  const redraw = usePerfGraphRedraw();
  const { redrawnAt } = useMemoryStore(perfStatsSession);
  // The pictures are read when the tab opens, and again after a redraw ends.
  const [openedAt] = useState(now);
  const time = Math.max(openedAt, redrawnAt ?? 0);
  const on = stats.data?.enable === true;
  const tabName = t(`perfStats.tab.${tab}`);

  let content;
  if (stats.data === undefined && stats.isError) {
    content = (
      <ReadFailed
        error={stats.error}
        onRetry={() => void stats.refetch()}
        retrying={stats.isFetching}
      >
        {t("perfStats.readFailed")}
      </ReadFailed>
    );
  } else if (stats.data === undefined) {
    content = (
      <div aria-busy="true" className="flex flex-col gap-group">
        <p role="status" className="sr-only">
          {t("perfStats.reading")}
        </p>
        <Skeleton shape="block" className="h-8 w-80 max-w-full" />
        <Skeleton shape="block" className="h-64 w-150 max-w-full" />
      </div>
    );
  } else if (!on) {
    content = (
      <InlineAlert
        tone="neutral"
        role="status"
        title={t("perfStats.off.title")}
        className="max-w-3xl"
      >
        <p className="m-0">
          {t("perfStats.off.text")}{" "}
          <Link to="/system/monitoring" className={routerLinkClass}>
            {t("perfStats.off.link")}
          </Link>
        </p>
      </InlineAlert>
    );
  } else {
    content = (
      <PageSection
        heading={t(`perfStats.heading.${tab}`)}
        lead={t(`perfStats.what.${tab}`)}
        leadVisible
      >
        {isFixedTab(tab) ? (
          <GraphView
            graph={{
              graph: FIXED_GRAPHS[tab],
              label: t(`perfStats.heading.${tab}`),
            }}
            time={time}
          />
        ) : tab === "network-interfaces" ? (
          <InterfaceGraphs time={time} />
        ) : (
          <FileSystemGraphs time={time} />
        )}
      </PageSection>
    );
  }

  return (
    <Page>
      <PageHeader
        title={
          <PageTitle
            documentTitle={t("perfStats.documentTitle", { tab: tabName })}
          >
            {t("perfStats.title")}
          </PageTitle>
        }
      >
        <PageTabs aria-label={t("perfStats.tabs")}>
          {PERF_TABS.map((each) => (
            <PageTab
              key={each}
              current={each === tab}
              render={<Link to={TAB_ROUTE[each]} />}
            >
              {t(`perfStats.tab.${each}`)}
            </PageTab>
          ))}
        </PageTabs>
        {on ? <RedrawLine redraw={redraw} redrawnAt={redrawnAt} /> : null}
      </PageHeader>
      {content}
    </Page>
  );
}

/** What the page says about when the graphs are drawn, and "Redraw graphs" with its outcome. */
function RedrawLine({
  redraw,
  redrawnAt,
}: {
  redraw: ReturnType<typeof usePerfGraphRedraw>;
  redrawnAt: number | null;
}) {
  const { t, i18n } = useTranslation();
  const showTask = useShowTask();
  const { task, running } = redraw;
  const failed = task?.state === "failed";
  const drawnWords =
    task?.state === "done" && redrawnAt !== null
      ? t("perfStats.redraw.done", {
          time: new Intl.DateTimeFormat(i18n.language, {
            timeStyle: "short",
          }).format(new Date(redrawnAt * 1000)),
        })
      : null;
  return (
    <div className="flex max-w-3xl flex-col gap-group">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <p className="m-0 max-w-prose">{t("perfStats.about")}</p>
        <Button
          variant="neutral"
          loading={running}
          onClick={redraw.start}
          className="shrink-0"
        >
          {running ? null : <RefreshCw aria-hidden="true" className="size-4" />}
          {running
            ? t("perfStats.redraw.running")
            : t("perfStats.redraw.label")}
        </Button>
      </div>
      <p
        role="status"
        className="m-0 text-sm text-muted-foreground empty:hidden"
      >
        {drawnWords}
      </p>
      {failed && task !== undefined ? (
        <InlineAlert tone="critical" title={t("perfStats.redraw.failed")}>
          <div className="flex flex-col items-start gap-pair">
            {isRpcError(task.error) ? (
              <ServerMessage label={t("app.serverMessage")}>
                {task.error.message}
              </ServerMessage>
            ) : null}
            <Button
              variant="neutral"
              size="sm"
              onClick={() => showTask(task.id)}
            >
              {t("perfStats.redraw.output")}
            </Button>
          </div>
        </InlineAlert>
      ) : null}
    </div>
  );
}

/** The Network tab: one graph per configured interface, from Network.getInterfaceList. */
function InterfaceGraphs({ time }: { time: number }) {
  const list = useStoredInterfaces({ focus: false });
  const items =
    list.data === undefined ? undefined : interfaceGraphs(list.data.data);
  return (
    <ItemGraphs
      tab="network-interfaces"
      items={items}
      failed={list.isError}
      error={list.error}
      retrying={list.isFetching}
      onRetry={() => void list.refetch()}
      emptyLink="/network/interfaces"
      time={time}
    />
  );
}

/** The File systems tab: one graph per mounted file system, the system drive first. */
function FileSystemGraphs({ time }: { time: number }) {
  const { t } = useTranslation();
  const words = useFsWords();
  const list = useMountedWithRoot();
  const items =
    list.data === undefined
      ? undefined
      : fileSystemGraphs(list.data, (row) =>
          row.mountpoint === "/" ? t("perfStats.system") : words.nameText(row),
        );
  return (
    <ItemGraphs
      tab="df"
      items={items}
      failed={list.isError}
      error={list.error}
      retrying={list.isFetching}
      onRetry={() => void list.refetch()}
      emptyLink="/storage/filesystems"
      time={time}
    />
  );
}

function ItemGraphs({
  tab,
  items,
  failed,
  error,
  retrying,
  onRetry,
  emptyLink,
  time,
}: {
  tab: "network-interfaces" | "df";
  /** Undefined while the list is not read. */
  items: ItemGraph[] | undefined;
  failed: boolean;
  error: unknown;
  retrying: boolean;
  onRetry: () => void;
  emptyLink: "/network/interfaces" | "/storage/filesystems";
  time: number;
}) {
  const { t } = useTranslation();
  const { chosen } = useMemoryStore(perfStatsSession);
  if (items === undefined && failed) {
    return (
      <ReadFailed error={error} onRetry={onRetry} retrying={retrying}>
        {t(`perfStats.list.failed.${tab}`)}
      </ReadFailed>
    );
  }
  if (items === undefined) {
    return (
      <div aria-busy="true" className="flex flex-col gap-group">
        <p role="status" className="sr-only">
          {t(`perfStats.list.reading.${tab}`)}
        </p>
        <Skeleton shape="block" className="h-8 w-64 max-w-full" />
        <Skeleton shape="block" className="h-64 w-150 max-w-full" />
      </div>
    );
  }
  if (items.length === 0) {
    return (
      <EmptyState
        drawing="list"
        action={
          <Link to={emptyLink} className={routerLinkClass}>
            {t(`perfStats.list.emptyLink.${tab}`)}
          </Link>
        }
      >
        {t(`perfStats.list.empty.${tab}`)}
      </EmptyState>
    );
  }
  const shown = shownItem(items, chosen[tab]) ?? items[0];
  if (shown === undefined) {
    return null;
  }
  return (
    <GraphView
      graph={shown}
      time={time}
      itemFact={t(`perfStats.choice.${tab}`)}
      choice={
        items.length < 2 ? undefined : (
          <SegmentedChoice
            aria-label={t(`perfStats.choice.${tab}`)}
            value={shown.graph}
            onValueChange={(graph) =>
              perfStatsSession.set((s) => ({
                chosen: { ...s.chosen, [tab]: graph },
              }))
            }
            options={items.map((item) => ({
              value: item.graph,
              label: <span dir="auto">{item.label}</span>,
            }))}
          />
        )
      }
    />
  );
}

/** One graph: the choices, then the picture for the chosen period with its facts beside it. */
function GraphView({
  graph,
  time,
  choice,
  itemFact,
}: {
  graph: ItemGraph;
  time: number;
  /** On the tabs with a graph per item, the label of the item's fact: "Interface", "File system". */
  itemFact?: string;
  /** The interface or file system choice, on the tabs that have one. */
  choice?: ReactNode;
}) {
  const { t, i18n } = useTranslation();
  const { period } = useMemoryStore(perfStatsSession);
  const address = graphImageAddress(graph.graph, period, time);
  const readAt = new Intl.DateTimeFormat(i18n.language, {
    timeStyle: "medium",
  }).format(new Date(time * 1000));
  return (
    <div className="flex flex-col gap-group">
      <div className="flex flex-col gap-3">
        {choice}
        <SegmentedChoice
          aria-label={t("pluginPages.graph.periodChoice")}
          value={period}
          onValueChange={(next: GraphPeriod) =>
            perfStatsSession.set({ period: next })
          }
          options={GRAPH_PERIODS.map((p) => ({
            value: p,
            label: t(`pluginPages.graph.periods.${p}`),
          }))}
        />
      </div>
      <div className="grid grid-cols-1 items-start gap-group lg:grid-cols-[minmax(0,max-content)_minmax(14rem,20rem)] lg:justify-start lg:gap-x-12">
        <div className="min-w-0">
          {address === null ? (
            <EmptyState
              className="max-w-2xl"
              icon={<ChartLine aria-hidden="true" />}
              title={t("perfStats.noAddress.title")}
            >
              {t("perfStats.noAddress.text", { name: graph.label })}
            </EmptyState>
          ) : (
            <GraphPicture
              key={address}
              src={address}
              alt={t("pluginPages.graph.alt", {
                graph: graph.label,
                period: t(`pluginPages.graph.over.${period}`),
              })}
            />
          )}
        </div>
        <FactList>
          {itemFact === undefined ? null : (
            <FactListItem>
              <FactListLabel>{itemFact}</FactListLabel>
              <FactListValue>
                <span dir="auto">{graph.label}</span>
              </FactListValue>
            </FactListItem>
          )}
          {graph.mountpoint === undefined ? null : (
            <FactListItem>
              <FactListLabel>{t("perfStats.facts.mountpoint")}</FactListLabel>
              <FactListValue>
                <span className="font-mono break-all" dir="ltr">
                  {graph.mountpoint}
                </span>
              </FactListValue>
            </FactListItem>
          )}
          <FactListItem>
            <FactListLabel>{t("perfStats.facts.period")}</FactListLabel>
            <FactListValue>
              {t(`pluginPages.graph.last.${period}`)}
            </FactListValue>
          </FactListItem>
          <FactListItem>
            <FactListLabel>{t("perfStats.facts.read")}</FactListLabel>
            <FactListValue>
              <time dateTime={new Date(time * 1000).toISOString()}>
                {readAt}
              </time>
            </FactListValue>
          </FactListItem>
        </FactList>
      </div>
    </div>
  );
}
