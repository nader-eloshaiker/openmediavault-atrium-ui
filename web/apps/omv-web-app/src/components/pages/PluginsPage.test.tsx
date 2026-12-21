// SPDX-License-Identifier: GPL-3.0-or-later
// System > Plugins (docs/design/redesign-system.md 9) through the whole app on the mock, where FTP, USB
// backup and ClamAV are installed for their plugin pages (pluginScenarios.ts): the answer line (how
// many installed, how many more on offer), nothing written on opening, an install behind its
// confirmation that runs as a task and updates the list, a removal that needs the plugin's name typed,
// markup in a description shown as text, the missing plugin list that points to Updates, and a normal
// user's page.
import type { Answers } from "@atrium-ui/react-api-omv/mocks";
import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { ScenarioName } from "../../mocks/scenarios.ts";
import { renderApp } from "../../test/renderApp.tsx";
import { callNames, seenCalls } from "../../test/server.ts";

const LONG = { timeout: 8000 };

async function pluginsPage(
  options: { scenario?: ScenarioName; answers?: Answers } = {},
) {
  const view = await renderApp({
    scenario: options.scenario ?? "admin",
    signedIn: true,
    path: "/system/plugins",
    ...(options.answers === undefined ? {} : { answers: options.answers }),
  });
  await screen.findByRole("heading", { level: 1, name: "Plugins" }, LONG);
  return view;
}

const installedList = () =>
  screen.getByRole("list", { name: "Installed plugins" });
const availableList = () =>
  screen.getByRole("list", { name: "Available plugins" });
const WRITES = ["Plugin.install", "Plugin.remove", "Apt.update"];
/** A script address, as a home page could carry one; built so it is no literal in the code. */
const SCRIPT_ADDRESS = ["javascript", "alert(1)"].join(":");

