// SPDX-License-Identifier: GPL-3.0-or-later
// A plugin's graph page (plugin contracts, section 3, "Graphs"; UI-10, owner 2026-12-21):
// openmediavault's own graph pictures of the statistics it collects, read-only, one graph and one
// period at a time. The picture's address comes from the transport (graphImageAddress), from a name
// the checked index gives and a period of the fixed list; this page never builds it. "Read again"
// only asks for the same pictures again. When the statistics are off, the page says so and points
// to the Monitoring page, as the classic interface does.
import type { PluginIndexGraphConfig } from "@atrium-ui/react-api-omv/generated";
import {
  GRAPH_PERIODS,
  graphImageAddress,
  type GraphPeriod,
} from "@atrium-ui/react-api-omv/plugins";
import {
  Button,
  EmptyState,
  FactList,
  FactListItem,
  FactListLabel,
  FactListValue,
  InlineAlert,
  SegmentedChoice,
  Skeleton,
} from "@atrium-ui/react-ui-components";
import { Link } from "@tanstack/react-router";
import { ChartLine, RefreshCw } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { dateTimeFormat } from "../../format/dateTime.ts";
import { usePerfStats } from "../../hooks/useSystemReads.ts";
import type { PluginPlace } from "../../plugins/pluginIndex.ts";
import { textOf } from "../../plugins/template.ts";

/** Seconds since 1970, as the picture's `time` value: a new one reads the pictures again. */
const now = () => Math.floor(Date.now() / 1000);

export function PluginGraph({
  place,
  config,
}: {
  place: PluginPlace;
  config: PluginIndexGraphConfig;
}) {
  const { t } = useTranslation();
  const stats = usePerfStats();
  const [shown, setShown] = useState("0");
  const [period, setPeriod] = useState<GraphPeriod>("day");
  const [time, setTime] = useState(now);
  const graph = config.graphs[Number(shown)] ?? config.graphs[0];
  if (graph === undefined) {
    return null;
  }
  const graphName =
    textOf(graph.label, place.scope) || place.pageName || graph.name;
  const periodWords = t(`pluginPages.graph.over.${period}`);
  const address = graphImageAddress(graph.name, period, time);
  const readAt = dateTimeFormat({
    timeStyle: "medium",
  }).format(new Date(time * 1000));

  if (stats.data?.enable === false) {
    return (
      <InlineAlert
        tone="neutral"
        role="status"
        title={t("pluginPages.graph.off.title")}
        className="max-w-3xl"
      >
        <p className="m-0">
          {t("pluginPages.graph.off.text")}{" "}
          <Link to="/system/monitoring" className="text-action-label underline">
            {t("pluginPages.graph.off.link")}
          </Link>
        </p>
      </InlineAlert>
    );
  }

  return (
    <div className="flex max-w-6xl flex-col gap-group">
      <div className="flex flex-col gap-3">
        {config.graphs.length < 2 ? null : (
          <SegmentedChoice
            aria-label={t("pluginPages.graph.graphChoice", {
              page: place.pageName,
            })}
            value={shown}
            onValueChange={setShown}
            options={config.graphs.map((g, i) => ({
              value: String(i),
              label: textOf(g.label, place.scope) || g.name,
            }))}
          />
        )}
        <SegmentedChoice
          aria-label={t("pluginPages.graph.periodChoice")}
          value={period}
          onValueChange={setPeriod}
          options={GRAPH_PERIODS.map((p) => ({
            value: p,
            label: t(`pluginPages.graph.periods.${p}`),
          }))}
        />
      </div>
      <div className="grid grid-cols-1 items-start gap-group lg:grid-cols-[minmax(0,max-content)_minmax(16rem,22rem)] lg:justify-start lg:gap-x-12">
        <div className="min-w-0">
          {address === null ? (
            <NoGraph />
          ) : (
            <GraphPicture
              key={address}
              src={address}
              alt={t("pluginPages.graph.alt", {
                graph: graphName,
                period: periodWords,
              })}
            />
          )}
        </div>
        <div className="flex flex-col gap-group">
          <FactList>
            <FactListItem>
              <FactListLabel>
                {t("pluginPages.graph.facts.graph")}
              </FactListLabel>
              <FactListValue>{graphName}</FactListValue>
            </FactListItem>
            <FactListItem>
              <FactListLabel>
                {t("pluginPages.graph.facts.period")}
              </FactListLabel>
              <FactListValue>
                {t(`pluginPages.graph.last.${period}`)}
              </FactListValue>
            </FactListItem>
            <FactListItem>
              <FactListLabel>{t("pluginPages.graph.facts.read")}</FactListLabel>
              <FactListValue>
                <time dateTime={new Date(time * 1000).toISOString()}>
                  {readAt}
                </time>
              </FactListValue>
            </FactListItem>
          </FactList>
          <p className="m-0 text-sm text-muted-foreground">
            {t("pluginPages.graph.about")}
          </p>
          <div>
            <Button variant="neutral" onClick={() => setTime(now())}>
              <RefreshCw aria-hidden="true" className="size-4" />
              {t("pluginPages.graph.reload")}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * One graph picture: a placeholder of its size while it loads; "No graph yet" when it fails. Also a
 * dashboard item's picture (DashboardAddons.tsx).
 */
export function GraphPicture({ src, alt }: { src: string; alt: string }) {
  const [state, setState] = useState<"loading" | "shown" | "failed">("loading");
  if (state === "failed") {
    return <NoGraph />;
  }
  return (
    <div className="relative w-fit max-w-full overflow-hidden rounded-card">
      {state === "loading" ? (
        <Skeleton
          shape="block"
          className="absolute inset-0 h-auto w-auto"
          aria-hidden="true"
        />
      ) : null}
      <img
        src={src}
        alt={alt}
        decoding="async"
        onLoad={() => setState("shown")}
        onError={() => setState("failed")}
        className={`block h-auto max-w-full ${state === "loading" ? "min-h-48 min-w-72 opacity-0" : ""}`}
      />
    </div>
  );
}

function NoGraph() {
  const { t } = useTranslation();
  return (
    <EmptyState
      className="max-w-2xl"
      icon={<ChartLine aria-hidden="true" />}
      title={t("pluginPages.graph.none.title")}
    >
      {t("pluginPages.graph.none.text")}
    </EmptyState>
  );
}
