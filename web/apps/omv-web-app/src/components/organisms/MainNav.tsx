// SPDX-License-Identifier: GPL-3.0-or-later
// The navigation for the session's role (navigation.ts; design language 6; foundation 10): the rail of
// areas (the dashboard, OMV's groups in OMV's order, Add-ons at the foot) beside the index of one
// area's pages. The index lists the current page's area; a press on another area's tile lists that
// one instead, until the reader follows a link (a new page shows its own area again). The dashboard
// and a group of one page (Account) are links on the rail and have no index. Used beside the content
// from 1024px and in the drawer below it, where an index is always shown. Pages built here link to
// their own route; pages that exist only in the classic interface stay listed, in the secondary ink,
// and say so.
import type { Role } from "@atrium-ui/react-api-omv/generated";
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
  builtRoute,
  isCurrent,
  isCurrentPage,
  type NavGroup,
} from "../../navigation/navigation.ts";
import { GROUP_AREA, GROUP_ICONS } from "../../navigation/pageLook.tsx";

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
  const groups = useNavGroups(role);
  const indexId = useId();

  const currentGroup = groups.find(({ pages }) =>
    pages.some((page) => isCurrentPage(pathname, page)),
  )?.group;
  // The area the index lists: the reader's choice on the rail, reset to the current page's area on
  // every new page and whenever the page's area becomes known (a plugin's page joins the menu once
  // its probe answers). During render, so the first frame after a navigation already shows it.
  const [shown, setShown] = useState<NavGroup | undefined>(currentGroup);
  const [last, setLast] = useState({ pathname, currentGroup });
  if (pathname !== last.pathname || currentGroup !== last.currentGroup) {
    setLast({ pathname, currentGroup });
    setShown(currentGroup);
  }
  const multi = groups.filter(({ pages }) => pages.length > 1);
  const indexGroup =
    shown ?? (alwaysIndex ? (currentGroup ?? multi[0]?.group) : undefined);
  const indexed = groups.find(
    ({ group, pages }) => group === indexGroup && pages.length > 1,
  );

  const railCurrent =
    pathname === "/"
      ? "dashboard"
      : pathname === "/add-ons"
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
              current={pathname === "/add-ons"}
              classicOnly={classic}
              render={<Link to="/add-ons" onClick={onNavigate} />}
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
        {groups.map(({ group, pages }) => {
          // A group of one page (Account) is that page: a link with the group's name.
          const only = pages.length === 1 ? pages[0] : undefined;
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
            indexed.pages.find((page) => isCurrentPage(pathname, page))?.item ??
            null
          }
        >
          {indexed.pages.map((page) => {
            const built = builtRoute(page);
            return built ? (
              <NavIndexItem
                key={page.item}
                value={page.item}
                current={isCurrent(pathname, built)}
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
        </NavIndex>
      ) : null}
    </RailNav>
  );
}
