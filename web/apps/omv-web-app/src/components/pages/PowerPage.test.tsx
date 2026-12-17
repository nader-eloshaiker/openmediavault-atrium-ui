// SPDX-License-Identifier: GPL-3.0-or-later
// System > Power (docs/design/redesign-system.md 5) through the whole app on the mock: the answer and
// the week strip, nothing written on opening, a settings save as read-change-write with the standby
// mode always sent, a job added and a job deleted in the same save (the deletion asked first, naming
// the job), the restart confirmation and its one call with no delay, and the "only administrators"
// page for a normal user with no power read.
import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderApp } from "../../test/renderApp.tsx";
import { callNames, seenCalls } from "../../test/server.ts";

const LONG = { timeout: 5000 };

async function powerPage() {
  const view = await renderApp({
    scenario: "admin",
    signedIn: true,
    path: "/system/powermgmt",
  });
  await screen.findByRole("heading", { name: "Power" }, LONG);
  await screen.findByRole("combobox", { name: "Power button" }, LONG);
  await screen.findByRole("list", { name: "Scheduled" }, LONG);
  return view;
}

const bar = () => screen.getByRole("region", { name: "Changes not saved" });
const saveButton = () =>
  within(bar()).getByRole("button", {
    name: /^(Save the change|Save \d+ changes)$/u,
  });
const paramsOf = (call: string) =>
  seenCalls.filter((c) => c.call === call).map((c) => c.params);

describe("Power", () => {
  it("says how long the NAS runs, draws the week, and writes nothing on opening", async () => {
    await powerPage();
    expect(screen.getByText(/^Running for /u)).toBeVisible();
    // The week strip names the jobs that are on, under the drawing.
    expect(screen.getByText(/^Restart, every Sunday at /u)).toBeVisible();
    // The weekly restart, and the daily shutdown that is off (its classic @daily runs at midnight).
    const list = screen.getByRole("list", { name: "Scheduled" });
    expect(within(list).getByText("Weekly restart")).toBeVisible();
    expect(within(list).getByText("Off")).toBeVisible();
    expect(callNames()).not.toContain("PowerMgmt.set");
    expect(callNames()).not.toContain("PowerMgmt.setScheduledJob");
    expect(callNames()).not.toContain("PowerMgmt.deleteScheduledJob");
    expect(callNames()).not.toContain("System.reboot");
    expect(
      screen.queryByRole("region", { name: "Changes not saved" }),
    ).toBeNull();
  });

  it("saves the power button over the settings read just before, with the standby mode", async () => {
    const { user } = await powerPage();
    await user.click(screen.getByRole("combobox", { name: "Power button" }));
    await user.click(await screen.findByRole("option", { name: "Shut down" }));
    expect(bar()).toHaveTextContent("The power button changed.");
    const reads = callNames().filter((c) => c === "PowerMgmt.get").length;
    await user.click(saveButton());
    expect(
      await screen.findByText(
        "Saved. Apply the changes to use them.",
        {},
        LONG,
      ),
    ).toBeInTheDocument();
    expect(
      callNames().filter((c) => c === "PowerMgmt.get").length,
    ).toBeGreaterThan(reads);
    expect(paramsOf("PowerMgmt.set")).toEqual([
      { cpufreqgovernor: "", powerbtn: "shutdown", standbymode: "suspend" },
    ]);
    // The page reads back what it saved.
    await waitFor(() =>
      expect(
        screen.getByRole("combobox", { name: "Power button" }),
      ).toHaveTextContent("Shut down"),
    );
  });

  it("adds a job and deletes one in one save, asking before the delete and naming the job", async () => {
    const { user } = await powerPage();
    await user.click(screen.getByRole("button", { name: "Add a job…" }));
    const dialog = await screen.findByRole("dialog", {
      name: "Add a scheduled job",
    });
    await user.click(within(dialog).getByRole("radio", { name: "Shut down" }));
    await user.click(
      within(dialog).getByRole("button", { name: "Add the job" }),
    );
    expect(screen.getByText("New, not saved")).toBeVisible();

    await user.click(
      screen.getByRole("button", { name: "Delete Weekly restart" }),
    );
    const confirm = await screen.findByRole("alertdialog", {
      name: "Delete the job “Weekly restart”?",
    });
    await user.click(
      within(confirm).getByRole("button", { name: "Delete the job" }),
    );
    expect(screen.getByText("Deleted when you save")).toBeVisible();
    expect(bar()).toHaveTextContent("1 job added and 1 job deleted.");
    expect(bar()).toHaveTextContent(
      "After you apply, a scheduled job shuts the NAS down.",
    );
    expect(callNames()).not.toContain("PowerMgmt.deleteScheduledJob");

    await user.click(saveButton());
    expect(
      await screen.findByText(
        "Saved. Apply the changes to use them.",
        {},
        LONG,
      ),
    ).toBeInTheDocument();
    expect(paramsOf("PowerMgmt.setScheduledJob")).toEqual([
      {
        uuid: "fa4b1c66-ef79-11e5-87a0-0002b3a176b4",
        enable: true,
        type: "shutdown",
        execution: "exactly",
        minute: ["0"],
        everynminute: false,
        hour: ["3"],
        everynhour: false,
        dayofmonth: ["*"],
        everyndayofmonth: false,
        month: ["*"],
        dayofweek: ["7"],
        comment: "",
      },
    ]);
    // Only a UUID the list returned is deleted.
    expect(paramsOf("PowerMgmt.deleteScheduledJob")).toEqual([
      { uuid: "00000000-0000-4000-8000-000000000021" },
    ]);
    await waitFor(() =>
      expect(screen.queryByText("Weekly restart")).toBeNull(),
    );
  });

  it("asks before a restart, says what stops, and calls it once with no delay", async () => {
    const { user } = await powerPage();
    await user.click(screen.getByRole("button", { name: "Restart…" }));
    const confirm = await screen.findByRole("alertdialog", {
      name: "Restart the NAS?",
    });
    expect(confirm).toHaveTextContent(
      "Every connection stops: shared folders, copy jobs and this page.",
    );
    expect(callNames()).not.toContain("System.reboot");
    await user.click(within(confirm).getByRole("button", { name: "Restart" }));
    expect(
      await screen.findByRole("heading", { name: "Restarting…" }, LONG),
    ).toBeInTheDocument();
    expect(paramsOf("System.reboot")).toEqual([{ delay: 0 }]);
  });

  it("asks for shut down to be typed before shutting down", async () => {
    const { user } = await powerPage();
    await user.click(screen.getByRole("button", { name: "Shut down…" }));
    const confirm = await screen.findByRole("alertdialog", {
      name: "Shut down the NAS?",
    });
    const go = within(confirm).getByRole("button", { name: "Shut down" });
    expect(go).toHaveAttribute("aria-disabled", "true");
    await user.type(within(confirm).getByRole("textbox"), "shut down");
    await user.click(go);
    expect(
      await screen.findByRole("heading", {
        name: "The NAS is shutting down.",
      }),
    ).toBeInTheDocument();
    expect(paramsOf("System.shutdown")).toEqual([{ delay: 0 }]);
  });

  it("a normal user gets the only-administrators page, and no power read", async () => {
    await renderApp({
      scenario: "user",
      signedIn: true,
      path: "/system/powermgmt",
    });
    expect(
      await screen.findByText(
        "Only administrators can open this page.",
        {},
        LONG,
      ),
    ).toBeInTheDocument();
    expect(callNames()).not.toContain("PowerMgmt.get");
    expect(callNames()).not.toContain("PowerMgmt.getScheduleList");
  });
});
