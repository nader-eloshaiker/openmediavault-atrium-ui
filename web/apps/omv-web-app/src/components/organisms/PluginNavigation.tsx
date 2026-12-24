// SPDX-License-Identifier: GPL-3.0-or-later
// A plugin's home page (plugin contracts, section 3, "navigation"): its pages as rows, each with its
// own icon and a word on where it stands, read from the plugin (on or off for a settings page, how
// many entries for a list), so the page says something before it is opened. A page that stays in
// the classic interface says so and opens there in a new tab. Its entries elsewhere in the menu
// (Diagnostics) follow.
import type {
  PluginIndexFormConfig,
  PluginIndexMenuEntry,
  PluginIndexPage,
  PluginIndexTableConfig,
} from "@atrium-ui/react-api-omv/generated";
import { usePluginRead } from "@atrium-ui/react-api-omv/plugins";
import {
  EmptyState,
  List,
  ListRow,
  PageSection,
  RowIcon,
  RowLink,
  StatusLabel,
} from "@atrium-ui/react-ui-components";
import { Link } from "@tanstack/react-router";
import { ExternalLink as ExternalMark } from "lucide-react";
import { useTranslation } from "react-i18next";
import { isOn } from "../../plugins/constraint.ts";
import { secretFields } from "../../plugins/formModel.ts";
import { PluginIcon } from "../../plugins/pluginIcons.tsx";
import {
  childEntries,
  classicHref,
  elsewhereEntries,
  findPage,
  type PluginPlace,
} from "../../plugins/pluginIndex.ts";
import { storeParams } from "../../plugins/tableModel.ts";
import { paramsOf } from "../../plugins/template.ts";
import { isObject, rowsOf } from "../../plugins/values.ts";

export function PluginNavigation({ place }: { place: PluginPlace }) {
  const { t } = useTranslation();
  const { plugin, home } = place;
  const top =
    plugin.menu.find((m) => m.page === place.page.slug) ?? home ?? undefined;
  const children = top === undefined ? [] : childEntries(plugin, top);
  const elsewhere = top === undefined ? [] : elsewhereEntries(plugin, top);
  return (
    <div className="flex max-w-4xl flex-col gap-section">
      {children.length === 0 ? (
        <EmptyState>{t("pluginPages.navigation.empty")}</EmptyState>
      ) : (
        <List
          aria-label={t("pluginPages.navigation.pages", {
            plugin: place.pluginName,
          })}
        >
          {children.map((entry) => (
            <EntryRow key={entry.path} place={place} entry={entry} />
          ))}
        </List>
      )}
      {elsewhere.length === 0 ? null : (
        <PageSection
          heading={t("pluginPages.navigation.elsewhere")}
          headingLevel={2}
        >
          <List aria-label={t("pluginPages.navigation.elsewhere")}>
            {elsewhere.map((entry) => (
              <EntryRow
                key={entry.path}
                place={place}
                entry={entry}
                elsewhere
              />
            ))}
          </List>
        </PageSection>
      )}
    </div>
  );
}

/**
 * The plugin's pages under its home entry that open here, as rows: for one of the interface's own
 * pages that stands for the plugin's home (the ZFS page and the ZFS plugin's jobs, report and
 * settings). The pages that stay classic are left out, as the interface's page does their work.
 */
export function PluginPageList({
  place,
  label,
}: {
  place: PluginPlace;
  label: string;
}) {
  const top = place.home;
  const entries = (
    top === undefined ? [] : childEntries(place.plugin, top)
  ).filter(
    (entry) =>
      entry.page !== null && findPage(place.plugin, entry.page) !== undefined,
  );
  return entries.length === 0 ? null : (
    <List aria-label={label}>
      {entries.map((entry) => (
        <EntryRow key={entry.path} place={place} entry={entry} />
      ))}
    </List>
  );
}

