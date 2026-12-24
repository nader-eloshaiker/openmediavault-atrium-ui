// SPDX-License-Identifier: GPL-3.0-or-later
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  SettingDependents,
  SettingGroup,
  SettingLabel,
  SettingRow,
} from "./setting-group";
import { useSettingDependents } from "./setting-group-context";

function Probe({ name }: { name: string }) {
  const { dependent, disabled } = useSettingDependents();
  return (
    <SettingRow
      control={
        <button type="button" disabled={disabled}>
          {name}
        </button>
      }
    >
      <SettingLabel>{name}</SettingLabel>
      <span data-testid={`${name}-state`}>
        {dependent ? "dependent" : "top"}
      </span>
    </SettingRow>
  );
}

describe("SettingGroup", () => {
  it("draws every rule itself, so no row draws its own", () => {
    render(
      <SettingGroup data-testid="group">
        <Probe name="Share over SMB" />
        <Probe name="Read-only for everyone" />
      </SettingGroup>,
    );
    const group = screen.getByTestId("group");
    expect(group).toHaveClass("divide-y", "divide-border");
    for (const row of group.querySelectorAll("[data-slot=setting-row]")) {
      expect(row.parentElement).toBe(group);
      expect(row).not.toHaveClass("border-t");
    }
  });

  it("puts every control in one column at the row's end, whatever its depth", () => {
    render(
      <SettingGroup>
        <Probe name="Share over SMB" />
        <SettingDependents>
          <Probe name="Read-only for everyone" />
        </SettingDependents>
      </SettingGroup>,
    );
    const rows = document.querySelectorAll("[data-slot=setting-row]");
    expect(rows).toHaveLength(2);
    for (const row of rows) {
      expect(row).toHaveClass("grid-cols-[minmax(0,1fr)_auto]");
      expect(row.lastElementChild).toHaveAttribute(
        "data-slot",
        "setting-control",
      );
    }
    expect(rows[1]).toHaveAttribute("data-depth", "dependent");
    expect(
      screen.getByTestId("Read-only for everyone-state"),
    ).toHaveTextContent("dependent");
  });

  it("disables the dependents while the parent is off and keeps them in view", () => {
    const { rerender } = render(
      <SettingGroup>
        <Probe name="Share over SMB" />
        <SettingDependents disabled>
          <Probe name="Read-only for everyone" />
        </SettingDependents>
      </SettingGroup>,
    );
    const dependent = screen.getByRole("button", {
      name: "Read-only for everyone",
    });
    expect(dependent).toBeDisabled();
    expect(dependent.closest("[data-slot=setting-row]")).toHaveAttribute(
      "data-disabled",
    );
    rerender(
      <SettingGroup>
        <Probe name="Share over SMB" />
        <SettingDependents disabled={false}>
          <Probe name="Read-only for everyone" />
        </SettingDependents>
      </SettingGroup>,
    );
    expect(
      screen.getByRole("button", { name: "Read-only for everyone" }),
    ).toBeEnabled();
  });
});
