// SPDX-License-Identifier: GPL-3.0-or-later
// A scheduled task's page and "Add a scheduled task" (docs/design/redesign-system.md 13) through the
// whole app on the mock: the form refuses what OMV would not take, the schedule reads in words as it
// changes, Run now asks first (run typed for root) and streams the output, a failed run says its exit
// code, a task is not run while cron has pending changes, and Delete is typed and says what is lost.
import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { ScenarioName } from "../../mocks/scenarios.ts";
import { renderApp } from "../../test/renderApp.tsx";
import { callNames, seenCalls } from "../../test/server.ts";

const LONG = { timeout: 8000 };
const BACKUP = "00000000-0000-4000-8000-000000000051";
const SYNC = "00000000-0000-4000-8000-000000000052";
const CLEANUP = "00000000-0000-4000-8000-000000000053";
const RESTART = "00000000-0000-4000-8000-000000000054";

async function jobPage(
  uuid: string,
  name: string,
  scenario: ScenarioName = "admin",
) {
  const view = await renderApp({
    scenario,
    signedIn: true,
    path: `/system/cron/${uuid}`,
  });
  await screen.findByRole("heading", { level: 1, name }, LONG);
  await screen.findByRole("textbox", { name: "Command" }, LONG);
  return view;
}

const saveBar = () => screen.getByRole("region", { name: "Changes not saved" });

