// SPDX-License-Identifier: GPL-3.0-or-later
import type { Meta, StoryObj } from "@storybook/react-vite";
import * as React from "react";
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
