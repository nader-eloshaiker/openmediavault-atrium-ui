// SPDX-License-Identifier: GPL-3.0-or-later
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { describe, expect, it } from "vitest";
import { ValuesChoice } from "./values-choice";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map(
  (label, index) => ({
    value: String(index + 1),
    label,
    name: `${label}day`,
  }),
);

function Live({ initial = [] as string[], disabled = false }) {
  const [value, setValue] = React.useState(initial);
  return (
    <>
      <ValuesChoice
        label="On these weekdays"
        options={WEEKDAYS}
        value={value}
        onValueChange={setValue}
        disabled={disabled}
      />
      <output>{value.join(",")}</output>
    </>
  );
}

describe("ValuesChoice", () => {
  it("is a group named by its label, with a toggle per value", () => {
    render(<Live initial={["5"]} />);
    const group = screen.getByRole("group", { name: "On these weekdays" });
    expect(group).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Friday" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("button", { name: "Monday" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  });

  it("chooses and clears values, and gives them in the options' order", async () => {
    const user = userEvent.setup();
    render(<Live initial={["5"]} />);
    await user.click(screen.getByRole("button", { name: "Monday" }));
    expect(screen.getByRole("status")).toHaveTextContent("1,5");
    await user.click(screen.getByRole("button", { name: "Friday" }));
    expect(screen.getByRole("status")).toHaveTextContent(/^1$/);
  });

  it("changes nothing while unavailable", async () => {
    const user = userEvent.setup();
    render(<Live initial={["5"]} disabled />);
    await user.click(screen.getByRole("button", { name: "Monday" }));
    expect(screen.getByRole("status")).toHaveTextContent(/^5$/);
  });
});