function EntryRow({
  place,
  entry,
  elsewhere = false,
}: {
  place: PluginPlace;
  entry: PluginIndexMenuEntry;
  elsewhere?: boolean;
}) {
  const { t } = useTranslation();
  const page =
    entry.page === null ? undefined : findPage(place.plugin, entry.page);
  const classic = classicHref(entry.classicUrl);
  const groupWord =
    elsewhere && entry.group !== null ? t(`nav.groups.${entry.group}`) : null;
  return (
    <ListRow className="flex-wrap gap-y-2">
      <RowIcon>
        <PluginIcon name={entry.icon} group={entry.group} />
      </RowIcon>
      <span className="flex min-w-0 flex-[1_1_14rem] flex-col gap-0.5">
        {page !== undefined ? (
          <RowLink
            render={
              <Link
                to="/add-ons/$plugin/$page"
                params={{ plugin: place.plugin.id, page: page.slug }}
              />
            }
          >
            <bdi dir="auto">{entry.text}</bdi>
          </RowLink>
        ) : classic !== null ? (
          <RowLink href={classic} target="_blank" rel="noopener noreferrer">
            <bdi dir="auto">{entry.text}</bdi>
            <span className="sr-only"> {t("app.newTab")}</span>
          </RowLink>
        ) : (
          <span className="font-medium text-foreground">
            <bdi dir="auto">{entry.text}</bdi>
          </span>
        )}
        {groupWord === null ? null : (
          <span className="text-sm text-muted-foreground">{groupWord}</span>
        )}
      </span>
      <span className="flex shrink-0 items-center gap-2 text-sm">
        {page !== undefined ? (
          <PageAnswer place={place} page={page} />
        ) : (
          <span className="inline-flex items-center gap-1 text-muted-foreground">
            {t("pluginPages.navigation.classic")}
            <ExternalMark aria-hidden="true" className="size-3.5" />
          </span>
        )}
      </span>
    </ListRow>
  );
}

/** A word on where a page stands: on or off, or how many entries it holds. */
function PageAnswer({
  place,
  page,
}: {
  place: PluginPlace;
  page: PluginIndexPage;
}) {
  if (page.kind === "table") {
    return (
      <TableCount
        place={place}
        config={page.config as PluginIndexTableConfig}
      />
    );
  }
  if (page.kind === "form") {
    const config = page.config as PluginIndexFormConfig;
    return config.editing === true && config.get !== undefined ? (
      <FormState place={place} config={config} />
    ) : null;
  }
  return null;
}

function TableCount({
  place,
  config,
}: {
  place: PluginPlace;
  config: PluginIndexTableConfig;
}) {
  const { t } = useTranslation();
  const call = config.store.call;
  const read = usePluginRead(
    place.plugin.id,
    call,
    storeParams(
      config.store,
      call === undefined ? undefined : place.plugin.calls[call],
      config.sorters,
      place.scope,
    ),
    { focus: false },
  );
  const rows = rowsOf(read.data);
  return rows === undefined ? null : (
    <span className="text-muted-foreground tabular-nums">
      {t("pluginPages.table.rows", { count: rows.length })}
    </span>
  );
}

function FormState({
  place,
  config,
}: {
  place: PluginPlace;
  config: PluginIndexFormConfig;
}) {
  const { t } = useTranslation();
  const read = usePluginRead(
    place.plugin.id,
    config.get?.call,
    paramsOf(config.get?.params, place.scope),
    {
      focus: false,
      secrets: secretFields(config.fields),
    },
  );
  const hasEnable = config.fields.some(
    (f) => f.name === "enable" && f.type === "checkbox",
  );
  if (!hasEnable || !isObject(read.data) || !("enable" in read.data)) {
    return null;
  }
  const on = isOn(read.data.enable);
  return (
    <StatusLabel status={on ? "ok" : "disabled"}>
      {on ? t("pluginPages.table.on") : t("pluginPages.table.off")}
    </StatusLabel>
  );
}
