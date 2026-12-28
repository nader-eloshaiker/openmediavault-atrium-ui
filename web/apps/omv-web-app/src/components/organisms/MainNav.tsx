// SPDX-License-Identifier: GPL-3.0-or-later
// The navigation for the session's role (navigation.ts; design language 6; foundation 10): the rail of
// areas (the dashboard, OMV's groups in OMV's order, Add-ons at the foot) beside the index of one
// area's pages. The index lists the current page's area; a press on another area's tile lists that
// one instead, until the reader follows a link (a new page shows its own area again). The dashboard
// and a group of one page (Account) are links on the rail and have no index. Used beside the content
// from 1024px and in the drawer below it, where an index is always shown. Pages built here link to
// their own route; pages that exist only in the classic interface stay listed, in the secondary ink,
// and say so. A plugin's page from the plugin index follows its group's own pages, and a page under
// it (a plugin's list or form) marks that entry and its group as where the reader is. While the reader
// is anywhere in a plugin, the plugin's own pages are nested under its entry, the one they are in
// marked (owner, 2026-12-25); the ZFS plugin's under the interface's ZFS page, which stands for it.
// While the reader is in ZFS or RAID, that page also nests its pools or arrays by name, before the
// plugin's pages and set apart from them; the one the page shown is on (its own page, a file system
// on it, its forms) is marked, and the page holding it reads as the place that holds it (owner,
// 2026-12-29). They come from the list pages' own reads (hooks/useNavObjects.ts).
import type {
  PluginIndex,
  PluginIndexMenuEntry,
  PluginIndexPlugin,
  Role,
} from "@atrium-ui/react-api-omv/generated";
import { usePluginIndex } from "@atrium-ui/react-api-omv/plugins";
import {
  NavIndex,
  NavIndexItem,
  NavRail,
  NavRailItem,
  RailNav,
} from "@atrium-ui/react-ui-components";
import { Link, useParams, useRouterState } from "@tanstack/react-router";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavGroups } from "../../hooks/useNavGroups.ts";
import { useNavObjects } from "../../hooks/useNavObjects.ts";
import {
  arrayHere,
  poolHere,
  type ObjectParams,
} from "../../navigation/areaObjects.ts";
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
  findPlugin,
  pluginNav,
  pluginNavOf,
  pluginTitle,
  primaryEntry,
  sectionOf,
  sectionPagesOf,
  topEntries,
  type PluginNavItem,
  type PluginSectionPage,
} from "../../plugins/pluginIndex.ts";

/** A plugin's own pages under one of its top entries, as the index nests them. */
interface Nest {
  plugin: PluginIndexPlugin;
  top: PluginIndexMenuEntry;
  pages: PluginSectionPage[];
}

function nestOf(
  plugin: PluginIndexPlugin | undefined,
  top: PluginIndexMenuEntry | undefined,
): Nest | undefined {
  if (plugin === undefined || top === undefined) {
    return undefined;
  }
  const pages = sectionPagesOf(plugin, top);
  return pages.length === 0 ? undefined : { plugin, top, pages };
}

/** The plugin whose main entry one of the interface's own pages stands for (the ZFS page). */
function nestForCorePage(
  index: PluginIndex | null | undefined,
  page: NavPageEntry,
): Nest | undefined {
  for (const plugin of index?.plugins ?? []) {
    const top = primaryEntry(plugin);
    if (
      top !== undefined &&
      top.group !== null &&
      builtInPageFor({ plugin: plugin.id, group: top.group }, [page]) !==
        undefined
    ) {
      return nestOf(plugin, top);
    }
  }
  return undefined;
}

const nestValue = (plugin: string, page: string) => `plugin:${plugin}:${page}`;

/** The pools under "ZFS" or the arrays under "RAID", and the one the page shown is on. */
interface Objects {
  kind: "pool" | "array";
  names: string[];
  current: string | null;
}

const objectValue = (kind: Objects["kind"], name: string) => `${kind}:${name}`;

