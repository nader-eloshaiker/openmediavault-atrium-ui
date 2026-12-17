// SPDX-License-Identifier: GPL-3.0-or-later
// System > Updates (docs/design/redesign-system.md 8) through the whole app on the mock: the answer line
// ("6 updates ready", "Up to date", "Not checked yet"), nothing written on opening, a check for updates
// as a task, the check unavailable while apt is pending, the install behind its confirmation and its
// task, the connection lost during an install, a change log shown as text, the package sources that
// apply at once, the automatic updates that go to the pending band, and a normal user's page.
import type { Answers } from "@atrium-ui/react-api-omv/mocks";
import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { ScenarioName } from "../../mocks/scenarios.ts";
import { renderApp } from "../../test/renderApp.tsx";
import { callNames, seenCalls } from "../../test/server.ts";

const LONG = { timeout: 8000 };

async function updatesPage(
  options: { scenario?: ScenarioName; answers?: Answers } = {},
) {
  const view = await renderApp({
    scenario: options.scenario ?? "admin",
    signedIn: true,
    path: "/system/updatemgmt",
    ...(options.answers === undefined ? {} : { answers: options.answers }),
  });
  await screen.findByRole("heading", { name: "Updates" }, LONG);
  await screen.findByRole(
    "switch",
    { name: "Install security updates automatically" },
    LONG,
  );
  return view;
}

const bar = () => screen.getByRole("region", { name: "Changes not saved" });
const checkButton = () =>
  screen.getByRole("button", { name: /^Check for updates/u });
const WRITES = [
  "Apt.update",
  "Apt.upgrade",
  "Apt.getChangeLog",
  "Apt.setUpdatesSettings",
  "Apt.setSoftwareSettings",
];

