// SPDX-License-Identifier: GPL-3.0-or-later
// System > Notifications (docs/design/redesign-system.md 6) through the whole app on the mock: the
// answer, nothing written on opening, a mail save that asks for the password and sends it once, a save
// with sign-in off that sends none, no password left in the page, the caches, storage or the session
// memory after a save (UI-6), the test message unavailable while changes are unsaved and its one call
// when available, the events saved as read-change-write with every event sent, event titles as text,
// and a normal user's page.
import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { App } from "../../app.ts";
import type { ScenarioName } from "../../mocks/scenarios.ts";
import { systemSession } from "../../system/systemSession.ts";
import { renderApp } from "../../test/renderApp.tsx";
import { markupOf, watchStorage } from "../../test/secrets.ts";
import { callNames, seenCalls } from "../../test/server.ts";

const LONG = { timeout: 5000 };
// Typed into the mock only.
const TYPED = "typed-Mail-pw7";

async function notificationsPage(
  scenario: ScenarioName = "alertsConfigured",
  answers?: NonNullable<Parameters<typeof renderApp>[0]>["answers"],
) {
  const view = await renderApp({
    scenario,
    signedIn: true,
    path: "/system/notification",
    answers,
  });
  await screen.findByRole("heading", { name: "Notifications" }, LONG);
  await screen.findByRole("textbox", { name: "SMTP server" }, LONG);
  await screen.findByRole("group", { name: "Send email about" }, LONG);
  return view;
}

const bar = () => screen.getByRole("region", { name: "Changes not saved" });
const saveButton = () =>
  within(bar()).getByRole("button", {
    name: /^(Save the change|Save \d+ changes)$/u,
  });
const testButton = () =>
  screen.getByRole("button", { name: /^Send a test message/u });
const paramsOf = (call: string) =>
  seenCalls.filter((c) => c.call === call).map((c) => c.params);

const cachesOf = (app: App) =>
  JSON.stringify([
    app.queryClient
      .getQueryCache()
      .getAll()
      .map((q) => q.state.data),
    app.queryClient
      .getMutationCache()
      .getAll()
      .map((m) => [m.state.variables, m.state.data]),
  ]);

