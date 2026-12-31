// SPDX-License-Identifier: GPL-3.0-or-later
import type { Meta, StoryObj } from "@storybook/react-vite";
import * as React from "react";
import { Button } from "../button/button";
import { UpkeepChip, type UpkeepStage } from "./upkeep-chip";

/**
 * The top bar's chip for updates and the restart after them. It shows only while there is something
 * to do and leaves when the work is done. Each stage plays its event once (the parcel drops in, the
 * security seal stamps on, the box folds into the power mark); only real work loops (the parcel
 * rocks while it installs, the arc turns while the NAS restarts). Under reduced motion each stage
 * changes at once.
 */
const meta = {
  title: "Components/Upkeep chip",
  component: UpkeepChip,
  args: {
    stage: "updates",
    label: "6 updates, 4 security, ready to install",
    word: "6 updates · 4 security",
    short: 6,
    sealed: true,
  },
} satisfies Meta<typeof UpkeepChip>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Updates: Story = {};

export const OneUpdate: Story = {
  args: {
    label: "1 update ready",
    word: "1 update",
    short: 1,
    sealed: false,
  },
};

export const Installing: Story = {
  args: {
    stage: "installing",
    label: "Installing 6 updates",
    word: "Installing",
    progress: 0.45,
  },
};

export const RestartNeeded: Story = {
  args: { stage: "restart", label: "Restart needed", word: "Restart needed" },
};

export const Restarting: Story = {
  args: {
    stage: "restarting",
    label: "Restarting the NAS",
    word: "Restarting",
  },
};

const SEQUENCE: readonly (UpkeepStage | null)[] = [
  "updates",
  "installing",
  "restart",
  "restarting",
  null,
];
const WORDS: Record<UpkeepStage, string> = {
  updates: "6 updates · 4 security",
  installing: "Installing",
  restart: "Restart needed",
  restarting: "Restarting",
};

function Sequence() {
  const [step, setStep] = React.useState(0);
  const [arrival, setArrival] = React.useState(1);
  const stage = SEQUENCE[step] ?? null;
  return (
    <div className="flex items-center gap-4">
      <div className="flex h-12 min-w-60 items-center">
        <UpkeepChip
          stage={stage}
          label={stage === null ? "" : WORDS[stage]}
          word={stage === null ? "" : WORDS[stage]}
          short={6}
          sealed
          progress={stage === "installing" ? 0.6 : 0}
          arrival={arrival}
        />
      </div>
      <Button
        size="sm"
        variant="neutral"
        onClick={() => {
          if (step === SEQUENCE.length - 1) {
            setStep(0);
            setArrival((a) => a + 1);
          } else {
            setStep(step + 1);
          }
        }}
      >
        {stage === null ? "Start again" : "Next stage"}
      </Button>
    </div>
  );
}

/** The whole job, a stage per press: arrival, install, restart needed, restarting, done. */
export const WholeSequence: Story = {
  render: () => <Sequence />,
};