describe("Updates", () => {
  it("says how many updates are ready, lists them, and writes nothing on opening", async () => {
    await updatesPage();
    expect(await screen.findByText("6 updates ready", {}, LONG)).toBeVisible();
    const list = screen.getByRole("list", { name: "Available updates" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(6);
    expect(within(list).getByText("openmediavault")).toBeVisible();
    expect(within(list).getByText("8.6.1-1 to 8.6.2-1")).toBeInTheDocument();
    // A package the install adds says so.
    expect(within(list).getByText("New")).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Install 6 updates…" }),
    ).toBeEnabled();
    expect(
      screen.getByRole("img", {
        name: /gets its updates from the package sources\.$/u,
      }),
    ).toBeInTheDocument();
    for (const write of WRITES) {
      expect(callNames()).not.toContain(write);
    }
  });

  it("says Up to date when nothing is to install, with no install button", async () => {
    await updatesPage({ answers: { aptEnumerateUpgraded: "none" } });
    expect(await screen.findByText("Up to date", {}, LONG)).toBeVisible();
    expect(screen.queryByRole("button", { name: /^Install/u })).toBeNull();
    expect(
      screen.queryByRole("list", { name: "Available updates" }),
    ).toBeNull();
  });

  it("says Not checked yet before the first check, and the check finds the updates", async () => {
    const { user } = await updatesPage({ scenario: "updatesNotChecked" });
    expect(await screen.findByText("Not checked yet", {}, LONG)).toBeVisible();
    expect(
      screen.getByText(
        "The NAS has no list of updates yet. Check for updates to get one.",
      ),
    ).toBeVisible();
    expect(screen.queryByText("Cannot read the available updates.")).toBeNull();
    await user.click(checkButton());
    expect(await screen.findByText("6 updates ready", {}, LONG)).toBeVisible();
    expect(screen.getByText(/^Checked at /u)).toBeVisible();
    expect(callNames().filter((c) => c === "Apt.update")).toHaveLength(1);
  });

  it("runs the check as a task whose output opens in the task dialog", async () => {
    const { user } = await updatesPage();
    await screen.findByText("6 updates ready", {}, LONG);
    await user.click(checkButton());
    expect(callNames()).toContain("Apt.update");
    expect(await screen.findByText(/^Checked at /u, {}, LONG)).toBeVisible();
    await user.click(screen.getByRole("button", { name: /^Tasks/u }));
    await user.click(
      await screen.findByRole("menuitem", { name: /Checking for updates/u }),
    );
    const dialog = await screen.findByRole("dialog", {
      name: "Checking for updates",
    });
    expect(
      await within(dialog).findByText(/Reading package lists\.\.\./u),
    ).toBeInTheDocument();
  });

  it("keeps the check unavailable with its reason while apt is pending", async () => {
    const { user } = await updatesPage();
    await screen.findByText("6 updates ready", {}, LONG);
    expect(checkButton()).not.toHaveAttribute("aria-disabled", "true");
    await user.click(
      screen.getByRole("switch", {
        name: "Install security updates automatically",
      }),
    );
    await user.click(
      within(bar()).getByRole("button", { name: "Save the change" }),
    );
    await waitFor(
      () => expect(checkButton()).toHaveAttribute("aria-disabled", "true"),
      LONG,
    );
    expect(checkButton()).toHaveAccessibleDescription(
      "Apply the pending changes first. openmediavault does not check for updates while package settings wait to be applied.",
    );
    await user.click(checkButton());
    expect(callNames()).not.toContain("Apt.update");
  });

  it("installs every update behind a confirmation that says what happens, then reads the list again", async () => {
    const { user } = await updatesPage();
    await screen.findByText("6 updates ready", {}, LONG);
    await user.click(
      screen.getByRole("button", { name: "Install 6 updates…" }),
    );
    const dialog = await screen.findByRole("alertdialog", {
      name: "Install 6 updates?",
    });
    expect(dialog).toHaveTextContent(
      "Services restart while the updates install, and this page can lose its connection for a moment.",
    );
    expect(dialog).toHaveTextContent(
      "The list includes a new Linux kernel and openmediavault itself, so the NAS needs a restart after the install.",
    );
    expect(callNames()).not.toContain("Apt.upgrade");
    await user.click(
      within(dialog).getByRole("button", { name: "Install 6 updates" }),
    );
    expect(
      seenCalls.filter((c) => c.call === "Apt.upgrade").map((c) => c.params),
    ).toHaveLength(1);
    expect(
      await screen.findByText("The updates are installed.", {}, LONG),
    ).toBeVisible();
    expect(await screen.findByText("Up to date", {}, LONG)).toBeVisible();
    expect(
      await screen.findByText("Restart needed after updates", {}, LONG),
    ).toBeVisible();
    expect(
      screen.getByRole("link", { name: "Restart the NAS on the Power page" }),
    ).toHaveAttribute("href", "/ui/system/powermgmt");
  });

  it("reads the list again when the install's connection drops, until the NAS answers", async () => {
    const { user } = await updatesPage({
      answers: {
        execGetOutput: { status: 0, networkError: true },
      },
    });
    await screen.findByText("6 updates ready", {}, LONG);
    await user.click(
      screen.getByRole("button", { name: "Install 6 updates…" }),
    );
    await user.click(
      within(
        await screen.findByRole("alertdialog", { name: "Install 6 updates?" }),
      ).getByRole("button", { name: "Install 6 updates" }),
    );
    expect(
      await screen.findByText(
        "The NAS answers again. The list shows the updates that are still to install.",
        {},
        LONG,
      ),
    ).toBeVisible();
    expect(screen.queryByText("The updates did not install.")).toBeNull();
  });

  it("shows a change log as text, markup and all", async () => {
    const hostile =
      '<script>alert("x")</script> <b>bold</b> <img src=x onerror=alert(1)>';
    const { user } = await updatesPage({
      answers: {
        execGetOutput: ({ params }) => ({
          status: 200,
          value: {
            filename: (params as { filename: string }).filename,
            pos: hostile.length,
            output: `${hostile}\n`,
            pendingOutput: false,
            running: false,
          },
        }),
      },
    });
    await screen.findByText("6 updates ready", {}, LONG);
    await user.click(
      screen.getByRole("button", { name: "Change log of openssl" }),
    );
    expect(
      seenCalls
        .filter((c) => c.call === "Apt.getChangeLog")
        .map((c) => c.params),
    ).toEqual([
      {
        filename:
          "pool/updates/main/o/openssl/openssl_3.5.1-1+deb13u1_amd64.deb",
      },
    ]);
    const dialog = await screen.findByRole("dialog", {
      name: "Change log of openssl",
    });
    expect(await within(dialog).findByText(hostile)).toBeInTheDocument();
    expect(dialog.querySelector("script, b, img")).toBeNull();
  });

  it("says the package sources apply at once, saves them, and then checks for updates", async () => {
    const { user } = await updatesPage();
    await screen.findByText("6 updates ready", {}, LONG);
    await user.click(
      screen.getByRole("switch", {
        name: "Offer community-maintained updates",
      }),
    );
    expect(bar()).toHaveTextContent("Community-maintained updates offered.");
    expect(bar()).toHaveTextContent(
      "The package sources change at once when you save and do not wait for Apply. Then the NAS checks for updates.",
    );
    await user.click(
      within(bar()).getByRole("button", { name: "Save the change" }),
    );
    expect(
      await screen.findByText(
        "Saved. The NAS uses the new package sources now.",
        {},
        LONG,
      ),
    ).toBeInTheDocument();
    expect(
      seenCalls
        .filter((c) => c.call === "Apt.setSoftwareSettings")
        .map((c) => c.params),
    ).toEqual([{ proposed: false, partner: true }]);
    expect(callNames()).not.toContain("Apt.setUpdatesSettings");
    await waitFor(() => expect(callNames()).toContain("Apt.update"), LONG);
    expect(
      screen.getByRole("switch", {
        name: "Offer community-maintained updates",
      }),
    ).toBeChecked();
  });

  it("saves the automatic updates over the settings read just before, and they wait for Apply", async () => {
    const { user } = await updatesPage();
    await screen.findByText("6 updates ready", {}, LONG);
    await user.click(
      screen.getByRole("switch", {
        name: "Install security updates automatically",
      }),
    );
    await user.click(screen.getByRole("radio", { name: "Weekly" }));
    expect(bar()).toHaveTextContent(
      "Security updates do not install automatically and update e-mails weekly.",
    );
    expect(bar()).toHaveTextContent(
      "After you apply, security updates do not install by themselves. Install them here.",
    );
    expect(bar()).not.toHaveTextContent("change at once");
    await user.click(
      within(bar()).getByRole("button", { name: "Save 2 changes" }),
    );
    expect(
      await screen.findByText(
        "Saved. Apply the changes to use them.",
        {},
        LONG,
      ),
    ).toBeInTheDocument();
    const calls = callNames();
    expect(calls.indexOf("Apt.getUpdatesSettings", 3)).toBeLessThan(
      calls.indexOf("Apt.setUpdatesSettings"),
    );
    expect(
      seenCalls
        .filter((c) => c.call === "Apt.setUpdatesSettings")
        .map((c) => c.params),
    ).toEqual([{ unattendedupgrade: false, notificationschedule: "weekly" }]);
    expect(callNames()).not.toContain("Apt.setSoftwareSettings");
    expect(
      await screen.findByRole("region", { name: "Pending changes" }, LONG),
    ).toBeInTheDocument();
  });

  it("a normal user gets the only-administrators page, and no read", async () => {
    await renderApp({
      scenario: "user",
      signedIn: true,
      path: "/system/updatemgmt",
    });
    expect(
      await screen.findByText(
        "Only administrators can open this page.",
        {},
        LONG,
      ),
    ).toBeInTheDocument();
    expect(callNames().some((c) => c.startsWith("Apt."))).toBe(false);
  });
});
