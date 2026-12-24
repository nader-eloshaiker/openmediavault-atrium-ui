// SPDX-License-Identifier: GPL-3.0-or-later
// System > Date and time (docs/design/redesign-system.md 2) through the whole app on the mock: the
// answer and the picture, nothing written on opening, the save bar's words and cuts, the one write as
// read-change-write, the checks that stop a save, the page reading back what it saved, and the
// "only administrators" page for a normal user with no read.
import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderApp } from "../../test/renderApp.tsx";
import { callNames, seenCalls } from "../../test/server.ts";

const LONG = { timeout: 5000 };

async function timePage() {
  const view = await renderApp({
    scenario: "admin",
    signedIn: true,
    path: "/system/date-time",
  });
  await screen.findByRole("heading", { name: "Date and time" }, LONG);
  await screen.findByRole("switch", { name: "Use time servers" }, LONG);
  return view;
}

const bar = () => screen.getByRole("region", { name: "Changes not saved" });
const saveButton = () =>
  within(bar()).getByRole("button", {
    name: /^(Save the change|Save \d+ changes)$/u,
  });
const writes = () =>
  seenCalls
    .filter((c) => c.call === "System.setTimeSettings")
    .map((c) => c.params);

/** The words a control's `aria-describedby` reads, in order. */
function description(control: HTMLElement): string {
  return (control.getAttribute("aria-describedby") ?? "")
    .split(" ")
    .map((id) => document.getElementById(id)?.textContent ?? "")
    .join(" ");
}

describe("Date and time", () => {
  it("has no (i): each control reads its note and its rule, the help margin shows the notes", async () => {
    await timePage();
    expect(screen.queryByRole("button", { name: /^More about/u })).toBeNull();
    expect(
      screen.queryByRole("button", { name: "About this page" }),
    ).toBeNull();
    // What the field accepts is in view under it; what it does is its note.
    expect(
      screen.getByText("Names or addresses, separated by commas."),
    ).toBeVisible();
    const clients = screen.getByRole("textbox", { name: "Gives the time to" });
    expect(description(clients)).toContain(
      "Computers that may ask this NAS for the time over NTP. Empty serves no one.",
    );
    expect(description(clients)).toContain(
      "Addresses, networks such as 192.0.2.0/24, or names, separated by commas.",
    );
    expect(
      description(screen.getByRole("switch", { name: "Use time servers" })),
    ).toContain("The NAS sets its clock from these servers over NTP");
    expect(
      description(screen.getByRole("combobox", { name: "Time zone" })),
    ).toContain("Logs and schedules use this zone.");
  });

  it("says how the clock is set and draws it, and writes nothing on opening", async () => {
    await timePage();
    expect(screen.getByText("Set from 1 time server")).toBeVisible();
    // The clock is the page's figure, outside the status region, so it is not announced each second.
    expect(
      screen.getByText("Set from 1 time server").closest("[role=status]"),
    ).not.toBeNull();
    const clock = document.querySelector("time");
    expect(clock).not.toBeNull();
    expect(clock?.closest("[role=status]")).toBeNull();
    expect(
      screen.getByRole("img", { name: /sets its clock from time servers\.$/u }),
    ).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Time servers" })).toHaveValue(
      "pool.ntp.org",
    );
    expect(callNames()).not.toContain("System.setTimeSettings");
    expect(
      screen.queryByRole("region", { name: "Changes not saved" }),
    ).toBeNull();
  });

  it("saves a new time zone and who gets the time, over the settings read just before", async () => {
    const { user } = await timePage();
    await user.click(screen.getByRole("combobox", { name: "Time zone" }));
    await user.click(await screen.findByRole("option", { name: "Berlin" }));
    await user.type(
      screen.getByRole("textbox", { name: "Gives the time to" }),
      "192.0.2.0/24",
    );
    expect(bar()).toHaveTextContent(
      "The time zone changed and the computers that get the time changed.",
    );
    expect(bar()).toHaveTextContent(
      "After you apply, times in logs and schedules follow the new time zone.",
    );
    const reads = callNames().filter(
      (c) => c === "System.getTimeSettings",
    ).length;
    await user.click(saveButton());
    expect(
      await screen.findByText(
        "Saved. Apply the changes to use them.",
        {},
        LONG,
      ),
    ).toBeInTheDocument();
    expect(
      callNames().filter((c) => c === "System.getTimeSettings").length,
    ).toBeGreaterThan(reads);
    expect(writes()).toEqual([
      {
        timezone: "Europe/Berlin",
        ntpenable: true,
        ntptimeservers: "pool.ntp.org",
        ntpclients: "192.0.2.0/24",
      },
    ]);
    // The page reads back what it saved.
    expect(
      await screen.findAllByText(/Europe\/Berlin/u, {}, LONG),
    ).not.toHaveLength(0);
  });

  it("turning time servers off says the clock can drift", async () => {
    const { user } = await timePage();
    const reason = "Turn on Use time servers to change these.";
    expect(screen.queryByText(reason)).toBeNull();
    expect(screen.getByRole("textbox", { name: "Time servers" })).toBeEnabled();
    await user.click(screen.getByRole("switch", { name: "Use time servers" }));
    // A switch only switches: the rows under it stay, disabled, with one line that says why.
    expect(
      screen.getByRole("textbox", { name: "Time servers" }),
    ).toBeDisabled();
    expect(
      screen.getByRole("textbox", { name: "Gives the time to" }),
    ).toBeDisabled();
    expect(screen.getAllByText(reason)).toHaveLength(1);
    expect(bar()).toHaveTextContent("Time servers turned off.");
    expect(bar()).toHaveTextContent(
      "After you apply, the NAS stops setting its clock from time servers, and its clock can drift.",
    );
  });

  it("will not save time servers on with none, or an entry that is not a name or address", async () => {
    const { user } = await timePage();
    const servers = screen.getByRole("textbox", { name: "Time servers" });
    await user.clear(servers);
    await user.click(saveButton());
    expect(
      await screen.findAllByText(
        "Write at least one time server, or turn time servers off.",
      ),
    ).not.toHaveLength(0);
    await user.type(servers, "time_server");
    await user.click(saveButton());
    expect(
      await screen.findAllByText(
        "“time_server” is not the name or address of a time server.",
      ),
    ).not.toHaveLength(0);
    expect(writes()).toEqual([]);
  });

  it("a normal user gets the only-administrators page, and no time read", async () => {
    await renderApp({
      scenario: "user",
      signedIn: true,
      path: "/system/date-time",
    });
    expect(
      await screen.findByText(
        "Only administrators can open this page.",
        {},
        LONG,
      ),
    ).toBeInTheDocument();
    expect(callNames()).not.toContain("System.getTimeSettings");
  });
});
