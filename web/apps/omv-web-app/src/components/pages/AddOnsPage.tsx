// SPDX-License-Identifier: GPL-3.0-or-later
// Add-ons (plugin contracts, section 8; decision D14): every plugin installed on the NAS, as rows. A
// plugin whose page setup is in the plugin index opens here, with the line that says its pages are
// built from its own settings pages when they are; RAID and ZFS open their own pages; any other
// plugin opens in the classic interface, in a new tab. When the list of installed plugins cannot be
// read, the plugins of the index still show.
import type {
  PluginIndex,
  PluginIndexPlugin,
} from "@atrium-ui/react-api-omv/generated";
import { usePluginIndex } from "@atrium-ui/react-api-omv/plugins";
import {
  Button,
  EmptyState,
  List,
  ListRow,
  Page,
  PageHeader,
  PageSection,
  RowControl,
  RowIcon,
  RowLink,
  Skeleton,
} from "@atrium-ui/react-ui-components";
import { Link } from "@tanstack/react-router";
import { ExternalLink as ExternalMark, Puzzle } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { usePluginList } from "../../hooks/useSystemReads.ts";
import { CLASSIC_HOME } from "../../navigation/navigation.ts";
import { PluginIcon } from "../../plugins/pluginIcons.tsx";
import { pluginTitle, primaryEntry } from "../../plugins/pluginIndex.ts";
import { useSession } from "../../session/sessionContext.ts";
import { isNoPluginIndex, shortName } from "../../system/pluginsModel.ts";
import { PageTitle } from "../atoms/PageTitle.tsx";
import { PluginBuiltLine } from "../atoms/PluginBuiltLine.tsx";
import { ReadFailed } from "../molecules/ReadFailed.tsx";
import { AdminOnlyPage } from "./AdminOnlyPage.tsx";

export function AddOnsPage() {
  const { t } = useTranslation();
  const session = useSession();
  if (session.status !== "signedIn") {
    return null;
  }
  if (session.role !== "admin") {
    return <AdminOnlyPage title={t("addOns.title")} />;
  }
  return <AddOns />;
}

/** The plugins whose pages the interface draws itself, by short name. */
const OWN_PAGES = {
  md: "/storage/md",
  zfs: "/storage/zfs",
} as const;

interface AddOnRow {
  name: string;
  summary: string;
  indexed: PluginIndexPlugin | undefined;
}

function rowsOf(
  installed: readonly { name: string; summary: string }[] | undefined,
  index: PluginIndex | null | undefined,
): AddOnRow[] {
  const indexed = new Map(
    (index?.plugins ?? []).map((p) => [shortName(p.package), p]),
  );
  const rows: AddOnRow[] = (installed ?? []).map((p) => ({
    name: shortName(p.name),
    summary: p.summary,
    indexed: indexed.get(shortName(p.name)),
  }));
  // A plugin of the index is installed by definition: shown even when the list could not say so.
  for (const [name, plugin] of indexed) {
    if (!rows.some((row) => row.name === name)) {
      rows.push({ name, summary: "", indexed: plugin });
    }
  }
  return rows.sort((a, b) =>
    titleOf(a).localeCompare(titleOf(b), undefined, { sensitivity: "base" }),
  );
}

const titleOf = (row: AddOnRow) =>
  row.indexed === undefined ? row.name : pluginTitle(row.indexed);

function AddOns() {
  const { t } = useTranslation();
  const list = usePluginList({ focus: true });
  const index = usePluginIndex();
  const noList = list.isError && !isNoPluginIndex(list.error);
  const installed = list.data?.data.filter((p) => p.installed);
  const ready =
    index.data !== undefined && (list.data !== undefined || list.isError);
  const rows = ready ? rowsOf(installed, index.data) : undefined;

  let body: ReactNode;
  if (rows === undefined) {
    body = (
      <div aria-busy="true" className="flex max-w-4xl flex-col gap-5">
        <p role="status" className="sr-only">
          {t("addOns.loading")}
        </p>
        {[0, 1, 2].map((i) => (
          <div key={i} aria-hidden="true" className="flex items-center gap-3">
            <Skeleton shape="block" className="size-9" />
            <span className="flex flex-col gap-1.5">
              <Skeleton className="w-40" />
              <Skeleton className="w-72 max-w-full" />
            </span>
          </div>
        ))}
      </div>
    );
  } else if (rows.length === 0 && noList) {
    body = (
      <ReadFailed
        className="max-w-4xl"
        error={list.error}
        onRetry={() => void list.refetch()}
        retrying={list.isFetching}
      >
        {t("addOns.loadFailed")}
      </ReadFailed>
    );
  } else if (rows.length === 0) {
    body = (
      <EmptyState
        className="max-w-4xl"
        icon={<Puzzle />}
        title={t("addOns.empty.title")}
        action={
          <Link to="/system/plugins" className="text-action-label underline">
            {t("addOns.empty.link")}
          </Link>
        }
      >
        {t("addOns.empty.text")}
      </EmptyState>
    );
  } else {
    body = (
      <div className="flex max-w-4xl flex-col gap-group">
        {noList ? (
          <p className="text-sm text-muted-foreground">{t("addOns.partial")}</p>
        ) : null}
        <List aria-label={t("addOns.list")}>
          {rows.map((row) => (
            <AddOnRowView key={row.name} row={row} />
          ))}
        </List>
      </div>
    );
  }

  return (
    <Page>
      <PageHeader
        title={<PageTitle>{t("addOns.title")}</PageTitle>}
        about={t("addOns.about")}
      />
      <PageSection>{body}</PageSection>
      <footer className="text-sm text-muted-foreground">
        <Link to="/system/plugins" className="text-link underline">
          {t("addOns.pluginsLink")}
        </Link>
      </footer>
    </Page>
  );
}

