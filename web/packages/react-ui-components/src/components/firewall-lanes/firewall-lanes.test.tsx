// SPDX-License-Identifier: GPL-3.0-or-later
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { FirewallLanes, type FirewallLane } from "./firewall-lanes";

const lanes: FirewallLane[] = [
  { id: "page", name: "This page", port: "80", state: "in", result: "Let in" },
  { id: "ssh", name: "SSH", port: "22", state: "blocked", result: "Blocked" },
  { id: "rest", name: "Other traffic", state: "some", result: "Only some" },
];

describe("FirewallLanes", () => {
  it("is one image named by its sentence", () => {
    render(<FirewallLanes lanes={lanes} nasName="nas" label="What gets in." />);
    expect(screen.getByRole("img", { name: "What gets in." })).toBeVisible();
  });

  it("draws packets only on a lane that is let in, and a bar where one is blocked", () => {
    const { container } = render(
      <FirewallLanes lanes={lanes} nasName="nas" label="What gets in." />,
    );
    const lane = (id: number) =>
      container.querySelectorAll('[data-part="lane"]')[id] as HTMLElement;
    expect(lane(0).dataset.state).toBe("in");
    expect(lane(0).querySelectorAll('[data-part="packet"]')).toHaveLength(2);
    expect(lane(1).querySelectorAll('[data-part="packet"]')).toHaveLength(0);
    expect(lane(2).querySelectorAll('[data-part="packet"]')).toHaveLength(0);
    expect(lane(1)).toHaveTextContent("SSH :22Blocked");
  });

  it("draws three lanes at most", () => {
    const { container } = render(
      <FirewallLanes
        lanes={[
          ...lanes,
          { id: "x", name: "X", state: "in", result: "Let in" },
        ]}
        nasName="nas"
        label="What gets in."
      />,
    );
    expect(container.querySelectorAll('[data-part="lane"]')).toHaveLength(3);
  });
});
