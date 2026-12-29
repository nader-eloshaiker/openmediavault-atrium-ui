// SPDX-License-Identifier: GPL-3.0-or-later
import type { Meta, StoryObj } from "@storybook/react-vite";
import * as React from "react";
import { Button } from "../button/button";
import { CountUp } from "../count-up/count-up";
import { Page, PageHeader, PageSection } from "../page-layout/page-layout";
import { Entrance } from "./entrance";

const meta = {
  title: "Components/Page entrance",
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const tib = (n: number) => `${n.toFixed(1)} TiB`;
const whole = (n: number) => Math.round(n).toLocaleString();

const FIGURES = [
  { label: "Pools", value: 2, format: whole },
  { label: "Used", value: 7.2, format: tib },
  { label: "Free", value: 14.6, format: tib },
  { label: "Snapshots", value: 312, format: whole },
];

/**
 * A page opening: its header, then each section, come in one after another, from transparent, a
 * little soft and lower, to sharp and in place; the big figures count up. "Open again" opens it as a
 * new page; "Refresh the data" changes the figures the way a poll does, and nothing enters or rolls.
 */
function OpeningPage() {
  const [opening, setOpening] = React.useState(0);
  const [reading, setReading] = React.useState(0);
  return (
    <Page
      opening={opening}
      header={
        <PageHeader
          title={<h1 className="text-title font-semibold">ZFS</h1>}
          subtitle="Two pools on six disks"
        >
          <div className="flex flex-wrap gap-2">
            <Button variant="neutral" onClick={() => setOpening((o) => o + 1)}>
              Open again
            </Button>
            <Button variant="neutral" onClick={() => setReading((r) => r + 1)}>
              Refresh the data
            </Button>
          </div>
        </PageHeader>
      }
    >
      <PageSection>
        <dl
          key={opening}
          className="grid grid-cols-2 gap-x-8 gap-y-group md:grid-cols-4"
        >
          {FIGURES.map((f) => (
            <div key={f.label} className="flex min-w-0 flex-col gap-line">
              <dt className="text-caption text-muted-foreground">{f.label}</dt>
              <dd>
                <CountUp
                  value={f.label === "Snapshots" ? f.value + reading : f.value}
                  format={f.format}
                  className="text-figure font-medium"
                />
              </dd>
            </div>
          ))}
        </dl>
      </PageSection>
      <PageSection heading="tank">
        <p className="text-body text-muted-foreground">
          Mirror of two 8 TB disks, 5.1 TiB used. The last scrub, on 27
          December, found no errors.
        </p>
      </PageSection>
      <PageSection heading="backup-pool-offsite-2026">
        <p className="text-body text-muted-foreground">
          RAID-Z1 of four 4 TB disks, 2.1 TiB used. Replication from tank runs
          every night at 02:00.
        </p>
      </PageSection>
      <PageSection heading="Snapshot jobs">
        <p className="text-body text-muted-foreground">
          Hourly snapshots of tank/media are kept for two days, daily ones for a
          month.
        </p>
      </PageSection>
    </Page>
  );
}

export const PageOpening: Story = {
  render: () => <OpeningPage />,
};

/** Blocks outside a page (the dashboard's), in an `Entrance`: the same motion, laid out as a grid. */
export const BlocksOutsideAPage: Story = {
  render: () => (
    <Entrance className="grid gap-4 md:grid-cols-3">
      {[
        "Capacity",
        "Disk health",
        "Services",
        "Network",
        "Temperatures",
        "Updates",
      ].map((name) => (
        <div key={name} className="rounded-card p-card surface-raised">
          <p className="text-section font-semibold">{name}</p>
          <p className="mt-1 text-caption text-muted-foreground">
            Everything here is working.
          </p>
        </div>
      ))}
    </Entrance>
  ),
};

/** `entrance="none"`: the page is simply there. */
export const NoEntrance: Story = {
  render: () => (
    <Page
      entrance="none"
      header={
        <PageHeader
          title={<h1 className="text-title font-semibold">Logs</h1>}
        />
      }
    >
      <PageSection>
        <p className="text-body text-muted-foreground">
          A log that refreshes every few seconds opens without the entrance.
        </p>
      </PageSection>
    </Page>
  ),
};
