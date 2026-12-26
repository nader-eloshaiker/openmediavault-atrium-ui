// SPDX-License-Identifier: GPL-3.0-or-later
import type { Meta, StoryObj } from "@storybook/react-vite";
import * as React from "react";
import {
  FRONT_GROUPS,
  FRONT_LABELS,
  LONG_GROUPS,
  MIXED_GROUPS,
  NEW_FRONT_GROUPS,
} from "../../fixtures/nas-front-fixtures";
import { Phone } from "../../fixtures/story-frames";
import { Button } from "../button/button";
import { NasFront } from "./nas-front";

const meta = {
  title: "Components/NAS front",
  component: NasFront,
  args: {
    groups: MIXED_GROUPS,
    size: "large",
    label: FRONT_LABELS.large,
  },
} satisfies Meta<typeof NasFront>;

export default meta;
type Story = StoryObj<typeof meta>;

/** As wide as the welcome's column gives it at 1440px. */
function Wide({ children }: { children: React.ReactNode }) {
  return <div className="w-full max-w-[46rem]">{children}</div>;
}

/** Replays a motion by mounting the drawing again, as Show me around does on the page. */
function Replay({
  label,
  children,
}: {
  label: string;
  children: (key: number) => React.ReactNode;
}) {
  const [run, setRun] = React.useState(0);
  return (
    <div className="flex flex-col items-start gap-3">
      <Button
        variant="neutral"
        size="sm"
        onClick={() => {
          setRun((n) => n + 1);
        }}
      >
        {label}
      </Button>
      {children(run)}
    </div>
  );
}

/**
 * The welcome's drawing of a NAS with ten disks: the RAID-Z1 pool bulk on four hard disks whose names
 * are not neighbours, the SSD mirror apps, the system on an M.2 SATA SSD, and a second M.2 SATA SSD
 * and two USB flash drives not in use. Each pool stands on one base, its name over it once.
 */
export const Large: Story = {
  render: (args) => (
    <Wide>
      <NasFront {...args} />
    </Wide>
  ),
};

/** The dashboard mock's six disks: an NVMe system stick, a data disk, a RAID array and a pool. */
export const LargeSixDisks: Story = {
  args: { groups: FRONT_GROUPS },
  render: Large.render,
};

/** A new NAS: every disk but the system's ready for storage, each on its own base. */
export const LargeNewNas: Story = {
  args: { groups: NEW_FRONT_GROUPS },
  render: Large.render,
};

/** The first visit: the drives come down onto their bases, group by group, and each base draws out. */
export const LargeAssembling: Story = {
  args: { assemble: true },
  render: (args) => (
    <Replay label="Play the first visit">
      {(run) => (
        <Wide>
          <NasFront key={run} {...args} />
        </Wide>
      )}
    </Replay>
  ),
};

/** At a phone's width the drawing tightens: shorter drives, narrower columns, groups wrap whole. */
export const LargeNarrow: Story = {
  render: (args) => (
    <Phone>
      <NasFront {...args} />
    </Phone>
  ),
};

/** A long pool name and words longer than a column wrap; text that looks like markup stays text. */
export const LargeLongWords: Story = {
  args: { groups: LONG_GROUPS },
  render: Large.render,
};

/** Beside a later answer, before the disk health check: each base dashed in the Unknown stroke. */
export const SmallBeforeCheck: Story = {
  args: {
    size: "small",
    checked: false,
    label: FRONT_LABELS.before,
  },
};

/** After the check, the result having come with the page: each base in the drawing's own line. */
export const SmallAfterCheck: Story = {
  args: {
    size: "small",
    checked: true,
    label: FRONT_LABELS.after,
  },
};

/** The result arriving while the page is open: each solid base wipes over its dashed one in turn. */
export const SmallResultLanding: Story = {
  args: {
    size: "small",
    checked: true,
    landed: true,
    label: FRONT_LABELS.after,
  },
  render: (args) => (
    <Replay label="Play the result arriving">
      {(run) => <NasFront key={run} {...args} />}
    </Replay>
  ),
};

/** The dashboard mock's six disks beside an answer. */
export const SmallSixDisks: Story = {
  args: {
    size: "small",
    checked: true,
    groups: FRONT_GROUPS,
    label: FRONT_LABELS.after,
  },
};

/** The small drawing on a phone, under the answer: the groups wrap as whole groups. */
export const SmallNarrow: Story = {
  args: {
    size: "small",
    checked: false,
    label: FRONT_LABELS.before,
  },
  render: (args) => (
    <Phone>
      <NasFront {...args} />
    </Phone>
  ),
};