/** Which of the two storage areas' pages a menu page is: "ZFS", "RAID", or neither. */
const objectKindOf = (page: NavPageEntry): Objects["kind"] | undefined =>
  page.group !== "storage"
    ? undefined
    : page.item === "zfs"
      ? "pool"
      : page.item === "md"
        ? "array"
        : undefined;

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
  // The storage areas' objects, while the reader is in that area (ZFS: its pages and the ZFS
  // plugin's; RAID: its pages).
  const params: ObjectParams = useParams({ strict: false });
  const areaHere = (kind: Objects["kind"]) =>
    corePages.some((p) => objectKindOf(p) === kind && isPageHere(p));
  const inZfs = areaHere("pool");
  const inRaid = areaHere("array");
  const areaObjects = useNavObjects({ zfs: inZfs, raid: inRaid });
  const objectsOf = (page: NavPageEntry): Objects | undefined => {
    const kind = objectKindOf(page);
    if (kind === undefined || !isPageHere(page)) {
      return undefined;
    }
    const names = kind === "pool" ? areaObjects.pools : areaObjects.arrays;
    const here =
      kind === "pool"
        ? poolHere(pathname, params)
        : arrayHere(pathname, params);
    return {
      kind,
      names,
      current: here !== null && names.includes(here) ? here : null,
    };
  };
  const isPluginHere = (item: PluginNavItem) =>
    pluginHere !== null &&
    pluginHere.plugin === item.plugin &&
    pluginHere.page === item.page;
  const pluginValue = (item: PluginNavItem) =>
    nestValue(item.plugin, item.page);
  // The plugin page shown, and which of its home's own pages it is in.
  const shownSlug = pluginHere === null ? undefined : pathname.split("/")[3];
  const sectionHere = (nest: Nest | undefined): string | null =>
    nest === undefined || shownSlug === undefined || nest.top.page === null
      ? null
      : sectionOf(nest.plugin, nest.top, shownSlug);
  const pluginNest = (item: PluginNavItem) => {
    const plugin = findPlugin(pluginIndex.data, item.plugin);
    return nestOf(
      plugin,
      plugin &&
        topEntries(plugin).find(
          (m) => m.page === item.page && m.group === item.group,
        ),
    );
  };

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

  // The index's thumb: on a plugin's own page when the reader is in one, else on the page.
  const indexCurrent = (index: (typeof groups)[number]): string | null => {
    for (const page of index.pages) {
      if (!isPageHere(page)) {
        continue;
      }
      const objects = objectsOf(page);
      if (objects !== undefined && objects.current !== null) {
        return objectValue(objects.kind, objects.current);
      }
      const nest = nestForCorePage(pluginIndex.data, page);
      const inNest = sectionHere(nest);
      return nest !== undefined && inNest !== null && inNest !== nest.top.page
        ? nestValue(nest.plugin.id, inNest)
        : page.item;
    }
    const item = index.plugins.find(isPluginHere);
    if (item === undefined) {
      return null;
    }
    const inNest = sectionHere(pluginNest(item));
    return inNest !== null && inNest !== item.page
      ? nestValue(item.plugin, inNest)
      : pluginValue(item);
  };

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
          current={indexCurrent(indexed)}
        >
          {indexed.pages.map((page) => {
            const built = builtRoute(page);
            const nest = isPageHere(page)
              ? nestForCorePage(pluginIndex.data, page)
              : undefined;
            const inNest = nest === undefined ? null : sectionHere(nest);
            const nestCurrent =
              inNest !== null && inNest !== nest?.top.page ? inNest : null;
            const objects = objectsOf(page);
            const hasObjects =
              objects !== undefined && objects.names.length > 0;
            const holds = nestCurrent !== null || objects?.current != null;
            return built ? (
              <NavIndexItem
                key={page.item}
                value={page.item}
                current={
                  !holds && (isCurrent(pathname, built) || pluginHome === page)
                }
                holdsCurrent={holds}
                subpagesLabel={
                  nest === undefined && !hasObjects
                    ? undefined
                    : t("pluginPages.navigation.nested", {
                        plugin:
                          nest === undefined
                            ? t(page.labelKey)
                            : pluginTitle(nest.plugin),
                      })
                }
                subpages={
                  nest === undefined && !hasObjects ? undefined : (
                    <>
                      {hasObjects ? (
                        <ObjectItems
                          objects={objects}
                          onNavigate={onNavigate}
                        />
                      ) : null}
                      {nest === undefined ? null : (
                        <NestItems
                          nest={nest}
                          current={nestCurrent}
                          separated={hasObjects}
                          onNavigate={onNavigate}
                        />
                      )}
                    </>
                  )
                }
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
          {indexed.plugins.map((item) => {
            const nest = isPluginHere(item) ? pluginNest(item) : undefined;
            const inNest = nest === undefined ? null : sectionHere(nest);
            const nestCurrent =
              inNest !== null && inNest !== item.page ? inNest : null;
            return (
              <NavIndexItem
                key={pluginValue(item)}
                value={pluginValue(item)}
                current={isPluginHere(item) && nestCurrent === null}
                holdsCurrent={nestCurrent !== null}
                subpagesLabel={
                  nest === undefined
                    ? undefined
                    : t("pluginPages.navigation.nested", {
                        plugin: pluginTitle(nest.plugin),
                      })
                }
                subpages={
                  nest === undefined ? undefined : (
                    <NestItems
                      nest={nest}
                      current={nestCurrent}
                      onNavigate={onNavigate}
                    />
                  )
                }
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
            );
          })}
        </NavIndex>
      ) : null}
    </RailNav>
  );
}

/** The pools under "ZFS" or the arrays under "RAID", by name: the reader's names, as text (UI-2). */
function ObjectItems({
  objects,
  onNavigate,
}: {
  objects: Objects;
  onNavigate?: () => void;
}) {
  return objects.names.map((name) => (
    <NavIndexItem
      key={name}
      value={objectValue(objects.kind, name)}
      current={objects.current === name}
      // Exact: `objects.current` alone says which is current, on the pool's pages under it too.
      render={
        objects.kind === "pool" ? (
          <Link
            to="/storage/zfs/pools/$pool"
            params={{ pool: name }}
            activeOptions={{ exact: true }}
            onClick={onNavigate}
          />
        ) : (
          <Link
            to="/storage/md/$array"
            params={{ array: name }}
            activeOptions={{ exact: true }}
            onClick={onNavigate}
          />
        )
      }
    >
      <bdi dir="auto">{name}</bdi>
    </NavIndexItem>
  ));
}

/** A plugin's own pages, nested under its entry in the index. */
function NestItems({
  nest,
  current,
  separated = false,
  onNavigate,
}: {
  nest: Nest;
  current: string | null;
  /** After the page's own objects (the pools): the first is set apart from them by a rule. */
  separated?: boolean;
  onNavigate?: () => void;
}) {
  return nest.pages.map((p, i) => (
    <NavIndexItem
      key={p.page}
      value={nestValue(nest.plugin.id, p.page)}
      current={current === p.page}
      separatorBefore={separated && i === 0}
      render={
        <Link
          to="/add-ons/$plugin/$page"
          params={{ plugin: nest.plugin.id, page: p.page }}
          onClick={onNavigate}
        />
      }
    >
      <bdi dir="auto">{p.text}</bdi>
    </NavIndexItem>
  ));
}