describe("Plugins", () => {
  it("says how many plugins are installed, lists them first, and writes nothing on opening", async () => {
    await pluginsPage();
    expect(
      await screen.findByText("7 plugins installed", {}, LONG),
    ).toBeVisible();
    expect(screen.getByText("8 more available")).toBeVisible();
    const installed = within(installedList()).getAllByRole("listitem");
    expect(
      installed.map((row) => row.querySelector(".font-mono")?.textContent),
    ).toEqual([
      "openmediavault-clamav",
      "openmediavault-ftp",
      "openmediavault-md",
      "openmediavault-nut",
      "openmediavault-podman",
      "openmediavault-usbbackup",
      "openmediavault-wol",
    ]);
    expect(within(availableList()).getAllByRole("listitem")).toHaveLength(8);
    expect(
      within(installedList()).getByRole("button", {
        name: "Remove openmediavault-nut…",
      }),
    ).toBeEnabled();
    expect(
      within(availableList()).getByRole("button", {
        name: "Install openmediavault-zfs…",
      }),
    ).toBeEnabled();
    expect(
      screen.getByRole("img", {
        name: /gets its plugins from openmediavault's package sources\.$/u,
      }),
    ).toBeInTheDocument();
    for (const write of WRITES) {
      expect(callNames()).not.toContain(write);
    }
  });

  it("searches the plugins and opens a plugin's details under its row", async () => {
    const { user } = await pluginsPage();
    await screen.findByText("7 plugins installed", {}, LONG);
    await user.type(
      screen.getByRole("searchbox", { name: "Search plugins" }),
      "ups",
    );
    expect(within(installedList()).getAllByRole("listitem")).toHaveLength(1);
    expect(
      screen.getByText("No available plugin matches the search."),
    ).toBeVisible();
    await user.click(
      screen.getByRole("button", { name: "Details of openmediavault-nut" }),
    );
    expect(
      await screen.findByText(
        "Watches a UPS and shuts the NAS down before its battery runs out.",
      ),
    ).toBeVisible();
    // The home page is the server's text, never a link (UI-3).
    expect(screen.getByText("https://www.openmediavault.org")).toBeVisible();
    expect(
      screen.queryByRole("link", { name: "https://www.openmediavault.org" }),
    ).toBeNull();
  });

  it("installs a plugin behind a confirmation, runs the task and updates the list", async () => {
    const { user } = await pluginsPage();
    await screen.findByText("7 plugins installed", {}, LONG);
    await user.click(
      screen.getByRole("button", { name: "Install openmediavault-zfs…" }),
    );
    const dialog = await screen.findByRole("alertdialog", {
      name: "Install openmediavault-zfs?",
    });
    expect(dialog).toHaveTextContent(
      "Services can restart while it installs. Its pages are in the classic interface.",
    );
    expect(callNames()).not.toContain("Plugin.install");
    await user.click(
      within(dialog).getByRole("button", { name: "Install plugin" }),
    );
    expect(
      seenCalls.filter((c) => c.call === "Plugin.install").map((c) => c.params),
    ).toEqual([{ packages: ["openmediavault-zfs"] }]);
    expect(
      await screen.findByText("openmediavault-zfs is installed.", {}, LONG),
    ).toBeVisible();
    // ZFS has its page here, so the link opens it, not the classic interface.
    expect(screen.getByRole("link", { name: "Open ZFS" })).toHaveAttribute(
      "href",
      "/ui/storage/zfs",
    );
    expect(
      screen.queryByText("Its pages are in the classic interface."),
    ).toBeNull();
    expect(
      await screen.findByText("8 plugins installed", {}, LONG),
    ).toBeVisible();
    expect(
      within(installedList()).getByRole("button", {
        name: "Remove openmediavault-zfs…",
      }),
    ).toBeVisible();
    // The output is in the shared task dialog.
    await user.click(screen.getByRole("button", { name: "Show output" }));
    const output = await screen.findByRole("dialog", {
      name: "Installing openmediavault-zfs",
    });
    expect(
      await within(output).findByText(/Setting up openmediavault-zfs/u),
    ).toBeInTheDocument();
  });

  it("removes a plugin only after its name is typed, says what goes, and updates the list", async () => {
    const { user } = await pluginsPage();
    await screen.findByText("7 plugins installed", {}, LONG);
    await user.click(
      screen.getByRole("button", { name: "Remove openmediavault-nut…" }),
    );
    const dialog = await screen.findByRole("alertdialog", {
      name: "Remove openmediavault-nut?",
    });
    expect(dialog).toHaveTextContent(
      "The plugin is removed together with its settings. You cannot undo this.",
    );
    expect(dialog).toHaveTextContent(
      "Its settings in openmediavault's configuration.",
    );
    expect(dialog).toHaveTextContent("Its pages in the classic interface.");
    expect(dialog).toHaveTextContent(
      "Your files on the disks and in the shared folders.",
    );
    const confirm = within(dialog).getByRole("button", {
      name: "Remove plugin",
    });
    expect(confirm).toHaveAttribute("aria-disabled", "true");
    const field = within(dialog).getByRole("textbox", {
      name: "Type nut to confirm.",
    });
    await user.type(field, "nu");
    await user.click(confirm);
    expect(callNames()).not.toContain("Plugin.remove");
    await user.type(field, "t");
    expect(confirm).not.toHaveAttribute("aria-disabled", "true");
    await user.click(confirm);
    expect(
      seenCalls.filter((c) => c.call === "Plugin.remove").map((c) => c.params),
    ).toEqual([{ packages: ["openmediavault-nut"] }]);
    expect(
      await screen.findByText(
        "openmediavault-nut is removed, with its settings.",
        {},
        LONG,
      ),
    ).toBeVisible();
    expect(
      await screen.findByText("6 plugins installed", {}, LONG),
    ).toBeVisible();
    expect(
      within(availableList()).getByRole("button", {
        name: "Install openmediavault-nut…",
      }),
    ).toBeVisible();
  });

  it("takes RAID out of the menu once openmediavault-md is removed", async () => {
    const { user } = await pluginsPage();
    await screen.findByText("7 plugins installed", {}, LONG);
    const menu = screen.getByRole("navigation", { name: "Main navigation" });
    // The index lists this page's area; Storage's pages show from its tile on the rail.
    await user.click(within(menu).getByRole("button", { name: "Storage" }));
    await waitFor(() =>
      expect(menu.querySelector('a[href="/ui/storage/md"]')).not.toBeNull(),
    );
    await user.click(
      screen.getByRole("button", { name: "Remove openmediavault-md…" }),
    );
    const dialog = await screen.findByRole("alertdialog", {
      name: "Remove openmediavault-md?",
    });
    await user.type(
      within(dialog).getByRole("textbox", { name: "Type md to confirm." }),
      "md",
    );
    await user.click(
      within(dialog).getByRole("button", { name: "Remove plugin" }),
    );
    expect(
      await screen.findByText(
        "openmediavault-md is removed, with its settings.",
        {},
        LONG,
      ),
    ).toBeVisible();
    await waitFor(
      () => expect(menu.querySelector('a[href="/ui/storage/md"]')).toBeNull(),
      LONG,
    );
  });

  it("keeps the other plugins' buttons unavailable while one installs", async () => {
    const { user } = await pluginsPage({
      answers: {
        execGetOutput: ({ params }) => ({
          status: 200,
          value: {
            filename: (params as { filename: string }).filename,
            pos: 0,
            output: "",
            pendingOutput: false,
            running: true,
          },
        }),
      },
    });
    await screen.findByText("7 plugins installed", {}, LONG);
    await user.click(
      screen.getByRole("button", { name: "Install openmediavault-snmp…" }),
    );
    await user.click(
      within(
        await screen.findByRole("alertdialog", {
          name: "Install openmediavault-snmp?",
        }),
      ).getByRole("button", { name: "Install plugin" }),
    );
    expect(
      await screen.findByText(
        "Installing openmediavault-snmp… Services can restart while it runs.",
        {},
        LONG,
      ),
    ).toBeVisible();
    const other = screen.getByRole("button", {
      name: "Remove openmediavault-nut…",
    });
    expect(other).toHaveAttribute("aria-disabled", "true");
    expect(other).toHaveAccessibleDescription(
      "Wait until the work on openmediavault-snmp has finished.",
    );
    await user.click(other);
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });

  it("shows a description with markup as text", async () => {
    const hostile =
      '<script>alert("x")</script> <b>bold</b> <img src=x onerror=alert(1)>';
    const { user } = await pluginsPage({
      answers: {
        pluginGetList: {
          status: 200,
          value: {
            total: 1,
            data: [
              {
                name: "openmediavault-example",
                version: "8.0.0",
                summary: hostile,
                extendeddescription: hostile,
                pluginsection: "<i>tools</i>",
                pluginarchitecture: [],
                installed: false,
                repository: "",
                maintainer: hostile,
                homepage: SCRIPT_ADDRESS,
              },
            ],
          },
        },
      },
    });
    expect(
      await screen.findByText("No plugins installed", {}, LONG),
    ).toBeVisible();
    const list = availableList();
    expect(within(list).getAllByText(hostile)[0]).toBeVisible();
    expect(within(list).getByText("<i>tools</i>")).toBeVisible();
    await user.click(
      screen.getByRole("button", {
        name: "Details of openmediavault-example",
      }),
    );
    await waitFor(() => {
      for (const text of within(list).getAllByText(hostile)) {
        expect(text).toBeVisible();
      }
    });
    expect(within(list).getAllByText(hostile)).toHaveLength(2);
    expect(within(list).getByText(SCRIPT_ADDRESS)).toBeVisible();
    expect(list.querySelector("script, b, i, img, a")).toBeNull();
  });

  it("points to Updates when the NAS has no plugin list yet, and a check there gets one", async () => {
    const { user } = await pluginsPage({ scenario: "updatesNotChecked" });
    expect(
      await screen.findByText("No plugin list yet", {}, LONG),
    ).toBeVisible();
    expect(
      screen.getByText(
        "The NAS has not refreshed its package lists yet, so it has no list of plugins. Check for updates to get one.",
      ),
    ).toBeVisible();
    expect(
      screen.getByRole("link", {
        name: "Check for updates on the Updates page",
      }),
    ).toHaveAttribute("href", "/ui/system/updatemgmt");
    expect(screen.queryByText("Cannot read the plugins.")).toBeNull();
    expect(
      screen.queryByRole("list", { name: "Available plugins" }),
    ).toBeNull();
    expect(callNames()).not.toContain("Apt.update");
    await user.click(
      screen.getByRole("link", {
        name: "Check for updates on the Updates page",
      }),
    );
    await screen.findByRole("heading", { level: 1, name: "Updates" }, LONG);
    await user.click(
      await screen.findByRole("button", { name: /^Check for updates/u }, LONG),
    );
    expect(await screen.findByText(/^Checked at /u, {}, LONG)).toBeVisible();
    await user.click(
      within(
        screen.getByRole("navigation", { name: "Main navigation" }),
      ).getByRole("link", { name: "Plugins" }),
    );
    expect(
      await screen.findByText("7 plugins installed", {}, LONG),
    ).toBeVisible();
  });

  it("points to Updates when the plugin list is empty", async () => {
    await pluginsPage({ answers: { pluginGetList: "none" } });
    expect(
      await screen.findByText("No plugins on offer", {}, LONG),
    ).toBeVisible();
    expect(
      screen.getByRole("link", {
        name: "Check for updates on the Updates page",
      }),
    ).toHaveAttribute("href", "/ui/system/updatemgmt");
  });

  it("says when the plugins cannot be read, with the server's message", async () => {
    await pluginsPage({
      answers: {
        pluginGetList: { status: 500, message: "The disk is full." },
      },
    });
    expect(
      await screen.findByText("Cannot read the plugins.", {}, LONG),
    ).toBeVisible();
    expect(screen.getByText("The disk is full.")).toBeVisible();
  });

  it("a normal user gets the only-administrators page, and no read", async () => {
    await renderApp({
      scenario: "user",
      signedIn: true,
      path: "/system/plugins",
    });
    expect(
      await screen.findByText(
        "Only administrators can open this page.",
        {},
        LONG,
      ),
    ).toBeInTheDocument();
    expect(callNames().some((c) => c.startsWith("Plugin."))).toBe(false);
  });
});
