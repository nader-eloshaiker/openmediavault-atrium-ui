// SPDX-License-Identifier: GPL-3.0-or-later
// The day choice: the arrow keys move and choose, as on the segmented choice; Up and Down step by a
// row, Home and End go to the ends; an unavailable choice chooses nothing.
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { describe, expect, it, vi } from "vitest";
import { DayChoice } from "./day-choice";

const WEEKDAYS = [
  { value: "1", label: "Mon", name: "Monday" },
  { value: "2", label: "Tue", name: "Tuesday" },
  { value: "3", label: "Wed", name: "Wednesday" },
  { value: "4", label: "Thu", name: "Thursday" },
  { value: "5", label: "Fri", name: "Friday" },
  { value: "6", label: "Sat", name: "Saturday" },
  { value: "0", label: "Sun", name: "Sunday" },
] as const;

function Week({
  onValueChange,
  disabled,
}: {
  onValueChange: (value: string) => void;
  disabled?: boolean;
}) {
  const [value, setValue] = React.useState("1");
  return (
    <DayChoice
      label="On"
      value={value}
      options={WEEKDAYS}
      disabled={disabled}
      onValueChange={(next) => {
        setValue(next);
        onValueChange(next);
      }}
    />
  );
}

describe("DayChoice", () => {
  it("chooses the next and the last day with the arrow keys", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<Week onValueChange={onValueChange} />);
    await user.tab();
    expect(screen.getByRole("radio", { name: "Monday" })).toHaveFocus();
    await user.keyboard("{ArrowRight}");
    const tuesday = screen.getByRole("radio", { name: "Tuesday" });
    expect(tuesday).toHaveFocus();
    expect(tuesday).toHaveAttribute("aria-checked", "true");
    expect(onValueChange).toHaveBeenLastCalledWith("2");
    await user.keyboard("{ArrowRight}{ArrowLeft}{ArrowLeft}");
    expect(screen.getByRole("radio", { name: "Monday" })).toHaveAttribute(
      "aria-checked",
      "true",
    );
    expect(onValueChange).toHaveBeenLastCalledWith("1");
  });

  it("goes to the last and the first day with End and Home", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<Week onValueChange={onValueChange} />);
    await user.tab();
    await user.keyboard("{End}");
    expect(screen.getByRole("radio", { name: "Sunday" })).toHaveAttribute(
      "aria-checked",
      "true",
    );
    await user.keyboard("{Home}");
    expect(screen.getByRole("radio", { name: "Monday" })).toHaveAttribute(
      "aria-checked",
      "true",
    );
    expect(onValueChange).toHaveBeenLastCalledWith("1");
  });

  it("chooses nothing from the keyboard while it is unavailable", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<Week onValueChange={onValueChange} disabled />);
    await user.tab();
    await user.keyboard("{ArrowRight}{End}");
    expect(screen.getByRole("radio", { name: "Monday" })).toHaveAttribute(
      "aria-checked",
      "true",
    );
    expect(onValueChange).not.toHaveBeenCalled();
  });
});
