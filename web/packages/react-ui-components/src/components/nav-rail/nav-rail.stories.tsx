// SPDX-License-Identifier: GPL-3.0-or-later
import type { Meta, StoryObj } from "@storybook/react-vite";
import * as React from "react";
import type { Area } from "../area-tile/area-tile";
import type { NavIconName } from "./nav-icons";
import {
  NavIndex,
  NavIndexItem,
  NavRail,
  NavRailItem,
  RailNav,
} from "./nav-rail";

const meta = {
  title: "Components/Navigation index",
  parameters: { layout: "fullscreen" },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const SYSTEM = [
  { id: "workbench", text: "Web interface" },
  { id: "date-time", text: "Date and time" },
  { id: "notification", text: "Notifications" },
  { id: "plugins", text: "Plugins" },
] as const;

const QNAP = [
  { id: "overview", text: "Overview" },
  { id: "status", text: "Status" },
  { id: "fan", text: "Fan control" },
  { id: "fansensors", text: "Fan sensors" },
  { id: "disks", text: "Disks" },
  { id: "power", text: "Power" },
] as const;

/**
 * The rail and the System index with a plugin's own pages nested under its entry while the reader
 * is among them: indented on a thin guide line, the current page on the area's thumb, the plugin's
 * entry in the body ink as the place that holds it, and still a link to its home.
 */
function Nested({ start }: { start: string }) {
  const [shown, setShown] = React.useState(start);
  const go = (id: string) => (event: React.MouseEvent) => {
    event.preventDefault();
    setShown(id);
  };
  const inQnap = shown === "qnap" || QNAP.some((p) => p.id === shown);
  return (
    <div className="flex h-[40rem] p-3">
      <RailNav aria-label="Main navigation">
        <NavRail current="system" currentArea="system">
          <NavRailItem
            value="dashboard"
            icon="dashboard"
            area="brand"
            render={<a href="#dashboard" />}
          >
            Dashboard
          </NavRailItem>
          <NavRailItem
            value="system"
            icon="system"
            area="system"
            current
            expanded
            controls="story-index"
          >
            System
          </NavRailItem>
        </NavRail>
        <NavIndex
          id="story-index"
          heading="System"
          area="system"
          icon="system"
          current={shown}
        >
          {SYSTEM.map((p) => (
            <NavIndexItem
              key={p.id}
              value={p.id}
              href={`#${p.id}`}
              current={shown === p.id}
              onClick={go(p.id)}
            >
              {p.text}
            </NavIndexItem>
          ))}
          <NavIndexItem
            value="qnap"
            href="#qnap"
            current={shown === "qnap"}
            holdsCurrent={inQnap && shown !== "qnap"}
            onClick={go("qnap")}
            subpagesLabel="Pages under QNAP"
            subpages={
              inQnap
                ? QNAP.map((p) => (
                    <NavIndexItem
                      key={p.id}
                      value={p.id}
                      href={`#${p.id}`}
                      current={shown === p.id}
                      onClick={go(p.id)}
                    >
                      {p.text}
                    </NavIndexItem>
                  ))
                : undefined
            }
          >
            QNAP
          </NavIndexItem>
          <NavIndexItem
            value="wallpaper"
            href="#wallpaper"
            onClick={go("wallpaper")}
          >
            Wallpaper
          </NavIndexItem>
        </NavIndex>
      </RailNav>
    </div>
  );
}

/** On one of the plugin's pages: nested under its entry, the page shown marked. */
export const NestedSubpages: Story = {
  render: () => <Nested start="fan" />,
};

/** On the plugin's home: its entry is the current page, its pages listed under it. */
export const NestedOnTheHome: Story = {
  render: () => <Nested start="qnap" />,
};

/** Elsewhere in the area: the plugin's pages are not listed, so the index stays short. */
export const NestedElsewhere: Story = {
  render: () => <Nested start="date-time" />,
};

const STORAGE = [
  { id: "disks", text: "Disks" },
  { id: "smart", text: "Disk health" },
  { id: "file-systems", text: "File systems" },
] as const;

/** The objects of a built-in page, then its job pages after a hairline. */
const UNDER: Record<
  "zfs" | "raid",
  {
    text: string;
    label: string;
    objects: readonly { id: string; text: string }[];
    jobs: readonly { id: string; text: string }[];
  }
> = {
  zfs: {
    text: "ZFS",
    label: "Under ZFS",
    objects: [
      { id: "tank", text: "tank" },
      { id: "backup", text: "backup-pool-offsite-2026" },
    ],
    jobs: [
      { id: "snapshot-jobs", text: "Snapshot jobs" },
      { id: "scrub-jobs", text: "Scrub jobs" },
      { id: "replication-jobs", text: "Replication jobs" },
      { id: "arc", text: "ARC statistics" },
    ],
  },
  raid: {
    text: "RAID",
    label: "Under RAID",
    objects: [
      { id: "md0", text: "md0" },
      { id: "md1", text: "md1" },
    ],
    jobs: [{ id: "raid-checks", text: "Array checks" }],
  },
};

/**
 * The Storage index with the pools nested under "ZFS" and the arrays under "RAID" (a built-in
 * entry, not a plugin's): first the objects, then the page's job pages after a short hairline.
 */
function StorageNested({ start }: { start: string }) {
  const [shown, setShown] = React.useState(start);
  const go = (id: string) => (event: React.MouseEvent) => {
    event.preventDefault();
    setShown(id);
  };
  const holder = (Object.keys(UNDER) as ("zfs" | "raid")[]).find(
    (key) =>
      shown === key ||
      [...UNDER[key].objects, ...UNDER[key].jobs].some((p) => p.id === shown),
  );
  return (
    <div className="flex h-[44rem] p-3">
      <RailNav aria-label="Main navigation">
        <NavRail current="storage" currentArea="storage">
          <NavRailItem
            value="dashboard"
            icon="dashboard"
            area="brand"
            render={<a href="#dashboard" />}
          >
            Dashboard
          </NavRailItem>
          <NavRailItem
            value="storage"
            icon="storage"
            area="storage"
            current
            expanded
            controls="story-storage-index"
          >
            Storage
          </NavRailItem>
        </NavRail>
        <NavIndex
          id="story-storage-index"
          heading="Storage"
          area="storage"
          icon="storage"
          current={shown}
        >
          {STORAGE.map((p) => (
            <NavIndexItem
              key={p.id}
              value={p.id}
              href={`#${p.id}`}
              current={shown === p.id}
              onClick={go(p.id)}
            >
              {p.text}
            </NavIndexItem>
          ))}
          {(Object.keys(UNDER) as ("zfs" | "raid")[]).map((key) => {
            const entry = UNDER[key];
            return (
              <NavIndexItem
                key={key}
                value={key}
                href={`#${key}`}
                current={shown === key}
                holdsCurrent={holder === key && shown !== key}
                onClick={go(key)}
                subpagesLabel={entry.label}
                subpages={
                  holder === key
                    ? [...entry.objects, ...entry.jobs].map((p, index) => (
                        <NavIndexItem
                          key={p.id}
                          value={p.id}
                          href={`#${p.id}`}
                          current={shown === p.id}
                          separatorBefore={index === entry.objects.length}
                          onClick={go(p.id)}
                        >
                          {p.text}
                        </NavIndexItem>
                      ))
                    : undefined
                }
              >
                {entry.text}
              </NavIndexItem>
            );
          })}
        </NavIndex>
      </RailNav>
    </div>
  );
}

/** On a pool's page: the pools under "ZFS", then its job pages after a hairline. */
export const GroupedUnderZfs: Story = {
  render: () => <StorageNested start="tank" />,
};

/** On a job page of ZFS: the job page on the thumb, below the hairline. */
export const GroupedOnAJobPage: Story = {
  render: () => <StorageNested start="snapshot-jobs" />,
};

/** On an array's page: the arrays under "RAID", then the array checks. */
export const GroupedUnderRaid: Story = {
  render: () => <StorageNested start="md0" />,
};

/** Every area on the rail, in the app's order, with its drawing and the pages its index lists. */
const AREAS: readonly {
  value: string;
  icon: NavIconName;
  area: Area;
  text: string;
  pages: readonly string[];
}[] = [
  {
    value: "dashboard",
    icon: "dashboard",
    area: "brand",
    text: "Dashboard",
    pages: [],
  },
  {
    value: "system",
    icon: "system",
    area: "system",
    text: "System",
    pages: [
      "Web interface",
      "Date and time",
      "Notifications",
      "Power management",
      "Plugins",
    ],
  },
  {
    value: "network",
    icon: "network",
    area: "network",
    text: "Network",
    pages: ["General", "Interfaces", "Firewall", "Proxy"],
  },
  {
    value: "storage",
    icon: "storage",
    area: "storage",
    text: "Storage",
    pages: [
      "Disks",
      "Disk health",
      "File systems",
      "RAID",
      "ZFS",
      "Shared folders",
    ],
  },
  {
    value: "services",
    icon: "services",
    area: "services",
    text: "Services",
    pages: ["SMB/CIFS", "NFS", "SSH", "Rsync", "FTP"],
  },
  {
    value: "users",
    icon: "users",
    area: "users",
    text: "Users",
    pages: ["Users", "Groups", "Home folders"],
  },
  {
    value: "diagnostics",
    icon: "diagnostics",
    area: "system",
    text: "Diagnostics",
    pages: [
      "Logs",
      "Processes",
      "System information",
      "Performance statistics",
    ],
  },
  {
    value: "account",
    icon: "account",
    area: "users",
    text: "Account",
    pages: [],
  },
];

/**
 * The floating rail (owner, 2026-12-29): a pill set in from the window's edges, on the brand's navy
 * gradient in every area (slice 33), each area its drawing alone. The current area wears a light,
 * shaded disc (the same in every area, owner 2026-12-29) with a notch on the pill's edge toward the
 * index; press another area and the disc glides there on the spring, the notch with it. Point at a
 * drawing and the same circle fills with a faint veil; reach it with Tab and the focus ring follows
 * the circle; either way its name shows beside the pill. The index and the page
 * stand beside it with clear gaps: three layers.
 */
function FloatingRailDemo({ start = "storage" }: { start?: string }) {
  const [current, setCurrent] = React.useState(start);
  const [page, setPage] = React.useState("ZFS");
  const indexId = React.useId();
  const here =
    AREAS.find((a) => a.value === current) ??
    AREAS.find((a) => a.value === "storage");
  if (!here) {
    return null;
  }
  const pick = (value: string) => (event: React.MouseEvent) => {
    event.preventDefault();
    setCurrent(value);
    setPage(AREAS.find((a) => a.value === value)?.pages[0] ?? "");
  };
  return (
    <div
      data-area={current === "add-ons" ? "system" : here.area}
      className="page-tint flex h-dvh min-h-[36rem] bg-page text-foreground"
    >
      <div className="flex shrink-0 py-3 ps-3">
        <RailNav aria-label="Main navigation">
          <NavRail
            current={current}
            currentArea={current === "add-ons" ? "system" : here.area}
            foot={
              <NavRailItem
                value="add-ons"
                icon="addOns"
                area="system"
                current={current === "add-ons"}
                render={<a href="#add-ons" onClick={pick("add-ons")} />}
              >
                Add-ons
              </NavRailItem>
            }
          >
            {AREAS.map((a) =>
              a.pages.length === 0 ? (
                <NavRailItem
                  key={a.value}
                  value={a.value}
                  icon={a.icon}
                  area={a.area}
                  current={current === a.value}
                  render={<a href={`#${a.value}`} onClick={pick(a.value)} />}
                >
                  {a.text}
                </NavRailItem>
              ) : (
                <NavRailItem
                  key={a.value}
                  value={a.value}
                  icon={a.icon}
                  area={a.area}
                  current={current === a.value}
                  expanded={current === a.value}
                  controls={indexId}
                  onClick={pick(a.value)}
                >
                  {a.text}
                </NavRailItem>
              ),
            )}
          </NavRail>
          {here.pages.length > 0 && current !== "add-ons" ? (
            <NavIndex
              key={here.value}
              id={indexId}
              heading={here.text}
              area={here.area}
              icon={here.icon}
              current={page}
            >
              {here.pages.map((p) => (
                <NavIndexItem
                  key={p}
                  value={p}
                  href={`#${p}`}
                  current={page === p}
                  onClick={(event) => {
                    event.preventDefault();
                    setPage(p);
                  }}
                >
                  {p}
                </NavIndexItem>
              ))}
            </NavIndex>
          ) : null}
        </RailNav>
      </div>
      <main className="min-w-0 flex-1 px-4 pt-6 sm:px-8 lg:pt-8">
        <h1 className="text-title font-semibold">{page || here.text}</h1>
        <p className="mt-2 text-body text-muted-foreground">
          Two pools, 7.2 TiB used of 21.8 TiB. The last scrub of tank found no
          errors.
        </p>
      </main>
    </div>
  );
}

export const FloatingRail: Story = {
  render: () => <FloatingRailDemo />,
};

/** On the dashboard: no index, so the page stands next to the pill. */
export const FloatingRailOnTheDashboard: Story = {
  render: () => <FloatingRailDemo start="dashboard" />,
};
