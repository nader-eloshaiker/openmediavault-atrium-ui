// SPDX-License-Identifier: GPL-3.0-or-later
// Remote logging on the System logs page, through the whole app on MSW: off as OMV ships it, with
// the server's fields in view and disabled; turning it on asks for a host that is a name or an
// address; one write, which goes to the pending band; a read that fails says so and tries again.
import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderApp } from "../../test/renderApp.tsx";
import { callNames, seenCalls } from "../../test/server.ts";

const LONG = { timeout: 5000 };

async function logsPage(options: Parameters<typeof renderApp>[0] = {}) {
  const view = await renderApp({
    scenario: "admin",
    signedIn: true,
    path: "/diagnostics/system-logs",
    ...options,
  });
  await screen.findByRole("heading", { level: 1, name: "System logs" });
  return view;
}

const remote = () => screen.getByRole("region", { name: "Remote logging" });
const bar = () => screen.getByRole("region", { name: "Changes not saved" });

describe("Remote logging", () => {
  it("is off, keeps the server's fields in view and disabled, and writes nothing on opening", async () => {
    await logsPage();
    const toggle = await screen.findByRole(
      "switch",
      { name: "Send the log to another computer" },
      LONG,
    );
    expect(toggle).not.toBeChecked();
    expect(
      within(remote()).getByText("The system log stays on this NAS only."),
    ).toBeVisible();
    expect(
      within(remote()).getByText(
        "Turn on Send the log to another computer to change these.",
      ),
    ).toBeVisible();
    expect(screen.getByRole("textbox", { name: "Log server" })).toBeDisabled();
    expect(screen.getByRole("textbox", { name: "Port" })).toBeDisabled();
    expect(callNames()).not.toContain("Syslog.setSettings");
  });

  it("asks for a host name or an address, then saves once and reads it back", async () => {
    const { user } = await logsPage();
    await user.click(
      await screen.findByRole(
        "switch",
        { name: "Send the log to another computer" },
        LONG,
      ),
    );
    const host = screen.getByRole("textbox", { name: "Log server" });
    expect(host).toBeEnabled();
    await user.type(host, "logs example.org");
    // The bar does not repeat a host that is not one.
    expect(bar()).toHaveTextContent("Remote logging turned on.");
    expect(bar()).not.toHaveTextContent("logs example.org");
    await user.click(within(bar()).getByRole("button", { name: /^Save/u }));
    expect(
      (await screen.findAllByText("Enter a host name or an IP address."))
        .length,
    ).toBeGreaterThan(0);
    expect(callNames()).not.toContain("Syslog.setSettings");

    await user.clear(host);
    await user.type(host, "192.0.2.20");
    await user.click(screen.getByRole("radio", { name: "TCP" }));
    expect(bar()).toHaveTextContent("Remote logging turned on, to 192.0.2.20.");
    await user.click(within(bar()).getByRole("button", { name: /^Save/u }));
    expect(
      await screen.findByText(
        "Saved. Apply the changes to use them.",
        {},
        LONG,
      ),
    ).toBeInTheDocument();
    expect(
      seenCalls
        .filter((c) => c.call === "Syslog.setSettings")
        .map((c) => c.params),
    ).toEqual([
      { enable: true, host: "192.0.2.20", port: 514, protocol: "tcp" },
    ]);
    expect(
      await within(remote()).findByText("192.0.2.20:514", {}, LONG),
    ).toBeVisible();
  });

  it("says when the settings cannot be read, and tries again", async () => {
    const { user } = await logsPage({
      answers: {
        syslogGetSettings: { status: 500, message: "Something broke." },
      },
    });
    expect(
      await within(remote()).findByText(
        "Cannot read the remote logging settings.",
        {},
        LONG,
      ),
    ).toBeVisible();
    expect(within(remote()).getByText("Something broke.")).toBeVisible();
    expect(
      within(remote()).getByRole("button", { name: /try again/iu }),
    ).toBeEnabled();
    await user.click(
      within(remote()).getByRole("button", { name: /try again/iu }),
    );
  });

  it("shows a stored host as text", async () => {
    await logsPage({
      answers: {
        syslogGetSettings: {
          status: 200,
          value: {
            enable: true,
            host: "<img src=x onerror=alert(1)>",
            port: 514,
            protocol: "udp",
          },
        },
      },
    });
    expect(
      await within(remote()).findByText(
        "<img src=x onerror=alert(1)>:514",
        {},
        LONG,
      ),
    ).toBeVisible();
    expect(document.querySelector("img[src='x']")).toBeNull();
  });
});
