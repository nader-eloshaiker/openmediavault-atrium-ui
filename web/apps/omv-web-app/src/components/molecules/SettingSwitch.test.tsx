// SPDX-License-Identifier: GPL-3.0-or-later
// A settings row with its switch: named by its label, described by its line, a change reported and
// not written; its switch in the group's control column; a parent's dependents disabled, not hidden.
import {
  SettingDependents,
  SettingGroup,
} from "@atrium-ui/react-ui-components";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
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

  it("stands in the group's control column, its rule drawn by the group", () => {
    render(
      <SettingGroup>
        <SettingSwitch
          label="Can sign in over SSH"
          checked={false}
          onCheckedChange={() => undefined}
        />
      </SettingGroup>,
    );
    const control = screen.getByRole("switch", {
      name: "Can sign in over SSH",
    });
    expect(control.closest("[data-slot=setting-control]")).not.toBeNull();
    const row = control.closest("[data-slot=setting-row]");
    expect(row).not.toHaveClass("border-t");
    expect(row?.parentElement).toHaveAttribute("data-slot", "setting-group");
  });

  it("disables its dependents while it is off, and says why once", async () => {
    const user = userEvent.setup();
    function Parent() {
      const [on, setOn] = useState(false);
      return (
        <SettingGroup>
          <SettingSwitch
            label="Share over SMB"
            dependentsReason="Turn on Share over SMB to change these."
            checked={on}
            onCheckedChange={setOn}
          />
          <SettingDependents disabled={!on}>
            <SettingSwitch
              label="Read-only for everyone"
              checked={false}
              onCheckedChange={() => undefined}
            />
            <SettingSwitch
              label="Show it in the network list"
              checked
              onCheckedChange={() => undefined}
            />
          </SettingDependents>
        </SettingGroup>
      );
    }
    render(<Parent />);
    const parent = screen.getByRole("switch", { name: "Share over SMB" });
    const readOnly = screen.getByRole("switch", {
      name: "Read-only for everyone",
    });
    expect(readOnly).toHaveAttribute("aria-disabled", "true");
    expect(parent).toHaveAccessibleDescription(
      "Turn on Share over SMB to change these.",
    );
    expect(
      screen.getAllByText("Turn on Share over SMB to change these."),
    ).toHaveLength(1);
    await user.click(parent);
    expect(readOnly).not.toHaveAttribute("aria-disabled", "true");
    expect(
      screen.queryByText("Turn on Share over SMB to change these."),
    ).toBeNull();
    // Both dependents stayed in view throughout.
    expect(
      screen.getByRole("switch", { name: "Show it in the network list" }),
    ).toBeChecked();
  });
});
