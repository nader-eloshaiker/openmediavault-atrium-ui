// SPDX-License-Identifier: GPL-3.0-or-later
// A plugin's Page setup through the whole app on the mock (pageSetupScenarios.ts): a change that
// asks less asks first, the export is a file the browser builds, a file for another plugin is refused
// with the reason, and a reset asks before it removes the corrections.
import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { BASE_PAGE_SETUPS } from "../../mocks/pageSetupScenarios.ts";
import { answerPlugins } from "../../test/plugins.ts";
import { renderApp } from "../../test/renderApp.tsx";
import { callNames, seenCalls } from "../../test/server.ts";

const LONG = { timeout: 8000 };
const USB = "openmediavault-usbbackup";

async function open(path: string, scenario: "admin" | "user" = "admin") {
  const view = await renderApp({ scenario, signedIn: true, path });
  const state = answerPlugins({ session: view.mock });
  return { ...view, state };
}

const sets = () =>
  callNames().filter((c) => c === "AtriumUi.setPageSetupCorrections");

async function openDelete(user: Awaited<ReturnType<typeof open>>["user"]) {
  const list = await screen.findByRole("list", { name: "Changes" }, LONG);
  await user.click(within(list).getByRole("button", { name: /^Delete/u }));
  return screen.findByRole("dialog", { name: "Delete" });
}

