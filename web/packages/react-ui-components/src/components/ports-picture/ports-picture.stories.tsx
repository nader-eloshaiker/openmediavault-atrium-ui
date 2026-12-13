// SPDX-License-Identifier: GPL-3.0-or-later
import type { Meta, StoryObj } from "@storybook/react-vite";
import { PortsPicture } from "./ports-picture";

const meta = {
  title: "Drawings/Ports picture",
  component: PortsPicture,
  parameters: { layout: "padded" },
  args: {
    label: "The NAS's ports. 1 port with a link. This page uses enp2s0.",
    browserLabel: "This browser",
    hostLabel: "nas",
    thisPort: "enp2s0",
    ports: [
      {
        id: "enp2s0",
        kind: "ethernet",
        name: "enp2s0",
        link: true,
        state: "1 Gbit/s",
        addresses: ["192.0.2.10/24"],
      },
    ],
  },
  decorators: [
    (Story) => (
      <div data-area="network" className="max-w-3xl">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof PortsPicture>;
export default meta;
type Story = StoryObj<typeof meta>;

/** One port: its cable runs on to this browser, and packets travel on it. */
export const OnePort: Story = {};

/** A bond of two ports, a VLAN on it, a port with no link and Wi-Fi not set up. */
export const Several: Story = {
  args: {
    label:
      "The NAS's ports. 3 ports with a link, 1 bond, 1 VLAN. This page uses enp2s0.",
    ports: [
      {
        id: "enp2s0",
        kind: "ethernet",
        name: "enp2s0",
        link: true,
        state: "1 Gbit/s",
        addresses: ["192.0.2.10/24"],
      },
      {
        id: "enp3s0",
        kind: "ethernet",
        name: "enp3s0",
        link: true,
        state: "1 Gbit/s",
      },
      {
        id: "enp4s0",
        kind: "ethernet",
        name: "enp4s0",
        link: true,
        state: "1 Gbit/s",
      },
      {
        id: "enp5s0",
        kind: "ethernet",
        name: "enp5s0",
        link: false,
        state: "Not applied yet",
        tone: "pending",
      },
      {
        id: "wlan0",
        kind: "wifi",
        name: "wlan0",
        link: false,
        state: "Not set up",
        tone: "dashed",
      },
    ],
    groups: [
      {
        id: "bond0",
        ports: ["enp3s0", "enp4s0"],
        title: "bond0 802.3ad",
        lines: ["192.0.2.20/24"],
      },
    ],
    tags: [
      {
        id: "bond0.20",
        on: "bond0",
        kind: "vlan",
        title: "VLAN 20",
        lines: ["198.51.100.10/24"],
      },
    ],
  },
};

/** This page cannot tell which port it uses: this browser stands apart, with no cable. */
export const NotKnown: Story = {
  args: { thisPort: null },
};
