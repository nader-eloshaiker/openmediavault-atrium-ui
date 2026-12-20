// SPDX-License-Identifier: GPL-3.0-or-later
import type { Meta, StoryObj } from "@storybook/react-vite";
import * as React from "react";
import { MotionScope } from "../motion/motion-scope";
import { NumberField } from "../number-field/number-field";
import { SegmentedChoice } from "../segmented-choice/segmented-choice";
import { ValuesChoice } from "../values-choice/values-choice";
import { FitHeight } from "./fit-height";

const meta = {
  title: "Motion/FitHeight",
  component: FitHeight,
  parameters: { layout: "padded" },
  decorators: [(Story) => <div className="max-w-xl">{Story()}</div>],
} satisfies Meta<typeof FitHeight>;
export default meta;
type Story = StoryObj<typeof meta>;

const WEEKDAYS = [
  { value: "1", label: "Mon", name: "Monday" },
  { value: "2", label: "Tue", name: "Tuesday" },
  { value: "3", label: "Wed", name: "Wednesday" },
  { value: "4", label: "Thu", name: "Thursday" },
  { value: "5", label: "Fri", name: "Friday" },
  { value: "6", label: "Sat", name: "Saturday" },
  { value: "0", label: "Sun", name: "Sunday" },
];

function WeekdayDemo() {
  const [mode, setMode] = React.useState<"every" | "at">("every");
  const [days, setDays] = React.useState<string[]>(["1", "5"]);
  return (
    <FitHeight contentClassName="flex flex-col items-start gap-3">
      <SegmentedChoice
        size="sm"
        aria-label="Weekday"
        options={[
          { value: "every", label: "Any weekday" },
          { value: "at", label: "On set weekdays" },
        ]}
        value={mode}
        onValueChange={setMode}
      />
      {mode === "at" ? (
        <ValuesChoice
          label="On these weekdays"
          options={WEEKDAYS}
          value={days}
          onValueChange={setDays}
        />
      ) : null}
      <p className="text-sm text-muted-foreground">
        The line under the choice moves down with the height, not in one jump.
      </p>
    </FitHeight>
  );
}

/**
 * A choice that shows more under it: the weekdays open in height on the soft spring and fade in.
 * Choosing "Any weekday" again closes the height over them. Nothing moves when the story first draws.
 */
export const ShowsMore: Story = {
  render: () => <WeekdayDemo />,
};

function SwapDemo() {
  const [mode, setMode] = React.useState<"every" | "step">("every");
  const [n, setN] = React.useState("15");
  return (
    <div className="flex flex-col items-start gap-3">
      <SegmentedChoice
        size="sm"
        aria-label="Minute"
        options={[
          { value: "every", label: "Every minute" },
          { value: "step", label: "Every few minutes" },
        ]}
        value={mode}
        onValueChange={setMode}
      />
      <FitHeight contentKey={mode} className="w-full">
        {mode === "step" ? (
          <NumberField
            label="Every"
            unit="minutes"
            value={n}
            onValueChange={setN}
          />
        ) : (
          <p className="text-sm text-muted-foreground">
            Runs at the start of every minute, all day.
          </p>
        )}
      </FitHeight>
    </div>
  );
}

/** One thing replaces another: with `contentKey` the new one fades in as the height glides to it. */
export const Swaps: Story = {
  render: () => <SwapDemo />,
};

/** Inside a reduced scope the height is taken at once; what appears still fades, briefly. */
export const Reduced: Story = {
  render: () => (
    <MotionScope reduced>
      <WeekdayDemo />
    </MotionScope>
  ),
};
