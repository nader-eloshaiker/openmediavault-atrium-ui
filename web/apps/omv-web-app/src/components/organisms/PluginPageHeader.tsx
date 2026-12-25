// SPDX-License-Identifier: GPL-3.0-or-later
// The top of a plugin's page (plugin contracts, section 8): the way back to the plugin's own pages,
// the title beside the page's icon in its menu group's area colour, and one line that says the page
// is built from the plugin's own settings pages when the plugin ships no page setup of its own. Under
// it, on every page of a plugin with pages under its home, the bar of those pages (owner, 2026-12-25):
// the breadcrumb is no longer the only way back. The plugin's words are shown as they are, as text
// (UI-2).
import {
  AreaTile,
  BreadcrumbItem,
  Breadcrumbs,
  PageHeader,
} from "@atrium-ui/react-ui-components";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import {
  builtInPageFor,
  builtRoute,
  NAV_PAGES,
} from "../../navigation/navigation.ts";
import { PluginIcon } from "../../plugins/pluginIcons.tsx";
import {
  pageTitleOf,
  parentPageOf,
  type PluginPlace,
} from "../../plugins/pluginIndex.ts";
import { textOf } from "../../plugins/template.ts";
import { PageTitle } from "../atoms/PageTitle.tsx";
import { PluginBuiltLine } from "../atoms/PluginBuiltLine.tsx";
import { PluginSectionNav } from "./PluginSectionNav.tsx";

export function PluginPageHeader({
  place,
  title,
  aside,
  children,
}: {
  place: PluginPlace;
  /** The heading, when it is not the page's own name (a row's name). */
  title?: string;
  aside?: ReactNode;
  children?: ReactNode;
}) {
  const { t } = useTranslation();
  const { plugin, page, home } = place;
  const homePage = home?.page ?? null;
  const parent = parentPageOf(plugin, page);
  const isHome = page.slug === homePage;
  const own =
    home === undefined || home.group === null
      ? undefined
      : builtInPageFor({ plugin: plugin.id, group: home.group }, NAV_PAGES);
  const ownRoute = own === undefined ? undefined : builtRoute(own);
  const heading =
    title ??
    (textOf(page.title, place.scope) || place.pageName || place.pluginName);
  const entry = plugin.menu.find((m) => m.page === (parent?.slug ?? page.slug));
  const tab = [heading, isHome ? null : place.pluginName]
    .filter((part) => part !== null && part !== "")
    .join(" – ");
  return (
    <PageHeader
      before={
        isHome ? undefined : (
          <Breadcrumbs aria-label={t("app.breadcrumb")}>
            {ownRoute !== undefined && own !== undefined ? (
              // The plugin's pages that the interface's own page stands for (one ZFS entry) go back
              // to that page.
              <BreadcrumbItem render={<Link to={ownRoute} />}>
                {t(own.labelKey)}
              </BreadcrumbItem>
            ) : homePage === null ? null : (
              <BreadcrumbItem
                render={
                  <Link
                    to="/add-ons/$plugin/$page"
                    params={{ plugin: plugin.id, page: homePage }}
                  />
                }
              >
                <bdi dir="auto">{home?.text ?? place.pluginName}</bdi>
              </BreadcrumbItem>
            )}
            {parent === undefined || parent.slug === homePage ? null : (
              <BreadcrumbItem
                render={
                  <Link
                    to="/add-ons/$plugin/$page"
                    params={{ plugin: plugin.id, page: parent.slug }}
                  />
                }
              >
                <bdi dir="auto">{pageTitleOf(plugin, parent)}</bdi>
              </BreadcrumbItem>
            )}
            <BreadcrumbItem current>
              <bdi dir="auto">{heading}</bdi>
            </BreadcrumbItem>
          </Breadcrumbs>
        )
      }
      title={
        <div className="flex min-w-0 items-center gap-3.5">
          <AreaTile>
            <PluginIcon
              name={entry?.icon ?? home?.icon ?? null}
              group={home?.group ?? null}
            />
          </AreaTile>
          <PageTitle documentTitle={tab}>
            <bdi dir="auto">{heading}</bdi>
          </PageTitle>
        </div>
      }
      subtitle={plugin.source === "generated" ? <PluginBuiltLine /> : undefined}
      aside={aside}
    >
      {home === undefined ? null : (
        <PluginSectionNav plugin={plugin} top={home} shown={page.slug} />
      )}
      {children}
    </PageHeader>
  );
}
