// SPDX-License-Identifier: GPL-3.0-or-later
import type { Meta, StoryObj } from "@storybook/react-vite";
import { FirewallLanes } from "./firewall-lanes";

const meta = {
  title: "Drawings/Firewall lanes",
  component: FirewallLanes,
  parameters: { layout: "padded" },
  args: {
    label: "This page is let in. SSH is let in. Other traffic is let in.",
    nasName: "nas",
    lanes: [
      {
        id: "page",
        name: "This page",
        port: "80",
        state: "in",
        result: "Let in",
      },
      { id: "ssh", name: "SSH", port: "22", state: "in", result: "Let in" },
      { id: "rest", name: "Other traffic", state: "in", result: "Let in" },
    ],
  },
  decorators: [
    (Story) => (
      <div data-area="network" className="max-w-xl pt-8">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof FirewallLanes>;

export default meta;
type Story = StoryObj<typeof meta>;

export const AllLetIn: Story = {};

export const SomeAndBlocked: Story = {
  args: {
    label:
      "This page is let in for some computers only. SSH is blocked. Other traffic is blocked.",
    lanes: [
      {
        id: "page",
        name: "This page",
        port: "80",
        state: "some",
        result: "Only 192.0.2.0/24",
      },
      {
        id: "ssh",
        name: "SSH",
        port: "22",
        state: "blocked",
        result: "Blocked",
      },
      {
        id: "rest",
        name: "Other traffic",
        state: "blocked",
        result: "Blocked",
      },
    ],
  },
};

export const CannotTell: Story = {
  args: {
    label: "Rule 4 decides for this page, and this page cannot read it.",
    lanes: [
      {
        id: "page",
        name: "This page",
        port: "443",
        state: "unsure",
        result: "Cannot tell",
      },
      { id: "rest", name: "Other traffic", state: "in", result: "Let in" },
    ],
  },
};