function AddOnRowView({ row }: { row: AddOnRow }) {
  const { t } = useTranslation();
  const plugin = row.indexed;
  const top = plugin === undefined ? undefined : primaryEntry(plugin);
  const own = Object.hasOwn(OWN_PAGES, row.name)
    ? OWN_PAGES[row.name as keyof typeof OWN_PAGES]
    : undefined;
  const title =
    own === undefined
      ? titleOf(row)
      : t(row.name === "md" ? "nav.items.storage.md" : "nav.items.storage.zfs");
  const summary = row.summary.trim();
  // A plugin in the index has a Page setup, for administrators as this page is: how its pages open
  // and how they ask before a change. The plugins whose pages the interface draws itself have none.
  // A row that opens the plugin's page holds no other link (style guide 5.2, owner 2026-12-23): its
  // home page leads to Page setup. A row that opens the classic interface keeps it, as a button.
  const setup =
    plugin === undefined || top?.page != null ? null : (
      <RowControl render={<span />} className="inline-flex">
        <Button
          variant="neutral"
          size="sm"
          render={
            <Link
              to="/add-ons/$plugin/page-setup"
              params={{ plugin: plugin.id }}
            />
          }
        >
          {t("addOns.pageSetup")}
        </Button>
      </RowControl>
    );
  let link: ReactNode;
  let answer: ReactNode;
  if (plugin !== undefined && top?.page != null) {
    link = (
      <RowLink
        render={
          <Link
            to="/add-ons/$plugin/$page"
            params={{ plugin: plugin.id, page: top.page }}
          />
        }
      >
        <bdi dir="auto">{title}</bdi>
      </RowLink>
    );
    answer = (
      <span className="text-sm text-foreground">{t("addOns.here")}</span>
    );
  } else if (own !== undefined) {
    link = (
      <RowLink render={<Link to={own} />}>
        <bdi dir="auto">{title}</bdi>
      </RowLink>
    );
    answer = <span className="text-sm text-foreground">{t("addOns.own")}</span>;
  } else {
    // Its pages are only in the classic interface: the row opens it, with the menu's "Classic" tag.
    link = (
      <RowLink href={CLASSIC_HOME} target="_blank" rel="noopener noreferrer">
        <bdi dir="auto">{title}</bdi>
        <span className="sr-only"> {t("app.newTab")}</span>
      </RowLink>
    );
    answer = (
      <span className="inline-flex items-center gap-1 text-sm text-muted-foreground">
        {t("nav.classic")}
        <ExternalMark aria-hidden="true" className="size-3.5" />
      </span>
    );
  }
  return (
    <ListRow className="flex-wrap gap-y-2">
      <RowIcon>
        {plugin !== undefined ? (
          <PluginIcon name={top?.icon ?? null} group={top?.group ?? null} />
        ) : own !== undefined ? (
          <PluginIcon name="harddisk" group="storage" />
        ) : (
          <Puzzle />
        )}
      </RowIcon>
      <span className="flex min-w-0 flex-[1_1_16rem] flex-col gap-1">
        {link}
        {summary === "" ? null : (
          <span className="text-sm text-muted-foreground">
            <bdi dir="auto">{summary}</bdi>
          </span>
        )}
        {plugin?.source === "generated" ? <PluginBuiltLine /> : null}
      </span>
      <span className="flex shrink-0 items-center gap-4">
        {answer}
        {setup}
      </span>
    </ListRow>
  );
}
