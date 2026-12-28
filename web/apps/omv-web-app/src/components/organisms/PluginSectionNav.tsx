// SPDX-License-Identifier: GPL-3.0-or-later
// A plugin's own pages as a bar under the page's title (owner, 2026-12-25: moving between a plugin's
// pages was "almost impossible", and the breadcrumb back to its home easy to miss). On every page of
// a plugin whose home has pages under it: the home first, with the plugin's icon, then each page that
// opens here, the one the reader is in marked. A plugin whose home is one of the interface's own pages
// (the ZFS plugin, under the ZFS page: navigation.ts builtInPageFor) starts with that page. The
// plugin's words are shown as text (UI-2); every link is a route of the index (UI-4).
import type {
  PluginIndexMenuEntry,
  PluginIndexPlugin,
} from "@atrium-ui/react-api-omv/generated";
import { SectionNav, SectionNavItem } from "@atrium-ui/react-ui-components";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import {
  builtInPageFor,
  builtRoute,
  NAV_PAGES,
} from "../../navigation/navigation.ts";
import { pageIcon } from "../../navigation/pageLook.tsx";
import { PluginIcon } from "../../plugins/pluginIcons.tsx";
import {
  pluginTitle,
  sectionOf,
  sectionPagesOf,
} from "../../plugins/pluginIndex.ts";

export function PluginSectionNav({
  plugin,
  top,
  shown,
  underHome = false,
}: {
  plugin: PluginIndexPlugin;
  /** The plugin's top entry the page is under. */
  top: PluginIndexMenuEntry;
  /** The slug of the plugin page shown, or null on the interface's own page that is the home. */
  shown: string | null;
  /**
   * With `shown` null: the page shown is not the home itself but one under it (a ZFS pool's page
   * under the ZFS page), so the home is marked as the section that holds it.
   */
  underHome?: boolean;
}) {
  const { t } = useTranslation();
  const pages = sectionPagesOf(plugin, top);
  if (pages.length === 0 || top.page === null || top.group === null) {
    return null;
  }
  const name = pluginTitle(plugin);
  const section = shown === null ? top.page : sectionOf(plugin, top, shown);
  const currentOf = (slug: string) =>
    section !== slug
      ? false
      : shown === null
        ? underHome
          ? "section"
          : "page"
        : shown === slug
          ? "page"
          : "section";
  const own = builtInPageFor(
    { plugin: plugin.id, group: top.group },
    NAV_PAGES,
  );
  const ownRoute = own === undefined ? undefined : builtRoute(own);
  const label = t("pluginPages.navigation.pages", { plugin: name });
  return (
    <SectionNav aria-label={label}>
      {own !== undefined && ownRoute !== undefined ? (
        <SectionNavItem
          home
          icon={pageIcon(ownRoute)}
          current={currentOf(top.page)}
          // Exact: under the ZFS page (a pool) the router would call it the page itself.
          render={<Link to={ownRoute} activeOptions={{ exact: true }} />}
        >
          {t(own.labelKey)}
        </SectionNavItem>
      ) : (
        <SectionNavItem
          home
          icon={<PluginIcon name={top.icon} group={top.group} />}
          current={currentOf(top.page)}
          render={
            <Link
              to="/add-ons/$plugin/$page"
              params={{ plugin: plugin.id, page: top.page }}
            />
          }
        >
          <bdi dir="auto">{name}</bdi>
        </SectionNavItem>
      )}
      {pages.map((p) => (
        <SectionNavItem
          key={p.page}
          icon={<PluginIcon name={p.icon} group={top.group} />}
          current={currentOf(p.page)}
          render={
            <Link
              to="/add-ons/$plugin/$page"
              params={{ plugin: plugin.id, page: p.page }}
            />
          }
        >
          <bdi dir="auto">{p.text}</bdi>
        </SectionNavItem>
      ))}
    </SectionNav>
  );
}