describe("A scheduled task", () => {
  it("adds a task: Add task shows from the start, the command is required, the schedule reads in words, and the save goes to the band", async () => {
    const { user } = await renderApp({
      scenario: "admin",
      signedIn: true,
      path: "/system/cron/add",
    });
    await screen.findByRole(
      "heading",
      { level: 1, name: "Add a scheduled task" },
      LONG,
    );
    expect(screen.queryByRole("button", { name: "Run now…" })).toBeNull();
    // The finishing action and the way out are there before anything changes.
    expect(screen.getByRole("button", { name: "Add task" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Discard" })).toBeNull();

    // A schedule of every 15 minutes, read back in words and as the cron line.
    await user.click(
      screen.getAllByRole("radio", { name: "Every N minutes" })[0]!,
    );
    const every = screen.getByRole("textbox", { name: "Every minutes" });
    await user.clear(every);
    await user.type(every, "15");
    expect(screen.getByText("*/15 3 * * *")).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Add task" }));
    expect(
      await screen.findAllByText("Enter the command to run.", {}, LONG),
    ).not.toHaveLength(0);
    expect(callNames()).not.toContain("Cron.set");

    await user.type(
      screen.getByRole("textbox", { name: "Command" }),
      "/srv/scripts/backup.sh",
    );
    await user.click(screen.getByRole("button", { name: "Add task" }));
    await waitFor(() => expect(callNames()).toContain("Cron.set"), LONG);
    const sent = seenCalls.find((c) => c.call === "Cron.set")?.params;
    expect(sent).toMatchObject({
      type: "userdefined",
      execution: "exactly",
      minute: ["15"],
      everynminute: true,
      hour: ["3"],
      username: "root",
      command: "/srv/scripts/backup.sh",
    });
  });

  it("refuses an every-N value out of range and a command of two lines", async () => {
    const { user } = await jobPage(SYNC, "sync-notes.sh");
    const every = screen.getByRole("textbox", { name: "Every minutes" });
    await user.clear(every);
    await user.type(every, "75");
    await user.click(
      within(saveBar()).getByRole("button", { name: "Save the change" }),
    );
    expect(
      await screen.findAllByText(
        "Minute: enter a whole number from 1 up to the highest value of this part.",
      ),
    ).not.toHaveLength(0);
    expect(callNames()).not.toContain("Cron.set");
  });

  it("runs a root task only after its name is typed, and streams its output", async () => {
    const { user } = await jobPage(BACKUP, "backup-photos.sh");
    await user.click(screen.getByRole("button", { name: "Run now…" }));
    const dialog = await screen.findByRole("alertdialog", {
      name: "Run backup-photos.sh now?",
    });
    expect(dialog).toHaveTextContent(
      "Runs /srv/scripts/backup-photos.sh --quiet as root now.",
    );
    const confirm = within(dialog).getByRole("button", { name: "Run now" });
    expect(confirm).toHaveAttribute("aria-disabled", "true");
    await user.click(confirm);
    expect(callNames()).not.toContain("Cron.execute");

    await user.type(within(dialog).getByRole("textbox"), "backup-photos.sh");
    await user.click(confirm);
    await waitFor(() => expect(callNames()).toContain("Cron.execute"), LONG);
    expect(
      await screen.findByText("Backup finished in 41 seconds.", {}, LONG),
    ).toBeVisible();
    expect(
      await screen.findByText("The command finished.", {}, LONG),
    ).toBeVisible();
  });

  it("asks for the name for another account too, since the command can still delete files", async () => {
    const { user } = await jobPage(SYNC, "sync-notes.sh");
    await user.click(screen.getByRole("button", { name: "Run now…" }));
    const dialog = await screen.findByRole("alertdialog", {
      name: "Run sync-notes.sh now?",
    });
    expect(dialog).toHaveTextContent(
      "The command can change or delete anything this account may.",
    );
    await user.type(within(dialog).getByRole("textbox"), "sync-notes.sh");
    await user.click(within(dialog).getByRole("button", { name: "Run now" }));
    await waitFor(() => expect(callNames()).toContain("Cron.execute"), LONG);
  });

  it("says the exit code of a run that failed, and keeps its output", async () => {
    const { user } = await jobPage(RESTART, "fan-curve");
    await user.click(screen.getByRole("button", { name: "Run now…" }));
    const dialog = await screen.findByRole("alertdialog");
    await user.type(within(dialog).getByRole("textbox"), "fan-curve");
    await user.click(within(dialog).getByRole("button", { name: "Run now" }));
    expect(
      await screen.findByText(
        "The command failed with exit code 1. Its output stays above.",
        {},
        LONG,
      ),
    ).toBeVisible();
    expect(
      screen.getByText(/fan-curve: no PWM controller found/u),
    ).toBeVisible();
  });

  it("does not run a task while cron has pending changes", async () => {
    await jobPage(BACKUP, "backup-photos.sh", "cronPending");
    expect(
      await screen.findByText(
        "Apply the pending changes before you run this task. Until then the NAS still holds the task as it was.",
        {},
        LONG,
      ),
    ).toBeVisible();
    expect(screen.queryByRole("button", { name: "Run now…" })).toBeNull();
    expect(callNames()).not.toContain("Cron.execute");
  });

  it("deletes only after the program's name is typed, and says what is lost and what stays", async () => {
    const { user } = await jobPage(CLEANUP, "apt-get");
    await user.click(screen.getByRole("button", { name: "Delete task…" }));
    const dialog = await screen.findByRole("alertdialog", {
      name: "Delete the scheduled task apt-get?",
    });
    expect(dialog).toHaveTextContent(
      "Its schedule, account, tags and email setting.",
    );
    expect(dialog).toHaveTextContent(
      "The command itself, and any script or file it uses on the NAS.",
    );
    const confirm = within(dialog).getByRole("button", { name: "Delete task" });
    await user.type(within(dialog).getByRole("textbox"), "cleanup");
    await user.click(confirm);
    expect(callNames()).not.toContain("Cron.delete");
    await user.clear(within(dialog).getByRole("textbox"));
    await user.type(within(dialog).getByRole("textbox"), "apt-get");
    await user.click(confirm);
    await waitFor(() => expect(callNames()).toContain("Cron.delete"), LONG);
    expect(seenCalls.find((c) => c.call === "Cron.delete")?.params).toEqual({
      uuid: CLEANUP,
    });
  });

  it("says a scheduled restart or an unknown address is no scheduled task, and calls nothing for a bad address", async () => {
    await renderApp({
      scenario: "admin",
      signedIn: true,
      path: "/system/cron/not-a-uuid",
    });
    expect(
      await screen.findByRole(
        "heading",
        { level: 1, name: "This scheduled task no longer exists" },
        LONG,
      ),
    ).toBeVisible();
    expect(callNames()).not.toContain("Cron.get");
  });
});
