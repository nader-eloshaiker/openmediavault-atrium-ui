// SPDX-License-Identifier: GPL-3.0-or-later
// The dashboard's Add-ons area (plugin contracts, section 3.7; journal 2026-12-23): one card per
// plugin with the plugin's dashboard items the person turned on, in their order, and the notice of
// new items. Each item reads its call by the plugin's id and the index's call key (the transport
// checks it against the index); a gauge, its neighbours and the tiles that read one call share one
// read. A read with a reload period is a background read (UI-14); a picture is read once a visit,
// since a picture read keeps the session in use. Every text is plain text (UI-2).
import type {
  PluginIndexDashboardGauge,
  PluginIndexDashboardGraph,
  PluginIndexDashboardItem,
  PluginIndexDashboardTable,
  PluginIndexDashboardTiles,
  PluginIndexDashboardValue,
  PluginIndexPlugin,
} from "@atrium-ui/react-api-omv/generated";
import {
  graphImageAddress,
  pluginReadQuery,
  usePluginRead,
} from "@atrium-ui/react-api-omv/plugins";
import { isRpcError } from "@atrium-ui/react-api-omv/transport";
import {
  AreaTile,
  Button,
  CapacityRing,
  EmptyState,
  Panel,
  Skeleton,
  StatusLabel,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@atrium-ui/react-ui-components";
import { useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { LayoutGrid, PackagePlus, Puzzle } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { PluginOffer } from "../../dashboard/boardModel.ts";
import {
  callParams,
  gaugeReading,
  MOST_ROWS,
  shortTitle,
  storeReadParams,
  tableRowsOf,
  tilesOf,
  valueReading,
  type Tile,
} from "../../dashboard/itemModel.ts";
import { usePerfStats } from "../../hooks/useSystemReads.ts";
import { keyed } from "../../plugins/keyed.ts";
import { PluginIcon } from "../../plugins/pluginIcons.tsx";
import { primaryEntry } from "../../plugins/pluginIndex.ts";
import { shownColumns } from "../../plugins/tableModel.ts";
import { PluginCell } from "../molecules/PluginCell.tsx";
import { GraphPicture } from "./PluginGraph.tsx";

/** The chooser's address. */
const CHOOSER = "/account/dashboard";

const listOf = (names: readonly string[], language: string) =>
  new Intl.ListFormat(language, { type: "conjunction" }).format(names);

/**
 * The notice of new items: the plugins that offer items the person has not been shown, a link to
 * the chooser, and "Dismiss", which stores them as shown.
 */
export function NewDashboardItems({
  offers,
  dismissing,
  failed,
  onDismiss,
}: {
  offers: readonly PluginOffer[];
  dismissing: boolean;
  failed: boolean;
  onDismiss: () => void;
}) {
  const { t, i18n } = useTranslation();
  const titleId = useId();
  const names = listOf(
    offers.map((o) => o.title),
    i18n.language,
  );
  return (
    <section
      aria-labelledby={titleId}
      data-new-items=""
      className="flex flex-col gap-3 rounded-card border border-border-control surface-raised px-4 py-3.5 sm:flex-row sm:items-center sm:gap-5 sm:px-5"
    >
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <PackagePlus
          aria-hidden="true"
          className="mt-0.5 size-5 shrink-0 text-action-label"
        />
        <div className="flex min-w-0 flex-col gap-1">
          <h2 id={titleId} className="text-body font-semibold text-foreground">
            {t("dashboard.addons.new.title", { names })}
          </h2>
          <p className="text-body text-muted-foreground">
            {t("dashboard.addons.new.text", { count: offers.length })}
          </p>
          {failed ? (
            <p role="alert" className="text-body text-critical-label">
              {t("dashboard.addons.saveFailed")}
            </p>
          ) : null}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 ps-8 sm:ps-0">
        <Button variant="primary" size="sm" render={<Link to={CHOOSER} />}>
          {t("dashboard.addons.choose")}
        </Button>
        <Button
          variant="plain"
          size="sm"
          loading={dismissing}
          aria-label={t("dashboard.addons.new.dismissName")}
          onClick={onDismiss}
        >
          {t("dashboard.addons.new.dismiss")}
        </Button>
      </div>
    </section>
  );
}

/** The Add-ons area: a card per plugin with items turned on, or how to turn some on. */
export function DashboardAddons({
  cards,
}: {
  cards: readonly {
    offer: PluginOffer;
    items: readonly PluginIndexDashboardItem[];
  }[];
}) {
  const { t } = useTranslation();
  const titleId = useId();
  return (
    <section
      aria-labelledby={titleId}
      data-addons=""
      className="flex min-w-0 flex-col gap-(--density-gutter)"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <div className="flex min-w-0 items-center gap-2">
          <AreaTile size="section" area="services">
            <Puzzle />
          </AreaTile>
          <h2 id={titleId} className="text-section text-foreground">
            {t("dashboard.addons.title")}
          </h2>
        </div>
        <Button
          variant="plain"
          size="sm"
          className="-me-2.5"
          render={<Link to={CHOOSER} />}
        >
          <LayoutGrid aria-hidden="true" />
          {t("dashboard.addons.choose")}
        </Button>
      </div>
      {cards.length === 0 ? (
        <EmptyState
          className="items-start py-2 text-start"
          icon={<PackagePlus aria-hidden="true" />}
          title={t("dashboard.addons.none.title")}
        >
          {t("dashboard.addons.none.text")}
        </EmptyState>
      ) : (
        <div className="grid grid-cols-1 items-start gap-(--density-gutter) @min-[60rem]/page:grid-cols-2">
          {cards.map((card) => (
            <PluginCard
              key={card.offer.plugin.id}
              offer={card.offer}
              items={card.items}
            />
          ))}
        </div>
      )}
    </section>
  );
}

/** Runs of gauges side by side; any other item on a line of its own. */
function runsOf(items: readonly PluginIndexDashboardItem[]) {
  const runs: PluginIndexDashboardItem[][] = [];
  for (const item of items) {
    const last = runs.at(-1);
    if (item.kind === "gauge" && last?.[0]?.kind === "gauge") {
      last.push(item);
    } else {
      runs.push([item]);
    }
  }
  return runs;
}

function PluginCard({
  offer,
  items,
}: {
  offer: PluginOffer;
  items: readonly PluginIndexDashboardItem[];
}) {
  const { t } = useTranslation();
  const home = primaryEntry(offer.plugin);
  // A table or a graph needs the row's width: in half of it a table stacks and a picture shrinks.
  const wide = items.some((i) => i.kind === "table" || i.kind === "graph");
  const opens =
    home?.page !== null &&
    home?.page !== undefined &&
    offer.plugin.pages.some((p) => p.slug === home.page && p.opensHere);
  return (
    <Panel
      data-area={home?.group ?? "services"}
      data-wide={wide || undefined}
      data-plugin-card={offer.plugin.id}
      headingLevel={3}
      title={<bdi dir="auto">{offer.title}</bdi>}
      icon={<PluginIcon name={home?.icon} group={home?.group ?? null} />}
      className={
        wide
          ? "flex min-w-0 flex-col @min-[60rem]/page:col-span-2"
          : "flex min-w-0 flex-col"
      }
    >
      <div className="flex min-w-0 flex-col gap-group">
        {runsOf(items).map((run) =>
          run[0]?.kind === "gauge" ? (
            <div
              key={run[0].id}
              className="grid grid-cols-[repeat(auto-fill,minmax(12.5rem,1fr))] gap-x-6 gap-y-4"
            >
              {run.map((item) => (
                <GaugeItem
                  key={item.id}
                  plugin={offer.plugin}
                  title={shortTitle(item.title, offer.title)}
                  item={item}
                  config={item.config as PluginIndexDashboardGauge}
                />
              ))}
            </div>
          ) : run[0] === undefined ? null : (
            <ItemBlock
              key={run[0].id}
              plugin={offer.plugin}
              title={shortTitle(run[0].title, offer.title)}
              item={run[0]}
            />
          ),
        )}
      </div>
      {opens && home?.page ? (
        <p className="mt-group">
          <Button
            variant="plain"
            size="sm"
            className="-ms-2.5"
            render={
              <Link
                to="/add-ons/$plugin/$page"
                params={{ plugin: offer.plugin.id, page: home.page }}
              />
            }
          >
            {t("dashboard.addons.open", { plugin: offer.title })}
          </Button>
        </p>
      ) : null}
    </Panel>
  );
}

/** One item that is not a gauge: its name over what it shows. */
function ItemBlock({
  plugin,
  title,
  item,
}: {
  plugin: PluginIndexPlugin;
  title: string;
  item: PluginIndexDashboardItem;
}) {
  const id = useId();
  let body: ReactNode;
  switch (item.kind) {
    case "table":
      body = (
        <TableItem
          plugin={plugin}
          item={item}
          title={title}
          config={item.config as PluginIndexDashboardTable}
        />
      );
      break;
    case "tiles":
      body = (
        <TilesItem
          plugin={plugin}
          item={item}
          config={item.config as PluginIndexDashboardTiles}
        />
      );
      break;
    case "value":
      body = (
        <ValueItem
          plugin={plugin}
          item={item}
          config={item.config as PluginIndexDashboardValue}
        />
      );
      break;
    case "graph":
      body = (
        <GraphItem
          title={title}
          config={item.config as PluginIndexDashboardGraph}
        />
      );
      break;
    default:
      body = null;
  }
  return (
    <section
      aria-labelledby={id}
      data-item={item.id}
      className="flex min-w-0 flex-col gap-2.5"
    >
      <h4 id={id} className="text-body font-semibold text-foreground">
        <bdi dir="auto">{title}</bdi>
      </h4>
      {body}
    </section>
  );
}

/** The read an item makes, with its reload period as a background read. */
function useItemRead(
  plugin: PluginIndexPlugin,
  item: PluginIndexDashboardItem,
  call: string,
  params: unknown,
) {
  const queryClient = useQueryClient();
  const query = usePluginRead(plugin.id, call, params, {
    ...(item.reloadSeconds > 0
      ? { refetchInterval: item.reloadSeconds * 1000 }
      : {}),
    focus: false,
  });
  // "Try again" is a foreground read (it is the person's own action).
  const retry = () => {
    queryClient
      .fetchQuery({ ...pluginReadQuery(plugin.id, call, params), staleTime: 0 })
      .catch(() => undefined);
  };
  return { query, retry };
}

/** What an item says when its read failed: the server's message as text, and "Try again". */
function ReadFailed({
  error,
  retrying,
  onRetry,
}: {
  error: unknown;
  retrying: boolean;
  onRetry: () => void;
}) {
  const { t } = useTranslation();
  return (
    <EmptyState
      variant="error"
      className="items-start py-1 text-start"
      serverMessage={
        isRpcError(error)
          ? { label: t("app.serverMessage"), text: error.message }
          : undefined
      }
      action={
        <Button
          variant="neutral"
          size="sm"
          loading={retrying}
          onClick={onRetry}
        >
          {t("common.tryAgain")}
        </Button>
      }
    >
      {t("dashboard.addons.readFailed")}
    </EmptyState>
  );
}

function GaugeItem({
  plugin,
  item,
  title,
  config,
}: {
  plugin: PluginIndexPlugin;
  item: PluginIndexDashboardItem;
  title: string;
  config: PluginIndexDashboardGauge;
}) {
  const { t } = useTranslation();
  const { query, retry } = useItemRead(
    plugin,
    item,
    config.call,
    callParams(config),
  );
  if (query.data === undefined && query.isError) {
    return (
      <div data-item={item.id} className="flex flex-col gap-1">
        <p className="font-semibold text-foreground">
          <bdi dir="auto">{title}</bdi>
        </p>
        <ReadFailed
          error={query.error}
          retrying={query.isFetching}
          onRetry={retry}
        />
      </div>
    );
  }
  if (query.data === undefined) {
    return (
      <div data-item={item.id} className="flex items-center gap-4">
        <Skeleton shape="block" className="size-14 shrink-0 rounded-full" />
        <div className="flex flex-col gap-1.5">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-3.5 w-16" />
        </div>
      </div>
    );
  }
  const reading = gaugeReading(config, query.data);
  const words = reading.main.figure || t("dashboard.addons.noReading");
  return (
    <CapacityRing
      data-item={item.id}
      size="sm"
      label={<bdi dir="auto">{title}</bdi>}
      value={reading.level}
      max={reading.span}
      valueText={words}
      figure={reading.main.figure}
    >
      {reading.others.length === 0
        ? null
        : reading.others
            .map((part) =>
              t("dashboard.addons.part", {
                label: part.label,
                figure: part.figure || t("dashboard.addons.noReading"),
              }),
            )
            .join(" · ")}
    </CapacityRing>
  );
}

function TableItem({
  plugin,
  item,
  title,
  config,
}: {
  plugin: PluginIndexPlugin;
  item: PluginIndexDashboardItem;
  title: string;
  config: PluginIndexDashboardTable;
}) {
  const { t } = useTranslation();
  const key = config.store.call ?? "";
  const { query, retry } = useItemRead(
    plugin,
    item,
    key,
    storeReadParams(config, plugin.calls[key]),
  );
  if (query.data === undefined && query.isError) {
    return (
      <ReadFailed
        error={query.error}
        retrying={query.isFetching}
        onRetry={retry}
      />
    );
  }
  if (query.data === undefined) {
    return <Skeleton shape="block" className="h-28 w-full" />;
  }
  const rows = tableRowsOf(config, query.data) ?? [];
  if (rows.length === 0) {
    return (
      <p className="text-body text-muted-foreground">
        {t("dashboard.addons.empty")}
      </p>
    );
  }
  const columns = keyed(
    shownColumns({
      columns: config.columns,
    } as Parameters<typeof shownColumns>[0]),
    (c) => `${c.prop}:${typeof c.name === "string" ? c.name : ""}`,
  );
  const shown = keyed(rows.slice(0, MOST_ROWS), (row) => JSON.stringify(row));
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <Table aria-label={title}>
        <TableHeader>
          <TableRow>
            {columns.map(({ item: c, key }) => (
              <TableHead key={key}>
                <bdi dir="auto">{typeof c.name === "string" ? c.name : ""}</bdi>
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {shown.map(({ item: row, key: rowKey }) => (
            <TableRow key={rowKey}>
              {columns.map(({ item: c, key }, i) => (
                <TableCell
                  key={key}
                  narrow={i === 0 ? "title" : "line"}
                  label={typeof c.name === "string" ? c.name : undefined}
                >
                  <PluginCell column={c} row={row} />
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {rows.length > shown.length ? (
        <p className="text-caption text-muted-foreground">
          {t("dashboard.addons.moreRows", {
            count: rows.length - shown.length,
          })}
        </p>
      ) : null}
    </div>
  );
}

const TILE_STATUS = {
  ok: "ok",
  warning: "warning",
  critical: "critical",
} as const;

function TileView({ tile }: { tile: Tile }) {
  return (
    <li className="flex min-w-0 flex-col gap-1 rounded-control bg-muted px-3 py-2.5">
      {tile.caption === null ? null : (
        <span className="text-caption text-muted-foreground">
          <bdi dir="auto">{tile.caption}</bdi>
        </span>
      )}
      {keyed(tile.lines, (line) => line).map(({ item: line, key }, i) => (
        <span
          key={key}
          className={
            i === 0
              ? "text-body font-semibold break-words text-foreground tabular-nums"
              : "text-sm break-words text-muted-foreground"
          }
        >
          <bdi dir="auto">{line}</bdi>
        </span>
      ))}
      {tile.state === null ? null : (
        <StatusLabel status={TILE_STATUS[tile.state.tone]}>
          {tile.state.words}
        </StatusLabel>
      )}
    </li>
  );
}

function TilesItem({
  plugin,
  item,
  config,
}: {
  plugin: PluginIndexPlugin;
  item: PluginIndexDashboardItem;
  config: PluginIndexDashboardTiles;
}) {
  const { t } = useTranslation();
  const key = config.store.call ?? "";
  const { query, retry } = useItemRead(
    plugin,
    item,
    key,
    storeReadParams(config, plugin.calls[key]),
  );
  if (query.data === undefined && query.isError) {
    return (
      <ReadFailed
        error={query.error}
        retrying={query.isFetching}
        onRetry={retry}
      />
    );
  }
  if (query.data === undefined) {
    return (
      <div className="grid grid-cols-[repeat(auto-fill,minmax(8rem,1fr))] gap-2">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} shape="block" className="h-16" />
        ))}
      </div>
    );
  }
  const tiles = tilesOf(config, query.data) ?? [];
  if (tiles.length === 0) {
    return (
      <p className="text-body text-muted-foreground">
        {config.emptyText === null || config.emptyText === undefined
          ? t("dashboard.addons.empty")
          : typeof config.emptyText === "string"
            ? config.emptyText
            : t("dashboard.addons.empty")}
      </p>
    );
  }
  const shown = tiles.slice(0, MOST_ROWS * 2);
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(8rem,1fr))] gap-2">
        {shown.map((tile) => (
          <TileView key={tile.key} tile={tile} />
        ))}
      </ul>
      {tiles.length > shown.length ? (
        <p className="text-caption text-muted-foreground">
          {t("dashboard.addons.moreTiles", {
            count: tiles.length - shown.length,
          })}
        </p>
      ) : null}
    </div>
  );
}

function ValueItem({
  plugin,
  item,
  config,
}: {
  plugin: PluginIndexPlugin;
  item: PluginIndexDashboardItem;
  config: PluginIndexDashboardValue;
}) {
  const { t } = useTranslation();
  const { query, retry } = useItemRead(
    plugin,
    item,
    config.call,
    callParams(config),
  );
  if (query.data === undefined && query.isError) {
    return (
      <ReadFailed
        error={query.error}
        retrying={query.isFetching}
        onRetry={retry}
      />
    );
  }
  if (query.data === undefined) {
    return <Skeleton className="h-8 w-32" />;
  }
  const reading = valueReading(config, query.data);
  return (
    <p className="flex flex-col gap-0.5">
      {reading.title === "" ? null : (
        <span className="text-caption text-muted-foreground">
          <bdi dir="auto">{reading.title}</bdi>
        </span>
      )}
      <span className="text-2xl font-semibold text-foreground tabular-nums">
        <bdi dir="auto">
          {reading.figure || t("dashboard.addons.noReading")}
        </bdi>
      </span>
    </p>
  );
}

/** Seconds since 1970, as the picture's `time` value. */
const now = () => Math.floor(Date.now() / 1000);

function GraphItem({
  title,
  config,
}: {
  title: string;
  config: PluginIndexDashboardGraph;
}) {
  const { t } = useTranslation();
  const stats = usePerfStats();
  // Read once a visit: a new picture would keep the session in use (UI-14).
  const [time] = useState(now);
  if (stats.data?.enable === false) {
    return (
      <p className="text-body text-muted-foreground">
        {t("dashboard.addons.graphOff")}{" "}
        <Link to="/system/monitoring" className="text-action-label underline">
          {t("pluginPages.graph.off.link")}
        </Link>
      </p>
    );
  }
  const address = graphImageAddress(config.graph, config.period, time);
  const period = t(`pluginPages.graph.over.${config.period}`);
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      {address === null ? null : (
        <GraphPicture
          key={address}
          src={address}
          alt={t("pluginPages.graph.alt", { graph: title, period })}
        />
      )}
      <p className="text-caption text-muted-foreground">
        {t(`pluginPages.graph.last.${config.period}`)}
      </p>
    </div>
  );
}
