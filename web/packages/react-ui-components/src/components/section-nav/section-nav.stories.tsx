// SPDX-License-Identifier: GPL-3.0-or-later
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Fan, Gauge, HardDrive, Power, Thermometer } from "lucide-react";
import * as React from "react";
import { Phone } from "../../fixtures/story-frames";
import { SectionNav, SectionNavItem } from "./section-nav";

const meta = {
  title: "Components/Section nav",
  component: SectionNav,
  args: { "aria-label": "Pages of QNAP" },
  // The bar takes its area's colours from the page it stands on.
  decorators: [(Story) => <div data-area="system">{Story()}</div>],
} satisfies Meta<typeof SectionNav>;

export default meta;
type Story = StoryObj<typeof meta>;

const PAGES = [
  { id: "overview", text: "Overview", icon: <Gauge /> },
  { id: "status", text: "Status", icon: <Thermometer /> },
  { id: "fan", text: "Fan control", icon: <Fan /> },
  { id: "disks", text: "Disks", icon: <HardDrive /> },
  { id: "power", text: "Power", icon: <Power /> },
] as const;

/** A plugin's pages, moved between in place: the thumb slides to the page followed. */
function Pages({
  start = "fan",
  current,
  ...args
}: React.ComponentProps<typeof SectionNav> & {
  start?: string;
  current?: "page" | "section";
}) {
  const [shown, setShown] = React.useState(start);
  const go = (id: string) => (event: React.MouseEvent) => {
    event.preventDefault();
    setShown(id);
  };
  return (
    <SectionNav {...args}>
      <SectionNavItem
        home
        href="#home"
        icon={<Fan />}
        current={shown === "home"}
        onClick={go("home")}
      >
        QNAP
      </SectionNavItem>
      {PAGES.map((p) => (
        <SectionNavItem
          key={p.id}
          href={`#${p.id}`}
          icon={p.icon}
          current={shown === p.id ? (current ?? "page") : false}
          onClick={go(p.id)}
        >
          {p.text}
        </SectionNavItem>
      ))}
    </SectionNav>
  );
}

/** On a sub-page: the home first with the plugin's icon, the current page on the area's thumb. */
export const Default: Story = {
  render: (args) => <Pages {...args} />,
};

/** On the plugin's home page. */
export const OnTheHome: Story = {
  render: (args) => <Pages {...args} start="home" />,
};

/** On a page under one of them (an edit page): that page is marked as holding it. */
export const UnderAPage: Story = {
  render: (args) => <Pages {...args} start="disks" current="section" />,
};

/** On a phone the row scrolls sideways and keeps the current page in view; it never wraps. */
export const Phone390: Story = {
  render: (args) => (
    <Phone>
      <Pages {...args} start="power" />
    </Phone>
  ),
};

/** Right to left: the home at the right, the row scrolling the other way. */
export const RightToLeft: Story = {
  decorators: [(Story) => <div dir="rtl">{Story()}</div>],
  render: (args) => <Pages {...args} />,
};
