// SPDX-License-Identifier: GPL-3.0-or-later
// System > Monitoring (docs/design/redesign-system.md 3) through the whole app on the mock: the answer
// and the picture, nothing written on opening, turning statistics off with what it stops said in the
// save bar, the one write, the page reading back what it saved, and a normal user's page.
import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderApp } from "../../test/renderApp.tsx";
import { callNames, seenCalls } from "../../test/server.ts";

const LONG = { timeout: 5000 };

async function monitoringPage() {
  const view = await renderApp({
    scenario: "admin",
    signedIn: true,
    path: "/system/monitoring",
  });
  await screen.findByRole("heading", { name: "Monitoring" }, LONG);
  await screen.findByRole(
    "switch",
    { name: "Collect performance statistics" },
    LONG,
  );
  return view;
}

const bar = () => screen.getByRole("region", { name: "Changes not saved" });

describe("Monitoring", () => {
  it("says statistics are collected and draws it, and writes nothing on opening", async () => {
    await monitoringPage();
    expect(
      screen.getByText(
        "The NAS collects performance statistics for the graphs.",
      ),
    ).toBeVisible();
    expect(
      screen.getByRole("img", {
        name: /sends samples to its performance graphs\.$/u,
      }),
    ).toBeInTheDocument();
    expect(callNames()).not.toContain("PerfStats.set");
    expect(
      screen.queryByRole("region", { name: "Changes not saved" }),
    ).toBeNull();
  });

  it("turns statistics off, says what stops, saves and reads it back", async () => {
    const { user } = await monitoringPage();
    await user.click(
      screen.getByRole("switch", { name: "Collect performance statistics" }),
    );
    expect(bar()).toHaveTextContent("Performance statistics turned off.");
    expect(bar()).toHaveTextContent(
      "After you apply, the NAS stops collecting performance statistics. The graphs keep what is already collected.",
    );
    await user.click(
      within(bar()).getByRole("button", { name: "Save the change" }),
    );
    expect(
      await screen.findByText(
        "Saved. Apply the changes to use them.",
        {},
        LONG,
      ),
    ).toBeInTheDocument();
    expect(
      seenCalls.filter((c) => c.call === "PerfStats.set").map((c) => c.params),
    ).toEqual([{ enable: false }]);
    expect(
      await screen.findByText(
        "The NAS does not collect performance statistics. The graphs show no new data.",
        {},
        LONG,
      ),
    ).toBeVisible();
    expect(
      screen.queryByRole("region", { name: "Changes not saved" }),
    ).toBeNull();
  });

  it("a normal user gets the only-administrators page, and no read", async () => {
    await renderApp({
      scenario: "user",
      signedIn: true,
      path: "/system/monitoring",
    });
    expect(
      await screen.findByText(
        "Only administrators can open this page.",
        {},
        LONG,
      ),
    ).toBeInTheDocument();
    expect(callNames()).not.toContain("PerfStats.get");
  });
});
