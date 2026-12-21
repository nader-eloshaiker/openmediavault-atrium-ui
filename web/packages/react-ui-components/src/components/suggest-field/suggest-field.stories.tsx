// SPDX-License-Identifier: GPL-3.0-or-later
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { Field, FieldLabel } from "../field/field";
import { SuggestField } from "./suggest-field";

const meta = {
  title: "Components/SuggestField",
  parameters: { matrix: false },
  decorators: [(Story) => <div className="max-w-xs">{Story()}</div>],
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const TAGS = ["1.26", "1.27", "1.27-alpine", "latest"];

function Tag({ initial = "" }: { initial?: string }) {
  const [value, setValue] = useState(initial);
  return (
    <Field>
      <FieldLabel>Tag</FieldLabel>
      <SuggestField
        value={value}
        onValueChange={setValue}
        suggestions={TAGS}
        width="code"
        openLabel="Show the suggestions"
      />
    </Field>
  );
}

export const InAField: Story = { render: () => <Tag /> };

export const WithAValue: Story = { render: () => <Tag initial="1.27" /> };
