// SPDX-License-Identifier: GPL-3.0-or-later
// A person's SSH keys and their other system groups on their page (slice 20), on the remembering users
// mock: a pasted OpenSSH key is checked and kept in RFC 4716 form, Remove takes a key out, both are
// counted by the one save bar and sent with the account's setUser; a system group the person is in
// can be left, never joined, and every other one is kept.
import { CONTRACT_EXAMPLES } from "@atrium-ui/react-api-omv/examples";
import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { ScenarioName } from "../../mocks/scenarios.ts";
import { renderApp } from "../../test/renderApp.tsx";
import { calls, LONG, paramsOf } from "../../test/sharedFolderPage.ts";

const STORED = CONTRACT_EXAMPLES.userMgmtGetUser.withKey.value.sshpubkeys[0];
const DATA =
  "AAAAC3NzaC1lZDI1NTE5AAAAIOMqqnkVzrm0SdG6UOoqKLsabgH5C9okWi0dh2l9GKJl";
/** Another documentation key (ed25519, all zeros). */
const OTHER =
  "AAAAC3NzaC1lZDI1NTE5AAAAIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";

async function personPage(scenario: ScenarioName, name: string) {
  const app = await renderApp({
    signedIn: true,
    scenario,
    path: `/usermgmt/users/${name}`,
  });
  await screen.findByRole("heading", { level: 2, name: "Password" }, LONG);
  return app;
}

const section = (name: RegExp | string) =>
  screen
    .getByRole("heading", { level: 2, name })
    .closest("section") as HTMLElement;
const bar = () => screen.getByRole("region", { name: "Changes not saved" });
const saveButton = () =>
  within(bar()).getByRole("button", {
    name: /^Save (the change|\d+ changes)$/,
  });

/** Saves, confirms when the page asks, and gives what setUser was sent. */
async function save(user: Awaited<ReturnType<typeof personPage>>["user"]) {
  await user.click(saveButton());
  const confirm = screen.queryByRole("alertdialog");
  if (confirm !== null) {
    await user.click(
      within(confirm).getByRole("button", { name: /^Save|^Change/u }),
    );
  }
  await waitFor(() => expect(calls("UserMgmt.setUser")).toHaveLength(1), LONG);
  return paramsOf("UserMgmt.setUser")[0] as {
    groups: string[];
    sshpubkeys: string[];
  };
}

describe("a person's SSH keys (slice 20)", () => {
  it("adds a pasted key in RFC 4716 form and saves it with the account", async () => {
    const { user } = await personPage("usersSome", "alex");
    const keys = section("SSH keys");
    expect(keys).toHaveTextContent(/alex.? has no SSH keys\./u);
    await user.click(
      within(keys).getByRole("button", { name: "Add an SSH key…" }),
    );
    const dialog = await screen.findByRole("dialog", {
      name: /Add an SSH key for .?alex/u,
    });
    // Nothing pasted, then something that is not a key: the dialog says why and stays.
    await user.click(
      within(dialog).getByRole("button", { name: "Add the key" }),
    );
    expect(dialog).toHaveTextContent("Paste a public key.");
    await user.type(
      within(dialog).getByRole("textbox", { name: /^Public key/u }),
      "not a key",
    );
    await user.click(
      within(dialog).getByRole("button", { name: "Add the key" }),
    );
    expect(dialog).toHaveTextContent("This is not one public SSH key.");
    const field = within(dialog).getByRole("textbox", { name: /^Public key/u });
    await user.clear(field);
    await user.click(field);
    await user.paste(`ssh-ed25519 ${DATA} alex@laptop`);
    await user.click(
      within(dialog).getByRole("button", { name: "Add the key" }),
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(within(keys).getByText("alex@laptop")).toBeVisible();
    expect(within(keys).getByText("Added, not saved yet")).toBeVisible();
    expect(within(bar()).getByText(/Added 1 SSH key\./u)).toBeVisible();
    expect(calls("UserMgmt.setUser")).toHaveLength(0);

    const sent = await save(user);
    expect(sent.sshpubkeys).toEqual([
      `---- BEGIN SSH2 PUBLIC KEY ----\nComment: "alex@laptop"\n${DATA}\n---- END SSH2 PUBLIC KEY ----`,
    ]);
    expect(sent.groups).toEqual(
      expect.arrayContaining(["users", "openmediavault-admin", "family"]),
    );
    await waitFor(
      () => expect(within(keys).queryByText("Added, not saved yet")).toBeNull(),
      LONG,
    );
    expect(within(keys).getByText("alex@laptop")).toBeVisible();
  });

  it("refuses a key that is already in the list", async () => {
    const { user } = await personPage("usersSshStates", "morgan");
    const keys = section("SSH keys");
    expect(within(keys).getAllByRole("listitem")).toHaveLength(1);
    await user.click(
      within(keys).getByRole("button", { name: "Add an SSH key…" }),
    );
    const dialog = await screen.findByRole("dialog");
    await user.click(
      within(dialog).getByRole("textbox", { name: /^Public key/u }),
    );
    await user.paste(`ssh-ed25519 ${DATA} same key, new name`);
    await user.click(
      within(dialog).getByRole("button", { name: "Add the key" }),
    );
    expect(dialog).toHaveTextContent("This key is already in the list.");
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(
      screen.queryByRole("region", { name: "Changes not saved" }),
    ).toBeNull();
  });

  it("removes a key, says what stops working, and sends the others", async () => {
    const { user } = await personPage("usersSshStates", "morgan");
    const keys = section("SSH keys");
    await user.click(
      within(keys).getByRole("button", { name: "Add an SSH key…" }),
    );
    const dialog = await screen.findByRole("dialog");
    await user.click(
      within(dialog).getByRole("textbox", { name: /^Public key/u }),
    );
    await user.paste(`ssh-ed25519 ${OTHER}`);
    await user.click(
      within(dialog).getByRole("button", { name: "Add the key" }),
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await user.click(
      within(keys).getByRole("button", { name: /^Remove (?!Key 2)/u }),
    );
    expect(within(keys).getAllByRole("listitem")).toHaveLength(1);
    expect(within(bar()).getByText(/removed 1 SSH key/u)).toBeVisible();
    expect(bar()).toHaveTextContent(
      /signs in as .?morgan.? with the removed key stops working/u,
    );
    const sent = await save(user);
    expect(sent.sshpubkeys).toEqual([
      `---- BEGIN SSH2 PUBLIC KEY ----\n${OTHER}\n---- END SSH2 PUBLIC KEY ----`,
    ]);
    expect(sent.sshpubkeys).not.toContain(STORED);
  });
});

describe("a person's other system groups (slice 20)", () => {
  it("takes the person out of one, keeps the rest, and never adds one", async () => {
    const { user } = await personPage("usersSystemGroups", "alex");
    const sudo = await screen.findByRole(
      "switch",
      { name: /alex.? in .?sudo/u },
      LONG,
    );
    const docker = screen.getByRole("switch", { name: /alex.? in .?docker/u });
    expect(sudo).toBeChecked();
    expect(docker).toBeChecked();
    await user.click(sudo);
    expect(sudo).not.toBeChecked();
    expect(
      within(bar()).getByText(/left the system group .?sudo/iu),
    ).toBeVisible();
    // Turned back on, it is no change at all.
    await user.click(sudo);
    expect(
      screen.queryByRole("region", { name: "Changes not saved" }),
    ).toBeNull();
    await user.click(sudo);
    const sent = await save(user);
    expect(sent.groups).not.toContain("sudo");
    expect(sent.groups).toEqual(
      expect.arrayContaining(["users", "docker", "family"]),
    );
  });
});
