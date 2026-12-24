// SPDX-License-Identifier: GPL-3.0-or-later
// System > Web interface (docs/design/redesign-system.md 4) through the whole app on the mock: the
// answer and the picture, nothing written on opening, each refusal keeping Save off with its reason on
// the row, a plain save as read-change-write read back, a change that moves this page reviewed in a
// dialog that shows the new address as a link and asks for "move", and a normal user's page.
import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { pageAt } from "../../test/networkAnswers.ts";
import { renderApp } from "../../test/renderApp.tsx";
import { callNames, seenCalls } from "../../test/server.ts";

const LONG = { timeout: 5000 };

async function webPage(scenario: "admin" | "httpsOn" = "admin") {
  const view = await renderApp({
    scenario,
    signedIn: true,
    path: "/system/workbench",
  });
  await screen.findByRole("heading", { name: "Web interface" }, LONG);
  await screen.findByRole("textbox", { name: "Port (HTTP)" }, LONG);
  return view;
}

const bar = () => screen.getByRole("region", { name: "Changes not saved" });
const writes = () =>
  seenCalls.filter((c) => c.call === "WebGui.setSettings").map((c) => c.params);

describe("Web interface", () => {
  it("says how the page is served and when it signs out, and writes nothing on opening", async () => {
    await webPage();
    expect(screen.getByText("Plain HTTP on port 80")).toBeVisible();
    expect(screen.getByText("Signs out after 6 minutes idle")).toBeVisible();
    expect(
      screen.getByRole("img", {
        name: /over plain HTTP, without encryption\.$/u,
      }),
    ).toBeInTheDocument();
    // The stored 6 minutes is not one of OMV's times: it is kept as its own choice.
    expect(
      screen.getByRole("combobox", { name: "Sign out when idle" }),
    ).toHaveTextContent("6 minutes");
    expect(callNames()).not.toContain("WebGui.setSettings");
    expect(
      screen.queryByRole("region", { name: "Changes not saved" }),
    ).toBeNull();
  });

  it("will not save HTTPS with no certificate, or with the two ports the same", async () => {
    const { user } = await webPage();
    // A switch only switches: HTTPS's rows stay in view, disabled while it is off, with one line.
    const reason = "Turn on Secure connection (HTTPS) to change these.";
    expect(
      screen.getByRole("textbox", { name: "Port (HTTPS)" }),
    ).toBeDisabled();
    expect(
      screen.getByRole("combobox", { name: "Certificate" }),
    ).toHaveAttribute("data-disabled");
    // Base UI's switch is a span: disabled is aria-disabled.
    expect(screen.getByRole("switch", { name: "HTTPS only" })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    expect(screen.getAllByText(reason)).toHaveLength(1);
    await user.click(
      screen.getByRole("switch", { name: "Secure connection (HTTPS)" }),
    );
    expect(screen.getByRole("textbox", { name: "Port (HTTPS)" })).toBeEnabled();
    expect(
      screen.getByRole("switch", { name: "HTTPS only" }),
    ).not.toHaveAttribute("aria-disabled");
    expect(screen.queryByText(reason)).toBeNull();
    expect(
      screen.getAllByText("Choose a certificate, or turn HTTPS off."),
    ).not.toHaveLength(0);
    const save = within(bar()).getByRole("button", {
      name: "Save the change",
    });
    expect(save).toHaveAttribute("aria-disabled", "true");

    await user.click(screen.getByRole("combobox", { name: "Certificate" }));
    await user.click(
      await screen.findByRole("option", { name: /^nas\.example\.org, / }),
    );
    expect(
      screen.queryByText("Choose a certificate, or turn HTTPS off."),
    ).toBeNull();
    const sslport = screen.getByRole("textbox", { name: "Port (HTTPS)" });
    await user.clear(sslport);
    await user.type(sslport, "80");
    expect(
      screen.getAllByText(
        "HTTP and HTTPS cannot use the same port. Choose another port.",
      ),
    ).not.toHaveLength(0);
    expect(
      within(bar()).getByRole("button", { name: /^Save/u }),
    ).toHaveAttribute("aria-disabled", "true");
    await user.click(within(bar()).getByRole("button", { name: /^Save/u }));
    expect(writes()).toEqual([]);
  });

  it("will not save HTTPS only with HTTPS off", async () => {
    const { user } = await webPage("httpsOn");
    expect(
      screen.getByText("HTTPS on port 443, plain HTTP on port 80"),
    ).toBeVisible();
    await user.click(screen.getByRole("switch", { name: "HTTPS only" }));
    await user.click(
      screen.getByRole("switch", { name: "Secure connection (HTTPS)" }),
    );
    // HTTPS only stays usable while it is on, so the refusal can be fixed where it is.
    expect(screen.getByRole("switch", { name: "HTTPS only" })).toBeChecked();
    expect(
      screen.getByRole("switch", { name: "HTTPS only" }),
    ).not.toHaveAttribute("aria-disabled");
    expect(
      screen.getAllByText(
        "HTTPS only needs HTTPS. Turn HTTPS on, or turn HTTPS only off.",
      ),
    ).not.toHaveLength(0);
    expect(
      within(bar()).getByRole("button", { name: /^(Save|Review)/u }),
    ).toHaveAttribute("aria-disabled", "true");
    expect(writes()).toEqual([]);
  });

  it("saves a new idle time over the settings read just before, and reads it back", async () => {
    const { user } = await webPage();
    await user.click(
      screen.getByRole("combobox", { name: "Sign out when idle" }),
    );
    await user.click(await screen.findByRole("option", { name: "Off" }));
    expect(bar()).toHaveTextContent("The idle sign-out changed.");
    expect(
      screen.getByText("Anyone at this browser stays signed in."),
    ).toBeVisible();
    const reads = callNames().filter((c) => c === "WebGui.getSettings").length;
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
      callNames().filter((c) => c === "WebGui.getSettings").length,
    ).toBeGreaterThan(reads);
    expect(writes()).toEqual([
      {
        port: 80,
        enablessl: false,
        sslport: 443,
        forcesslonly: false,
        sslcertificateref: "",
        timeout: 0,
      },
    ]);
    expect(
      await screen.findByText("Does not sign out when idle", {}, LONG),
    ).toBeVisible();
  });

  it("reviews a new port that moves this page: the new address as a link, and move typed", async () => {
    const { user } = await webPage();
    pageAt({ protocol: "http:", hostname: "nas.example.org", port: "" });
    const port = screen.getByRole("textbox", { name: "Port (HTTP)" });
    await user.clear(port);
    await user.type(port, "8080");
    expect(bar()).toHaveTextContent(
      "After you apply, this page stops answering at this address. Open it at http://nas.example.org:8080/ui/.",
    );
    await user.click(
      within(bar()).getByRole("button", { name: "Review the change…" }),
    );
    const dialog = await screen.findByRole("alertdialog", {}, LONG);
    await within(dialog).findByText("This change moves this page", {}, LONG);
    expect(
      within(dialog).getByRole("link", { name: /nas\.example\.org:8080/u }),
    ).toHaveAttribute("href", "http://nas.example.org:8080/ui/");
    const confirm = within(dialog).getByRole("button", {
      name: "Save the change",
    });
    expect(confirm).toHaveAttribute("aria-disabled", "true");
    await user.click(confirm);
    expect(writes()).toEqual([]);

    await user.type(
      within(dialog).getByRole("textbox", { name: "Type move to confirm" }),
      "move",
    );
    await user.click(confirm);
    expect(
      await screen.findByText(
        "Saved. Apply the changes to use them.",
        {},
        LONG,
      ),
    ).toBeInTheDocument();
    expect(writes()).toEqual([
      {
        port: 8080,
        enablessl: false,
        sslport: 443,
        forcesslonly: false,
        sslcertificateref: "",
        timeout: 6,
      },
    ]);
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(
      await screen.findByText("Plain HTTP on port 8080", {}, LONG),
    ).toBeVisible();
  });

  it("keeps the certificate it has when HTTPS is on", async () => {
    await webPage("httpsOn");
    expect(
      screen.getByRole("combobox", { name: "Certificate" }),
    ).toHaveTextContent(/^nas\.example\.org, valid until /u);
  });

  it("a normal user gets the only-administrators page, and no read", async () => {
    await renderApp({
      scenario: "user",
      signedIn: true,
      path: "/system/workbench",
    });
    expect(
      await screen.findByText(
        "Only administrators can open this page.",
        {},
        LONG,
      ),
    ).toBeInTheDocument();
    expect(callNames()).not.toContain("WebGui.getSettings");
    expect(callNames()).not.toContain("CertificateMgmt.getList");
  });
});