describe("Notifications", () => {
  it("says where mail goes, says a save needs the password, and writes nothing on opening", async () => {
    await notificationsPage();
    expect(screen.getByText("On")).toBeVisible();
    expect(
      screen.getByText("Email to admin@example.com through smtp.example.com"),
    ).toBeVisible();
    expect(
      screen.getByRole("img", {
        name: /sends email through smtp\.example\.com to admin@example\.com\.$/u,
      }),
    ).toBeInTheDocument();
    // The stored password is said, never shown, and the row says each save asks for it.
    expect(screen.getByText("Set")).toBeVisible();
    expect(screen.getByText("Each save asks for it again.")).toBeVisible();
    expect(
      screen.getByRole("checkbox", { name: "Authentication" }),
    ).toBeChecked();
    expect(
      screen.getByRole("checkbox", { name: "S.M.A.R.T." }),
    ).not.toBeChecked();
    expect(callNames()).toContain("EmailNotification.get");
    expect(callNames()).toContain("Notification.getList");
    for (const write of [
      "EmailNotification.set",
      "EmailNotification.sendTestEmail",
      "Notification.setList",
    ]) {
      expect(callNames()).not.toContain(write);
    }
    expect(
      screen.queryByRole("region", { name: "Changes not saved" }),
    ).toBeNull();
  });

  it("asks for the email password in the save bar, sends it once, and keeps it nowhere", async () => {
    const { user, mock, app } = await notificationsPage();
    const storage = watchStorage();
    const also = screen.getByRole("textbox", { name: "Also to" });
    await user.type(also, "ops@example.com");
    expect(bar()).toHaveTextContent("The second recipient changed.");
    expect(bar()).toHaveTextContent(
      "The NAS uses the new email settings after you apply them.",
    );
    const field = within(bar()).getByLabelText(
      "Type the email password again",
      {
        selector: "input",
      },
    );
    // Not typed: the save stops before any write.
    await user.click(saveButton());
    expect(
      await screen.findAllByText("Type the email password again."),
    ).not.toHaveLength(0);
    expect(paramsOf("EmailNotification.set")).toEqual([]);

    const reads = callNames().filter(
      (c) => c === "EmailNotification.get",
    ).length;
    await user.type(field, TYPED);
    await user.click(saveButton());
    expect(
      await screen.findByText(
        "Saved. Apply the changes to use them.",
        {},
        LONG,
      ),
    ).toBeInTheDocument();
    // Read just before the write, then one write with all ten fields.
    expect(
      callNames().filter((c) => c === "EmailNotification.get").length,
    ).toBeGreaterThan(reads);
    expect(paramsOf("EmailNotification.set")).toEqual([
      {
        enable: true,
        server: "smtp.example.com",
        port: 587,
        tls: "starttls",
        sender: "nas@example.com",
        primaryemail: "admin@example.com",
        secondaryemail: "ops@example.com",
        authenable: true,
        username: "example-smtp-user",
        password: TYPED,
      },
    ]);
    expect(paramsOf("Notification.setList")).toEqual([]);
    expect(mock.system?.mail.secondaryemail).toBe("ops@example.com");
    expect(mock.system?.mail.passwordStored).toBe(true);
    // Nothing keeps the password: not the page, the address, storage, the caches or the session memory.
    await waitFor(() => expect(markupOf()).not.toContain(TYPED));
    expect(markupOf()).not.toContain("EXAMPLE-PASSWORD");
    expect(window.location.href).not.toContain(TYPED);
    expect(storage.wrote(TYPED)).toBe(false);
    await waitFor(() => {
      const caches = cachesOf(app);
      expect(caches).not.toContain(TYPED);
      expect(caches).not.toContain("EXAMPLE-PASSWORD");
    });
    expect(JSON.stringify(systemSession.getState())).not.toContain(TYPED);
    // Read back, with the test waiting for the apply that postfix needs first.
    expect(
      await screen.findByText(
        "Email to admin@example.com and ops@example.com through smtp.example.com",
        {},
        LONG,
      ),
    ).toBeVisible();
    expect(
      await screen.findByText(
        "Apply the pending changes first, because the test uses the applied settings.",
        {},
        LONG,
      ),
    ).toBeVisible();
    expect(testButton()).toHaveAttribute("aria-disabled", "true");
    expect(screen.getByText("Not applied")).toBeInTheDocument();
  }, 30_000);

  it("turned sign-in off: no password is asked or sent, and the bar says the stored one goes", async () => {
    const { user, mock } = await notificationsPage();
    const reason = "Turn on Sign in to the server to change these.";
    expect(screen.queryByText(reason)).toBeNull();
    expect(screen.getByRole("textbox", { name: "User name" })).toBeEnabled();
    await user.click(
      screen.getByRole("switch", { name: "Sign in to the server" }),
    );
    // A switch only switches: the sign-in rows stay, disabled, with one line that says why.
    expect(screen.getByRole("textbox", { name: "User name" })).toBeDisabled();
    expect(screen.getAllByText(reason)).toHaveLength(1);
    expect(bar()).toHaveTextContent("Sign-in turned off.");
    expect(bar()).toHaveTextContent("The stored email password is removed.");
    expect(within(bar()).queryByLabelText(/password/iu)).toBeNull();
    await user.click(saveButton());
    expect(
      await screen.findByText(
        "Saved. Apply the changes to use them.",
        {},
        LONG,
      ),
    ).toBeInTheDocument();
    expect(paramsOf("EmailNotification.set")).toEqual([
      expect.objectContaining({ authenable: false, password: "" }),
    ]);
    expect(mock.system?.mail.passwordStored).toBe(false);
  }, 30_000);

  it("offers the test message only with nothing unsaved, and sends it once", async () => {
    const { user } = await notificationsPage();
    expect(testButton()).not.toHaveAttribute("aria-disabled", "true");
    await user.click(screen.getByRole("checkbox", { name: "S.M.A.R.T." }));
    expect(testButton()).toHaveAttribute("aria-disabled", "true");
    expect(
      screen.getByText(
        "Save or discard your changes first, because the test uses the saved settings.",
      ),
    ).toBeVisible();
    await user.click(testButton());
    expect(callNames()).not.toContain("EmailNotification.sendTestEmail");

    await user.click(within(bar()).getByRole("button", { name: "Discard" }));
    expect(testButton()).not.toHaveAttribute("aria-disabled", "true");
    await user.click(testButton());
    expect(
      await screen.findByText(
        "Sent. Check the inbox of admin@example.com. A message can take a minute or land in spam.",
        {},
        LONG,
      ),
    ).toBeVisible();
    expect(
      callNames().filter((c) => c === "EmailNotification.sendTestEmail"),
    ).toHaveLength(1);
    expect(
      screen.getByRole("img", { name: /sent a test message through/u }),
    ).toBeInTheDocument();
  }, 30_000);

  it("saves the events over the list read just before, sending every event", async () => {
    const { user, mock } = await notificationsPage();
    await user.click(screen.getByRole("checkbox", { name: "Load average" }));
    expect(bar()).toHaveTextContent("1 event changed.");
    // An events save alone asks for no password.
    expect(within(bar()).queryByLabelText(/password/iu)).toBeNull();
    // Changed elsewhere since the page read the list: kept as it is now.
    const misc = mock.system?.events.find((e) => e.id === "misc");
    if (misc !== undefined) {
      misc.enable = false;
    }
    await user.click(saveButton());
    expect(
      await screen.findByText(
        "Saved. Apply the changes to use them.",
        {},
        LONG,
      ),
    ).toBeInTheDocument();
    expect(paramsOf("EmailNotification.set")).toEqual([]);
    const [sent] = paramsOf("Notification.setList") as {
      id: string;
      uuid: string;
      enable: boolean;
    }[][];
    expect(sent?.map((e) => e.id)).toEqual([
      "authentication",
      "misc",
      "apt",
      "monitprocevents",
      "monitloadavg",
      "monitcpuusage",
      "monitmemoryusage",
      "monitfilesystems",
      "smartmontools",
    ]);
    expect(sent?.find((e) => e.id === "misc")?.enable).toBe(false);
    expect(sent?.find((e) => e.id === "monitloadavg")).toEqual({
      uuid: "fa4b1c66-ef79-11e5-87a0-0002b3a176b4",
      id: "monitloadavg",
      enable: true,
    });
    expect(sent?.find((e) => e.id === "authentication")?.enable).toBe(true);
    await waitFor(() =>
      expect(
        screen.getByRole("checkbox", { name: "Load average" }),
      ).toBeChecked(),
    );
  }, 30_000);

  it("shows mail off with the test unavailable, and event titles as text", async () => {
    const hostile = '<img src=x onerror="alert(1)">';
    await notificationsPage("admin", {
      notificationGetList: () => ({
        status: 200,
        value: [
          {
            uuid: "00000000-0000-4000-8000-000000000030",
            id: "authentication",
            enable: true,
            title: hostile,
            type: "System",
          },
        ],
      }),
    });
    const answer = screen.getByText("The NAS sends no email").closest("p");
    expect(answer).toHaveTextContent(/^Off/u);
    expect(
      screen.getByText("Turn on email notifications and save first."),
    ).toBeVisible();
    expect(screen.getByRole("checkbox", { name: hostile })).toBeChecked();
    expect(document.querySelector("img[src='x']")).toBeNull();
  });

  it("a normal user gets the only-administrators page, and no mail read", async () => {
    await renderApp({
      scenario: "user",
      signedIn: true,
      path: "/system/notification",
    });
    expect(
      await screen.findByText(
        "Only administrators can open this page.",
        {},
        LONG,
      ),
    ).toBeInTheDocument();
    expect(callNames()).not.toContain("EmailNotification.get");
    expect(callNames()).not.toContain("Notification.getList");
  });
});
