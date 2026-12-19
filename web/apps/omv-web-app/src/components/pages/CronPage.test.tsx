// SPDX-License-Identifier: GPL-3.0-or-later
// System > Scheduled tasks (docs/design/redesign-system.md 13) through the whole app on the mock: the
// list with each task's time in words, its command, its account and on or off; nothing written on
// opening; the empty list's one action; a read that failed; and a normal user's page.
import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { timeText } from "../../hooks/useJobWords.ts";
import type { ScenarioName } from "../../mocks/scenarios.ts";
import { renderApp } from "../../test/renderApp.tsx";
import { callNames } from "../../test/server.ts";

const LONG = { timeout: 8000 };
const WRITES = ["Cron.set", "Cron.delete", "Cron.execute"];

async function cronPage(scenario: ScenarioName = "admin") {
  const view = await renderApp({
    scenario,
    signedIn: true,
    path: "/system/cron",
  });
  await screen.findByRole(
    "heading",
    { level: 1, name: "Scheduled tasks" },
    LONG,
  );
  return view;
}

describe("Scheduled tasks", () => {
  it("lists each task by when it runs, its command, its account and on or off, and writes nothing", async () => {
    await cronPage();
    const list = await screen.findByRole(
      "list",
      { name: "Scheduled tasks" },
      LONG,
    );
    const rows = within(list).getAllByRole("listitem");
    expect(rows).toHaveLength(4);
    const [backup, sync, cleanup, restart] = rows;
    expect(backup).toHaveTextContent(`Every day at ${timeText(3, 0)}`);
    expect(backup).toHaveTextContent("/srv/scripts/backup-photos.sh --quiet");
    expect(backup).toHaveTextContent("as root");
    expect(sync).toHaveTextContent("Every 15 minutes");
    expect(sync).toHaveTextContent("as alex");
    expect(cleanup).toHaveTextContent("Off");
    expect(restart).toHaveTextContent("At every restart");
    expect(screen.getByText("4 scheduled tasks")).toBeVisible();
    expect(
      screen.getByText("3 run as root, with full rights over the NAS."),
    ).toBeVisible();
    // The whole row is one link to the task's page.
    expect(
      within(backup as HTMLElement).getByRole("link", {
        name: /, backup-photos\.sh$/u,
      }),
    ).toHaveAttribute(
      "href",
      "/ui/system/cron/00000000-0000-4000-8000-000000000051",
    );
    for (const write of WRITES) {
      expect(callNames()).not.toContain(write);
    }
  });

  it("offers one action when there is no task", async () => {
    await cronPage("cronNone");
    expect(
      await screen.findByText("No scheduled tasks yet", {}, LONG),
    ).toBeVisible();
    expect(
      screen.getAllByRole("link", { name: "Add a scheduled task" }).at(-1),
    ).toHaveAttribute("href", "/ui/system/cron/add");
  });

  it("says when the list cannot be read and offers to try again", async () => {
    await renderApp({
      scenario: "admin",
      signedIn: true,
      path: "/system/cron",
      answers: { cronGetList: { status: 500 } },
    });
    expect(
      await screen.findByText("Cannot read the scheduled tasks.", {}, LONG),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: /Try again/u })).toBeVisible();
  });

  it("is for administrators only", async () => {
    await renderApp({ scenario: "user", signedIn: true, path: "/system/cron" });
    expect(
      await screen.findByText(
        "Only administrators can open this page.",
        {},
        LONG,
      ),
    ).toBeVisible();
    expect(callNames()).not.toContain("Cron.getList");
  });
});
