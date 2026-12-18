// SPDX-License-Identifier: GPL-3.0-or-later
import type { Meta, StoryObj } from "@storybook/react-vite";
import * as React from "react";
import {
  ValuesChoice,
  type ValuesChoiceOption,
  type ValuesChoiceProps,
} from "./values-choice";

const MINUTES: readonly ValuesChoiceOption[] = Array.from(
  { length: 60 },
  (_, minute) => ({ value: String(minute), label: String(minute) }),
);

const WEEKDAYS: readonly ValuesChoiceOption[] = [
  ["Mon", "Monday"],
  ["Tue", "Tuesday"],
  ["Wed", "Wednesday"],
  ["Thu", "Thursday"],
  ["Fri", "Friday"],
  ["Sat", "Saturday"],
  ["Sun", "Sunday"],
].map(([label, name], index) => ({
  value: String(index + 1),
  label: label ?? "",
  name,
}));

const meta = {
  title: "Components/ValuesChoice",
  component: ValuesChoice,
  decorators: [(Story) => <div className="max-w-xl">{Story()}</div>],
  args: {
    label: "At these minutes",
    options: MINUTES,
    columns: 10,
    value: ["0", "30"],
    onValueChange: () => undefined,
  },
} satisfies Meta<typeof ValuesChoice>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Holds its own value, so the story can be used with the mouse and the keyboard. */
function Live({
  initial,
  ...props
}: Omit<ValuesChoiceProps, "value" | "onValueChange"> & {
  initial: readonly string[];
}) {
  const [value, setValue] = React.useState<string[]>([...initial]);
  return <ValuesChoice {...props} value={value} onValueChange={setValue} />;
}

/** The minutes of an hour, ten to a row (six in a narrow space). */
export const Minutes: Story = {
  render: (args) => <Live {...args} initial={["0", "30"]} />,
};

/** The weekdays in one row, short, each named in full. */
export const Weekdays: Story = {
  args: { label: "On these weekdays", options: WEEKDAYS, columns: 7 },
  render: (args) => <Live {...args} initial={["1", "5"]} />,
};

/** None chosen: the refusal under the grid. */
export const Refused: Story = {
  args: { value: [], error: "Choose at least one minute." },
};

/** Unavailable while the page saves. */
export const Unavailable: Story = {
  args: { disabled: true },
};
