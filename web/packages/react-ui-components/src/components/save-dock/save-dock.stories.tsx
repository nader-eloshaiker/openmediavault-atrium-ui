// SPDX-License-Identifier: GPL-3.0-or-later
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button } from "../button/button";
import { SaveDock } from "./save-dock";

const meta = {
  title: "Components/Save dock",
  component: SaveDock,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof SaveDock>;

export default meta;
type Story = StoryObj<typeof meta>;

function Dock({ refused = false }: { refused?: boolean }) {
  return (
    <div className="flex min-h-[28rem] flex-col gap-4 bg-page p-6">
      {Array.from({ length: 8 }, (_, i) => (
        <p key={i} className="text-foreground">
          A setting of the page, line {i + 1}.
        </p>
      ))}
      <SaveDock refused={refused} role="region" aria-label="Changes not saved">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5">
          <div className="flex flex-col gap-0.5">
            <span className="font-semibold">1 change not saved</span>
            <span className="text-sm text-muted-foreground">
              The schedule changed.
            </span>
          </div>
          <div className="flex gap-2">
            <Button variant="neutral">Cancel</Button>
            <Button>Save</Button>
          </div>
        </div>
      </SaveDock>
    </div>
  );
}

export const Default: Story = {
  args: { children: null },
  render: () => <Dock />,
};
export const Refused: Story = {
  args: { children: null },
  render: () => <Dock refused />,
};
