// SPDX-License-Identifier: GPL-3.0-or-later
// The navigation for the session's role (navigation.ts; design language 6; foundation 10): the rail of
// areas (the dashboard, OMV's groups in OMV's order, Add-ons at the foot) beside the index of one
// area's pages. The index lists the current page's area; a press on another area's tile lists that
// one instead, until the reader follows a link (a new page shows its own area again). The dashboard
// and a group of one page (Account) are links on the rail and have no index. Used beside the content
// from 1024px and in the drawer below it, where an index is always shown. Pages built here link to
// their own route; pages that exist only in the classic interface stay listed, in the secondary ink,
// and say so. A plugin's page from the plugin index follows its group's own pages, and a page under
// it (a plugin's list or form) marks that entry and its group as where the reader is.
import type { Role } from "@atrium-ui/react-api-omv/generated";
import { usePluginIndex } from "@atrium-ui/react-api-omv/plugins";
import {
  NavIndex,
  NavIndexItem,
  NavRail,
  NavRailItem,
  RailNav,
} from "@atrium-ui/react-ui-components";
import { Link, useRouterState } from "@tanstack/react-router";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavGroups } from "../../hooks/useNavGroups.ts";
import {
  builtInPageFor,
  builtRoute,
  isCurrent,
  isCurrentPage,
  NAV_PAGES,
  type NavGroup,
  type NavPageEntry,
} from "../../navigation/navigation.ts";
import { GROUP_AREA, GROUP_ICONS } from "../../navigation/pageLook.tsx";
import {
  pluginNav,
  pluginNavOf,
  type PluginNavItem,
} from "../../plugins/pluginIndex.ts";