describe("Page setup", () => {
  it("shows each change with its kind, what it asks and where that comes from", async () => {
    await open("/add-ons/usbbackup/page-setup");
    await screen.findByRole("heading", { level: 1, name: "Page setup" }, LONG);
    const list = screen.getByRole("list", { name: "Changes" });
    const row = within(list)
      .getByRole("button", { name: /^Delete/u })
      .closest("li") as HTMLElement;
    expect(row).toHaveTextContent(
      "Can erase data · Asks to type the shared folder",
    );
    expect(row).toHaveTextContent(
      "This may erase data that cannot be recovered.",
    );
    expect(row).toHaveTextContent("From the plugin's own pages");
    expect(screen.getByRole("list", { name: "Pages" })).toHaveTextContent(
      "Opens here",
    );
  });

  it("asks first before a change asks less, and keeps the edit on going back", async () => {
    const { user, state } = await open("/add-ons/usbbackup/page-setup");
    let dialog = await openDelete(user);
    await user.click(within(dialog).getByRole("combobox", { name: "Kind" }));
    await user.click(
      await screen.findByRole("option", { name: "Removes access" }),
    );
    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    dialog = await screen.findByRole("dialog", {
      name: "Ask less before this change?",
    });
    expect(dialog).toHaveTextContent(
      "Deleting an entry of USB Backup will no longer ask you to type its name.",
    );
    expect(sets()).toEqual([]);
    await user.click(within(dialog).getByRole("button", { name: "Go back" }));
    dialog = await screen.findByRole("dialog", { name: "Delete" });
    expect(
      within(dialog).getByRole("combobox", { name: "Kind" }),
    ).toHaveTextContent("Removes access");
    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    await user.click(await screen.findByRole("button", { name: "Ask less" }));
    await waitFor(() => expect(state.pageSetup.has(USB)).toBe(true));
    expect(state.pageSetup.get(USB)?.calls).toEqual({
      "UsbBackup.delete": {
        destructive: { kind: "access", lost: "Only its settings are removed." },
      },
    });
    const row = (
      await screen.findByText("Removes access · Asks to confirm", {}, LONG)
    ).closest("li") as HTMLElement;
    expect(row).toHaveTextContent("Your correction");
    expect(
      await screen.findByText(/with your corrections/u, {}, LONG),
    ).toBeInTheDocument();
  });

  it("saves a change that asks more without asking first", async () => {
    const { user, state } = await open("/add-ons/ftp/page-setup");
    const list = await screen.findByRole("list", { name: "Changes" }, LONG);
    await user.click(
      within(list).getByRole("button", { name: /^Delete share/u }),
    );
    const dialog = await screen.findByRole("dialog", { name: "Delete share" });
    await user.click(within(dialog).getByRole("combobox", { name: "Kind" }));
    await user.click(
      await screen.findByRole("option", { name: "Can erase data" }),
    );
    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(
        state.pageSetup.get("openmediavault-ftp")?.calls?.["FTP.deleteShare"]
          ?.destructive?.kind,
      ).toBe("data"),
    );
  });

  it("exports the page setup as a file the browser builds", async () => {
    const saved: Blob[] = [];
    const createObjectURL = vi.fn((blob: Blob) => {
      saved.push(blob);
      return "blob:page-setup";
    });
    vi.stubGlobal(
      "URL",
      Object.assign(URL, { createObjectURL, revokeObjectURL: vi.fn() }),
    );
    const clicked: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      clicked.push(this.download);
    });
    try {
      const { user } = await open("/add-ons/usbbackup/page-setup");
      await screen.findByRole("list", { name: "Changes" }, LONG);
      const before = seenCalls.length;
      await user.click(screen.getByRole("button", { name: "Export" }));
      await waitFor(() => expect(clicked).toHaveLength(1));
      expect(clicked[0]).toBe("openmediavault-usbbackup.page-setup.json");
      const text = await saved[0]!.text();
      expect(JSON.parse(text)).toMatchObject({
        format: 1,
        package: USB,
        calls: {
          "UsbBackup.delete": {
            destructive: { kind: "data", typeField: "sharedfoldername" },
          },
        },
      });
      expect(seenCalls.length).toBe(before);
    } finally {
      vi.restoreAllMocks();
      vi.unstubAllGlobals();
    }
  });

  it("refuses a file for another plugin with the reason, and sends nothing", async () => {
    const { user } = await open("/add-ons/usbbackup/page-setup");
    await screen.findByRole("list", { name: "Changes" }, LONG);
    const ftp = BASE_PAGE_SETUPS["openmediavault-ftp"]!.pageSetup;
    const file = new File([JSON.stringify(ftp)], "ftp.page-setup.json", {
      type: "application/json",
    });
    const input =
      document.querySelector<HTMLInputElement>('input[type="file"]')!;
    await user.upload(input, file);
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("The file was not imported");
    expect(alert).toHaveTextContent(
      "The file is the page setup of openmediavault-ftp, not of openmediavault-usbbackup.",
    );
    expect(sets()).toEqual([]);
  });

  it("shows the tool's refusal of an imported file in its words", async () => {
    const { user, state } = await open("/add-ons/usbbackup/page-setup");
    await screen.findByRole("list", { name: "Changes" }, LONG);
    const bad = {
      ...BASE_PAGE_SETUPS[USB]!.pageSetup,
      calls: { "UsbBackup.format": { destructive: { kind: "none" } } },
    };
    const input =
      document.querySelector<HTMLInputElement>('input[type="file"]')!;
    await user.upload(
      input,
      new File([JSON.stringify(bad)], "usb.page-setup.json"),
    );
    expect(await screen.findByRole("alert", {}, LONG)).toHaveTextContent(
      "it names the call UsbBackup.format, which the plugin's services do not offer",
    );
    expect(state.pageSetup.size).toBe(0);
  });

  it("asks before a reset, then goes back to the plugin's own setup", async () => {
    const { user, state } = await open("/add-ons/usbbackup/page-setup");
    const reset = await screen.findByRole(
      "button",
      { name: "Reset to the plugin's setup" },
      LONG,
    );
    expect(reset).toBeDisabled();
    // A correction from an import that asks more.
    const more = structuredClone(BASE_PAGE_SETUPS[USB]!.pageSetup);
    more.calls = {
      ...more.calls,
      "UsbBackup.set": { destructive: { kind: "service" } },
    };
    await user.upload(
      document.querySelector<HTMLInputElement>('input[type="file"]')!,
      new File([JSON.stringify(more)], "usb.page-setup.json"),
    );
    await waitFor(() => expect(state.pageSetup.has(USB)).toBe(true));
    await waitFor(() => expect(reset).toBeEnabled());
    await user.click(reset);
    const dialog = await screen.findByRole("alertdialog");
    expect(dialog).toHaveTextContent("Reset the page setup of USB Backup?");
    expect(state.pageSetup.has(USB)).toBe(true);
    await user.click(within(dialog).getByRole("button", { name: "Reset" }));
    await waitFor(() => expect(state.pageSetup.has(USB)).toBe(false));
    expect(callNames()).toContain("AtriumUi.resetPageSetupCorrections");
  });

  it("is for administrators only", async () => {
    await open("/add-ons/usbbackup/page-setup", "user");
    expect(
      await screen.findByRole(
        "heading",
        { level: 1, name: "Page setup" },
        LONG,
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Changes" })).toBeNull();
    expect(callNames().filter((c) => c.startsWith("AtriumUi."))).toEqual([]);
  });

  it("is linked from the plugin's home page and its Add-ons row", async () => {
    await open("/add-ons/usbbackup/home");
    expect(
      await screen.findByRole("link", { name: "Page setup" }, LONG),
    ).toHaveAttribute("href", "/ui/add-ons/usbbackup/page-setup");
  });
});
