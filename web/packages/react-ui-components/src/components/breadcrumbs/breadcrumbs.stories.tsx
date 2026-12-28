// SPDX-License-Identifier: GPL-3.0-or-later
import type { Meta, StoryObj } from "@storybook/react-vite";
import type * as React from "react";
import { BreadcrumbItem, Breadcrumbs } from "./breadcrumbs";

const meta = {
  title: "Components/Breadcrumbs",
  component: Breadcrumbs,
  args: { "aria-label": "Breadcrumb" },
} satisfies Meta<typeof Breadcrumbs>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The page's own heading under the trail, as a page lays them out. */
function PageHead({
  children,
  title,
}: {
  children: React.ReactNode;
  title: React.ReactNode;
}) {
  return (
    <div className="grid gap-1">
      {children}
      <h1 className="text-title text-foreground [overflow-wrap:anywhere]">
        {title}
      </h1>
    </div>
  );
}

/** A shared folder's page: the link back to the list above its title. */
export const ParentPage: Story = {
  render: (args) => (
    <PageHead title="Photos">
      <Breadcrumbs {...args}>
        <BreadcrumbItem href="#shared-folders">Shared folders</BreadcrumbItem>
      </Breadcrumbs>
    </PageHead>
  ),
};

/** A ZFS file system's page: the whole trail above its title, the plugin first, then the pool. */
export const Trail: Story = {
  render: (args) => (
    <PageHead title="tank/media">
      <Breadcrumbs {...args}>
        <BreadcrumbItem href="#zfs">ZFS</BreadcrumbItem>
        <BreadcrumbItem href="#tank">tank</BreadcrumbItem>
      </Breadcrumbs>
    </PageHead>
  ),
};

/** A caller that still marks the current page last: that item is not shown, the title names it. */
export const CurrentPagePassed: Story = {
  render: (args) => (
    <PageHead title="Set up disk monitoring">
      <Breadcrumbs {...args}>
        <BreadcrumbItem href="#storage">Storage</BreadcrumbItem>
        <BreadcrumbItem href="#smart">Disk health</BreadcrumbItem>
        <BreadcrumbItem current>Set up monitoring</BreadcrumbItem>
      </Breadcrumbs>
    </PageHead>
  ),
};

/** A deep trail with long names at phone width: it wraps onto a second line, never truncates. */
export const LongTrailAt320px: Story = {
  decorators: [(Story) => <div className="w-80">{Story()}</div>],
  render: (args) => (
    <PageHead title="Add a snapshot schedule">
      <Breadcrumbs {...args}>
        <BreadcrumbItem href="#zfs">ZFS</BreadcrumbItem>
        <BreadcrumbItem href="#pool">backup-pool-offsite-2026</BreadcrumbItem>
        <BreadcrumbItem href="#fs">
          backup-pool-offsite-2026/photographs-archive
        </BreadcrumbItem>
        <BreadcrumbItem href="#snapshots">Snapshot jobs</BreadcrumbItem>
      </Breadcrumbs>
    </PageHead>
  ),
};

/** Right to left: the trail starts at the right and the chevrons point the reading way. */
export const RightToLeft: Story = {
  decorators: [(Story) => <div dir="rtl">{Story()}</div>],
  render: (args) => (
    <PageHead title="md0">
      <Breadcrumbs {...args}>
        <BreadcrumbItem href="#storage">Storage</BreadcrumbItem>
        <BreadcrumbItem href="#raid">RAID</BreadcrumbItem>
      </Breadcrumbs>
    </PageHead>
  ),
};

/** Over a long device path in the title, at phone width: the title breaks anywhere. */
export const At320px: Story = {
  decorators: [(Story) => <div className="w-80">{Story()}</div>],
  render: (args) => (
    <PageHead
      title={
        <>
          Disk{" "}
          <code className="font-mono text-[0.95em]">
            /dev/disk/by-id/ata-WDC_WD40EFRX-68N32N0_WD-WCC7K0000000000
          </code>
        </>
      }
    >
      <Breadcrumbs {...args}>
        <BreadcrumbItem href="#disks">Disks</BreadcrumbItem>
      </Breadcrumbs>
    </PageHead>
  ),
};

/** A page name that comes from the backend renders as text, never as markup. */
export const MarkupLookingName: Story = {
  render: (args) => (
    <PageHead title="Edit access">
      <Breadcrumbs {...args}>
        <BreadcrumbItem href="#shared-folders">Shared folders</BreadcrumbItem>
        <BreadcrumbItem href="#share">
          {'<b onclick="x()">media</b>'}
        </BreadcrumbItem>
      </Breadcrumbs>
    </PageHead>
  ),
};
