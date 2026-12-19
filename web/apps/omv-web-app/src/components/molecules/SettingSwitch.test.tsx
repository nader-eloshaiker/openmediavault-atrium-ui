// SPDX-License-Identifier: GPL-3.0-or-later
// A settings row with its switch: named by its label, described by its line, a change reported and
// not written; a row that stands alone takes a cap so its switch stays near its words.
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { SettingSwitch } from "./SettingSwitch.tsx";

describe("SettingSwitch", () => {
  it("reports a change, named by its label and described by its line", async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(
      <SettingSwitch
        label="Can sign in over SSH"
        hint="This also allows SFTP."
        checked={false}
        onCheckedChange={onChange}
      />,
    );
    const control = screen.getByRole("switch", {
      name: "Can sign in over SSH",
    });
    expect(control).toHaveAccessibleDescription("This also allows SFTP.");
    await user.click(control);
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it("keeps its row's own look and takes the cap it is given", () => {
    render(
      <SettingSwitch
        label="Can sign in over SSH"
        checked={false}
        onCheckedChange={() => undefined}
        className="max-w-md"
      />,
    );
    const row = screen
      .getByRole("switch", { name: "Can sign in over SSH" })
      .closest(".border-t");
    expect(row).toHaveClass("max-w-md", "justify-between");
  });
});
