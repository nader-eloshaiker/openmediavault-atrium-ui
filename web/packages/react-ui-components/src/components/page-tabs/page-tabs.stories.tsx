// SPDX-License-Identifier: GPL-3.0-or-later
import type { Meta, StoryObj } from "@storybook/react-vite";
import * as React from "react";
import { PageTab, PageTabs } from "./page-tabs";

const meta = {
  title: "Components/Page tabs",
  component: PageTabs,
  args: { "aria-label": "Services" },
} satisfies Meta<typeof PageTabs>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: (args) => (
    <PageTabs {...args}>
      <PageTab href="#smb" current>
        SMB/CIFS
      </PageTab>
      <PageTab href="#nfs">NFS</PageTab>
      <PageTab href="#ssh">SSH</PageTab>
    </PageTabs>
  ),
};

export const NoneCurrent: Story = {
  render: (args) => (
    <PageTabs {...args}>
      <PageTab href="#smb">SMB/CIFS</PageTab>
      <PageTab href="#nfs">NFS</PageTab>
      <PageTab href="#ssh">SSH</PageTab>
    </PageTabs>
  ),
};

/** Views switched in place (the certificates page's two kinds): the fill slides to the new tab. */
function InPlace(args: React.ComponentProps<typeof PageTabs>) {
  const [view, setView] = React.useState<"smb" | "nfs" | "ssh">("smb");
  const words = { smb: "SMB/CIFS", nfs: "NFS", ssh: "SSH" } as const;
  return (
    <PageTabs {...args}>
      {(["smb", "nfs", "ssh"] as const).map((each) => (
        <PageTab
          key={each}
          current={each === view}
          render={<button type="button" onClick={() => setView(each)} />}
        >
          {words[each]}
        </PageTab>
      ))}
    </PageTabs>
  );
}

export const SlidesToTheNewTab: Story = {
  render: (args) => <InPlace {...args} />,
};

export const RightToLeft: Story = {
  decorators: [(Story) => <div dir="rtl">{Story()}</div>],
  render: (args) => <InPlace {...args} />,
};

/** On a phone the row scrolls sideways and keeps the current tab in view; it never wraps. */
export const ScrollsAt320px: Story = {
  decorators: [(Story) => <div className="w-80">{Story()}</div>],
  render: (args) => (
    <PageTabs {...args}>
      <PageTab href="#settings">Settings</PageTab>
      <PageTab href="#shares" current>
        Shared folders on the network
      </PageTab>
      <PageTab href="#users">Users allowed to sign in</PageTab>
      <PageTab href="#status">Who is connected now</PageTab>
    </PageTabs>
  ),
};
