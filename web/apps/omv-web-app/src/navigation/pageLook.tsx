// SPDX-License-Identifier: GPL-3.0-or-later
// How each area and page looks (owner, 2026-12-07: "plainly obvious what you are looking at"): the
// hue of each menu group (design/tokens.css, "Areas") and the icon each built page shows
// beside its title. Presentation only: the icons are the library's own drawings where it has one, and
// lucide's for the rest.
import { type Area, Icon } from "@atrium-ui/react-ui-components";
import {
  Activity,
  AppWindow,
  CalendarClock,
  ChartLine,
  Clock,
  Cpu,
  FileBadge,
  FileText,
  Globe,
  HardDrive,
  LayoutDashboard,
  ListTree,
  Mail,
  Network,
  Package,
  Power,
  Puzzle,
  ScrollText,
  Server,
  Share2,
  ShieldCheck,
  UserRound,
  Users,
  Waypoints,
} from "lucide-react";
import type { ReactElement } from "react";
import type { BuiltRoute, NavGroup } from "./navigation.ts";

/** Each menu group's hue. */
export const GROUP_AREA: Record<NavGroup, Area> = {
  system: "system",
  network: "network",
  storage: "storage",
  services: "services",
  usermgmt: "users",
  diagnostics: "brand",
  account: "users",
};

/** Each menu group's icon, beside the group's name. */
export const GROUP_ICONS: Record<NavGroup, ReactElement> = {
  system: <Cpu />,
  network: <Network />,
  storage: <HardDrive />,
  services: <Share2 />,
  usermgmt: <Users />,
  diagnostics: <Activity />,
  account: <UserRound />,
};

export const DASHBOARD_ICON = <LayoutDashboard />;
export const ADD_ONS_ICON = <Puzzle />;

/** The icon of each built page, beside its title. */
export const PAGE_ICONS: Record<BuiltRoute, ReactElement> = {
  "/network/general": <Globe />,
  "/network/interfaces": <Icon name="net-ethernet" size={24} />,
  "/system/workbench": <AppWindow />,
  "/system/date-time": <Clock />,
  "/system/notification": <Mail />,
  "/system/powermgmt": <Power />,
  "/system/monitoring": <ChartLine />,
  "/system/updatemgmt": <Package />,
  "/system/certificate": <FileBadge />,
  "/system/plugins": <Puzzle />,
  "/system/cron": <CalendarClock />,
  "/network/proxy": <Waypoints />,
  "/network/firewall": <ShieldCheck />,
  "/services/ssh": <Icon name="service-ssh" size={24} />,
  "/services/smb": <Icon name="service-smb" size={24} />,
  "/services/nfs": <Icon name="service-nfs" size={24} />,
  "/services/rsync": <Icon name="copy-job" size={24} />,
  "/services/rsync/server": <Icon name="service-rsync" size={24} />,
  "/storage/shared-folders": <Icon name="shared-folder" size={24} />,
  "/storage/disks": <Icon name="disk-hdd" size={24} />,
  "/storage/smart": <Icon name="check-health" size={24} />,
  "/storage/md": <Icon name="raid-array" size={24} />,
  "/storage/zfs": <Icon name="zfs-pool" size={24} />,
  "/storage/filesystems": <Icon name="file-system" size={24} />,
  "/account/settings": <Icon name="person" size={24} />,
  "/diagnostics/system-information": <Server />,
  "/diagnostics/system-logs": <ScrollText />,
  "/diagnostics/processes": <ListTree />,
  "/diagnostics/services": <Activity />,
  "/diagnostics/report": <FileText />,
  "/usermgmt/users": <Icon name="person" size={24} />,
  "/usermgmt/groups": <Icon name="group" size={24} />,
  "/usermgmt/settings": <Icon name="home-folder" size={24} />,
};

/** The area a path is in, by its first segment: the dashboard and unknown paths take the brand. */
export function areaOf(pathname: string): Area {
  const group = pathname.split("/")[1] as NavGroup | undefined;
  return group !== undefined && group in GROUP_AREA
    ? GROUP_AREA[group]
    : "brand";
}

/** Second addresses of a built page: /account/password is the account page, its focus on the form. */
const SAME_PAGE: Readonly<Record<string, BuiltRoute>> = {
  "/account/password": "/account/settings",
};

/**
 * The icon beside a page's title: the built page's own, or for a page under one (a disk's page, a
 * Services tab, a set-up form) the nearest built page above it, so every page shows where it is
 * (style guide 2.1, the area hue marks where the reader is). Null for a path under no built page (not found, a classic-only page).
 */
export function pageIcon(pathname: string): ReactElement | null {
  let path = pathname.replace(/\/+$/, "");
  path = SAME_PAGE[path] ?? path;
  while (path.split("/").length > 2) {
    if (path in PAGE_ICONS) {
      return PAGE_ICONS[path as BuiltRoute];
    }
    path = path.slice(0, path.lastIndexOf("/"));
  }
  return null;
}
