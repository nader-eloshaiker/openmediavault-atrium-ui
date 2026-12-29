// SPDX-License-Identifier: GPL-3.0-or-later
import type { Meta, StoryObj } from "@storybook/react-vite";
import * as React from "react";
import { Button } from "../button/button";
import { CountUp } from "./count-up";

const meta = {
  title: "Components/Count-up",
  component: CountUp,
} satisfies Meta<typeof CountUp>;

export default meta;
type Story = StoryObj<typeof meta>;

const tib = (n: number) => `${n.toFixed(1)} TiB`;
const celsius = (n: number) => `${Math.round(n)} °C`;
const whole = (n: number) => Math.round(n).toLocaleString();

/**
 * Big figures counting up to their values when first shown, each frame in its own units. "Show
 * again" mounts them anew; "New reading" changes the values the way a poll does, and they switch at
 * once: a live figure never keeps rolling. Assistive technology reads only the final values.
 */
function Figures() {
  const [round, setRound] = React.useState(0);
  const [reading, setReading] = React.useState(0);
  const figures = [
    { label: "Used", value: 7.2 + reading * 0.1, format: tib },
    { label: "Shared folders", value: 14 + reading, format: whole },
    { label: "Hottest disk", value: 41 + reading, format: celsius },
    {
      label: "Files in tank/media",
      value: 1_284_912 + reading * 37,
      format: whole,
    },
  ];
  return (
    <div className="flex flex-col gap-group">
      <dl
        key={round}
        className="grid grid-cols-2 gap-x-8 gap-y-group md:grid-cols-4"
      >
        {figures.map((f) => (
          <div key={f.label} className="flex min-w-0 flex-col gap-line">
            <dt className="text-caption text-muted-foreground">{f.label}</dt>
            <dd>
              <CountUp
                value={f.value}
                format={f.format}
                className="text-figure font-medium text-foreground"
              />
            </dd>
          </div>
        ))}
      </dl>
      <div className="flex flex-wrap gap-2">
        <Button variant="neutral" onClick={() => setRound((r) => r + 1)}>
          Show again
        </Button>
        <Button variant="neutral" onClick={() => setReading((r) => r + 1)}>
          New reading
        </Button>
      </div>
    </div>
  );
}

export const Default: Story = {
  args: { value: 135 },
  render: () => <Figures />,
};

/** One figure with the default format: the locale's digits, as many decimals as the value has. */
export const Plain: Story = {
  args: { value: 149, className: "text-display font-semibold" },
};

/** Counting from a value other than 0 on the first show. */
export const FromAValue: Story = {
  args: {
    value: 98.6,
    from: 90,
    format: (n: number) => `${n.toFixed(1)} %`,
    className: "text-figure font-medium",
  },
};