export function MainNav({
  role,
  label,
  onNavigate,
  alwaysIndex = false,
}: {
  role: Role;
  /** The landmark's name: "Navigation". */
  label: string;
  /** Called when a page is followed (the drawer closes). */
  onNavigate?: () => void;
  /** In the drawer: show an index even on the dashboard (the first area's), so the panel is never bare. */
  alwaysIndex?: boolean;
}) {
  const { t } = useTranslation();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const classic = { label: t("nav.classic") };
  const coreGroups = useNavGroups(role);
  const indexId = useId();
  // Plugin pages join their menu group, after the group's own pages (plugin contracts, section 8).
  const pluginIndex = usePluginIndex(role === "admin");
  const pluginItems = pluginNav(pluginIndex.data, role);
  const pluginHere = pluginNavOf(pluginIndex.data, pathname);
  // A plugin entry that stands for one of the interface's own pages (the ZFS plugin's "zfs") is
  // not listed beside it: its pages are reached from that page, which is current on them. Never
  // listed, even while that page is hidden (the plugin's backend not answering): the page then
  // says what is missing.
  const corePages = coreGroups.flatMap((g) => g.pages);
  const groups = coreGroups.map((g) => ({
    ...g,
    plugins: pluginItems.filter(
      (p) => p.group === g.group && builtInPageFor(p, NAV_PAGES) === undefined,
    ),
  }));
  const pluginHome =
    pluginHere === null ? undefined : builtInPageFor(pluginHere, corePages);
  const isPageHere = (page: NavPageEntry) =>
    isCurrentPage(pathname, page) || pluginHome === page;
  const isPluginHere = (item: PluginNavItem) =>
    pluginHere !== null &&
    pluginHere.plugin === item.plugin &&
    pluginHere.page === item.page;
  const pluginValue = (item: PluginNavItem) =>
    `plugin:${item.plugin}:${item.page}`;

  const currentGroup =
    groups.find(({ pages }) => pages.some(isPageHere))?.group ??
    (pluginHere === null
      ? undefined
      : groups.find((g) => g.group === pluginHere.group)?.group);
  const onAddOns =
    pathname.replace(/\/+$/, "") === "/add-ons" ||
    (pathname.startsWith("/add-ons/") && pluginHere === null);
  // The area the index lists: the reader's choice on the rail, reset to the current page's area on
  // every new page and whenever the page's area becomes known (a plugin's page joins the menu once
  // its probe answers). During render, so the first frame after a navigation already shows it.
  const [shown, setShown] = useState<NavGroup | undefined>(currentGroup);
  const [last, setLast] = useState({ pathname, currentGroup });
  if (pathname !== last.pathname || currentGroup !== last.currentGroup) {
    setLast({ pathname, currentGroup });
    setShown(currentGroup);
  }
  const multi = groups.filter(
    ({ pages, plugins }) => pages.length + plugins.length > 1,
  );
  const indexGroup =
    shown ?? (alwaysIndex ? (currentGroup ?? multi[0]?.group) : undefined);
  const indexed = groups.find(
    ({ group, pages, plugins }) =>
      group === indexGroup && pages.length + plugins.length > 1,
  );

  const railCurrent =
    pathname === "/"
      ? "dashboard"
      : onAddOns
        ? "add-ons"
        : (currentGroup ?? null);
  const railArea =
    railCurrent === "dashboard"
      ? "brand"
      : railCurrent === "add-ons"
        ? "system"
        : currentGroup
          ? GROUP_AREA[currentGroup]
          : undefined;

  return (
    <RailNav aria-label={label}>
      <NavRail
        current={railCurrent}
        currentArea={railArea}
        foot={
          role === "admin" ? (
            <NavRailItem
              value="add-ons"
              icon="addOns"
              area="system"
              current={onAddOns}
              // Exact: a plugin page under /add-ons/ belongs to its own group's item.
              render={
                <Link
                  to="/add-ons"
                  activeOptions={{ exact: true }}
                  onClick={onNavigate}
                />
              }
            >
              {t("nav.addOns")}
            </NavRailItem>
          ) : undefined
        }
      >
        <NavRailItem
          value="dashboard"
          icon="dashboard"
          area="brand"
          current={pathname === "/"}
          render={<Link to="/" onClick={onNavigate} />}
        >
          {t("nav.dashboard")}
        </NavRailItem>
        {groups.map(({ group, pages, plugins }) => {
          // A group of one page (Account) is that page: a link with the group's name.
          const only =
            pages.length === 1 && plugins.length === 0 ? pages[0] : undefined;
          const onlyRoute = only === undefined ? undefined : builtRoute(only);
          if (only !== undefined && onlyRoute !== undefined) {
            return (
              <NavRailItem
                key={group}
                value={group}
                icon={GROUP_ICONS[group]}
                area={GROUP_AREA[group]}
                current={isCurrentPage(pathname, only)}
                render={
                  <Link
                    to={onlyRoute}
                    activeOptions={{ exact: true }}
                    onClick={onNavigate}
                  />
                }
              >
                {t(`nav.groups.${group}`)}
              </NavRailItem>
            );
          }
          return (
            <NavRailItem
              key={group}
              value={group}
              icon={GROUP_ICONS[group]}
              area={GROUP_AREA[group]}
              current={group === currentGroup}
              expanded={indexed?.group === group}
              controls={indexId}
              onClick={() =>
                setShown(
                  indexed?.group === group && !alwaysIndex ? undefined : group,
                )
              }
            >
              {t(`nav.groups.${group}`)}
            </NavRailItem>
          );
        })}
      </NavRail>
      {indexed ? (
        <NavIndex
          key={indexed.group}
          id={indexId}
          heading={t(`nav.groups.${indexed.group}`)}
          area={GROUP_AREA[indexed.group]}
          icon={GROUP_ICONS[indexed.group]}
          current={
            indexed.pages.find(isPageHere)?.item ??
            indexed.plugins.filter(isPluginHere).map(pluginValue).at(0) ??
            null
          }
        >
          {indexed.pages.map((page) => {
            const built = builtRoute(page);
            return built ? (
              <NavIndexItem
                key={page.item}
                value={page.item}
                current={isCurrent(pathname, built) || pluginHome === page}
                // Exact: `isCurrent` alone says which item is current. The router would also mark
                // Rsync jobs (/services/rsync) on the Rsync server's page under it.
                render={
                  <Link
                    to={built}
                    activeOptions={{ exact: true }}
                    onClick={onNavigate}
                  />
                }
              >
                {t(page.labelKey)}
              </NavIndexItem>
            ) : (
              <NavIndexItem
                key={page.item}
                value={page.item}
                classicOnly={classic}
                current={pathname === `/${page.group}/${page.item}`}
                render={
                  <Link
                    to="/$group/$item"
                    params={{ group: page.group, item: page.item }}
                    onClick={onNavigate}
                  />
                }
              >
                {t(page.labelKey)}
              </NavIndexItem>
            );
          })}
          {indexed.plugins.map((item) => (
            <NavIndexItem
              key={pluginValue(item)}
              value={pluginValue(item)}
              current={isPluginHere(item)}
              render={
                <Link
                  to="/add-ons/$plugin/$page"
                  params={{ plugin: item.plugin, page: item.page }}
                  onClick={onNavigate}
                />
              }
            >
              <bdi dir="auto">{item.text}</bdi>
            </NavIndexItem>
          ))}
        </NavIndex>
      ) : null}
    </RailNav>
  );
}
