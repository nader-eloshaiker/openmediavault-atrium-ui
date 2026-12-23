// SPDX-License-Identifier: GPL-3.0-or-later
// A plugin table's shapeShifter cell: the row's value names its own kind, as OMV's cell does, and
// every kind is drawn as text, markup included (UI-2).
import type { PluginIndexColumn } from "@atrium-ui/react-api-omv/generated";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import "../../services/i18n/index.ts";
import { PluginCell } from "./PluginCell.tsx";

const column: PluginIndexColumn = {
  prop: "value",
  name: "Value",
  cell: "shapeShifter",
};
const cell = (value: unknown) =>
  render(<PluginCell column={column} row={{ value }} />);

describe("a shapeShifter cell", () => {
  it("draws a gauge with the row's own words, its name said once", () => {
    cell({ type: "progressBar", value: 42, text: "3.4 GiB of 8 GiB" });
    const gauge = screen.getByRole("meter", { name: "Value" });
    expect(gauge).toHaveAttribute("aria-valuenow", "42");
    expect(gauge).toHaveAttribute("aria-valuetext", "3.4 GiB of 8 GiB");
    expect(screen.getByText("3.4 GiB of 8 GiB")).toBeVisible();
  });

  it("puts a dash for an empty placeholder and words for a value not there", () => {
    const { unmount } = cell({ type: "placeholder", value: "" });
    expect(screen.getByText("-")).toBeVisible();
    unmount();
    cell({ type: "notAvailable", value: null });
    expect(screen.getByText("Not available")).toBeVisible();
  });

  it("shows markup as the characters it is, never as markup", () => {
    const { container } = cell({
      type: "html",
      value: "<b>bold</b><img src=x onerror=alert(1)>",
    });
    expect(container.querySelector("b, img")).toBeNull();
    expect(container.textContent).toBe(
      "<b>bold</b><img src=x onerror=alert(1)>",
    );
  });

  it("draws an unknown kind, or a plain value, as text", () => {
    const { unmount } = cell({ type: "sparkle", value: "seven" });
    expect(screen.getByText("seven")).toBeVisible();
    unmount();
    cell("plain words");
    expect(screen.getByText("plain words")).toBeVisible();
  });

  it("says on or off for a check, in words", () => {
    cell({ type: "checkIcon", value: true });
    expect(screen.getByText("On")).toBeVisible();
  });
});

describe("a date cell", () => {
  const dated: PluginIndexColumn = {
    prop: "at",
    name: "Created",
    cell: "localeDateTime",
  };
  it("reads Unix seconds, digits and an ISO 8601 date as the same time, and nothing else", () => {
    const at = Date.UTC(2026, 11, 1, 8, 0, 0) / 1000;
    const texts = [at, String(at), "2026-12-01T08:00:00Z"].map((value) => {
      const { container, unmount } = render(
        <PluginCell column={dated} row={{ at: value }} />,
      );
      const text = container.textContent;
      unmount();
      return text;
    });
    expect(texts[0]).not.toBe("");
    expect(new Set(texts).size).toBe(1);
    const { container } = render(
      <PluginCell column={dated} row={{ at: "next Tuesday" }} />,
    );
    expect(container.textContent).not.toMatch(/2026/u);
  });
});

describe("an html cell", () => {
  const html: PluginIndexColumn = {
    prop: "ports",
    name: "Ports",
    cell: "html",
  };
  it("draws the text of each line, a link's words without a link", () => {
    const { container } = render(
      <PluginCell
        column={html}
        row={{
          ports:
            '<a href="http://192.0.2.10:8080" target="_blank">8080:80/tcp</a><br/>8443:443/tcp',
        }}
      />,
    );
    expect(container.querySelector("a, br")).toBeNull();
    expect(screen.getByText("8080:80/tcp")).toBeVisible();
    expect(screen.getByText("8443:443/tcp")).toBeVisible();
  });

  it("never turns a value into markup", () => {
    const { container } = render(
      <PluginCell
        column={html}
        row={{
          ports: "&lt;img src=x onerror=alert(1)&gt;<script>x()</script>",
        }}
      />,
    );
    expect(container.querySelector("img, script")).toBeNull();
    expect(container.textContent).toBe("<img src=x onerror=alert(1)>");
  });
});

describe("a chip cell", () => {
  it("shows the plugin's own words for a value it maps, and any other value as it is", () => {
    const status: PluginIndexColumn = {
      prop: "status",
      name: "Status",
      cell: "chip",
      cellConfig: {
        separator: ",",
        map: { UP: { value: "Up" }, DOWN: { value: "Down" } },
      },
    };
    render(<PluginCell column={status} row={{ status: "UP,MIXED" }} />);
    expect(screen.getByText("Up")).toBeVisible();
    expect(screen.getByText("MIXED")).toBeVisible();
    expect(screen.queryByText("UP")).toBeNull();
  });
});
