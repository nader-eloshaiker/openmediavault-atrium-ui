// SPDX-License-Identifier: GPL-3.0-or-later
// A shared folder's File permissions page (slice 23) on the contract's examples: its states (loading,
// the server's words on a failure with Try again, a file system that is not mounted, populated), the
// request each choice sends, a cleared entry that waits for Replace existing entries, the one
// confirmation's words, the task's run and the read after it, and a name with markup drawn as text.
import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderApp } from "../../test/renderApp.tsx";
import { seenCalls } from "../../test/server.ts";
import { folderUuid } from "../../test/sharedFolderPage.ts";

const UUID = "00000000-0000-4000-8000-000000000001";
const PATH = `/storage/shared-folders/${UUID}/permissions`;
const LONG = { timeout: 15000 };

const calls = (call: string) => seenCalls.filter((c) => c.call === call);
const lastParams = (call: string) => calls(call).at(-1)?.params;

async function open(options: Parameters<typeof renderApp>[0] = {}) {
  const app = await renderApp({ signedIn: true, path: PATH, ...options });
  return app;
}
async function populated(options: Parameters<typeof renderApp>[0] = {}) {
  const app = await open(options);
  await screen.findByRole(
    "heading",
    { level: 2, name: "Users and groups" },
    LONG,
  );
  return app;
}

const row = (name: string) =>
  screen.getByRole("radiogroup", {
    name: new RegExp(`^Permissions for .?${name}.?$`),
  });
const choose = (name: string, value: string) =>
  within(row(name)).getByRole("radio", { name: value });
const SAVE = /^Save (the change|\d+ changes)$/;
const saveButton = () => screen.getByRole("button", { name: SAVE });

describe("reading", () => {
  it("shows the skeleton, then the owner, the group, the permissions and the entries", async () => {
    await open();
    expect(
      await screen.findByText("Reading the file permissions…", {}, LONG),
    ).toBeInTheDocument();
    await screen.findByRole(
      "heading",
      { level: 2, name: "Users and groups" },
      LONG,
    );
    expect(lastParams("ShareMgmt.getFileACL")).toEqual({
      uuid: UUID,
      file: "/",
    });
    expect(
      screen.getByText(/Who can open it decides whom the SMB and rsync/),
    ).toBeVisible();
    expect(screen.getByRole("combobox", { name: "Owner" })).toHaveTextContent(
      "root",
    );
    const other = screen.getByRole("group", { name: "Everyone else can" });
    expect(within(other).getByRole("checkbox", { name: "Read" })).toBeChecked();
    expect(
      within(other).getByRole("checkbox", { name: "Write" }),
    ).not.toBeChecked();
    expect(choose("alex", "Read and write")).toBeChecked();
    expect(choose("family", "Read-only")).toBeChecked();
    expect(choose("sam", "Not set")).toBeChecked();
    // System accounts wait behind their disclosure.
    expect(
      screen.getByRole("button", { name: "8 system users and groups" }),
    ).toBeVisible();
    // Nothing changed: no save bar, and nothing written on opening.
    expect(
      screen.queryByRole("button", { name: /^Save/ }),
    ).not.toBeInTheDocument();
    expect(calls("ShareMgmt.setFileACL")).toHaveLength(0);
  });

  it("shows the server's words and reads again on Try again", async () => {
    await open({
      answers: {
        shareMgmtGetFileACL: { status: 500, message: "getfacl: failed." },
      },
    });
    expect(
      await screen.findByText("Cannot read the file permissions.", {}, LONG),
    ).toBeVisible();
    expect(screen.getByText("getfacl: failed.")).toBeVisible();
    const before = calls("ShareMgmt.getFileACL").length;
    screen.getByRole("button", { name: /Try again/ }).click();
    await waitFor(() =>
      expect(calls("ShareMgmt.getFileACL").length).toBeGreaterThan(before),
    );
  });

  it("says a folder on a file system that is not mounted cannot be read, and reads nothing", async () => {
    // Films, on Archive, whose disk is not mounted (the sharesOneDown story).
    await open({
      scenario: "sharesOneDown",
      path: `/storage/shared-folders/${folderUuid(4)}/permissions`,
    });
    expect(await screen.findByText(/cannot be read/, {}, LONG)).toBeVisible();
    expect(calls("ShareMgmt.getFileACL")).toHaveLength(0);
  });

  it("shows not found for an address that is not a folder, without a call", async () => {
    await open({ path: "/storage/shared-folders/not-a-uuid/permissions" });
    expect(await screen.findByText(/does not exist/, {}, LONG)).toBeVisible();
    expect(calls("ShareMgmt.getFileACL")).toHaveLength(0);
  });

  it("draws an account name with markup as text", async () => {
    await populated({
      answers: {
        shareMgmtGetFileACL: {
          status: 200,
          value: {
            file: "data",
            owner: "root",
            group: "users",
            acl: {
              user: 7,
              group: 7,
              other: 5,
              users: [
                { name: '<img src=x onerror="alert(1)">', perms: 7 },
                { name: "alex", perms: 5, uid: 1000, system: false },
              ],
              groups: [],
            },
          },
        },
      },
    });
    expect(
      screen.getByText('<img src=x onerror="alert(1)">'),
    ).toBeInTheDocument();
    expect(document.querySelector("img[src='x']")).toBeNull();
    expect(
      screen.getByText("This name cannot be saved from here."),
    ).toBeVisible();
  });
});

describe("saving", () => {
  it("sends only the changed entry, after one confirmation, as a task, then reads again", async () => {
    const { user } = await populated();
    await user.click(choose("sam", "Read-only"));
    expect(screen.getByText("Changed: 1 entry.")).toBeVisible();
    await user.click(saveButton());
    const dialog = await screen.findByRole("alertdialog");
    expect(dialog).toHaveTextContent(
      "The change takes effect at once and cannot be undone.",
    );
    expect(dialog).toHaveTextContent(/sam.?: Read-only, a new entry\./);
    expect(dialog).not.toHaveTextContent("What is lost");
    const reads = calls("ShareMgmt.getFileACL").length;
    await user.click(
      within(dialog).getByRole("button", { name: "Save file permissions" }),
    );
    await waitFor(() => expect(calls("ShareMgmt.setFileACL")).toHaveLength(1));
    expect(lastParams("ShareMgmt.setFileACL")).toEqual({
      uuid: UUID,
      file: "/",
      recursive: false,
      replace: false,
      users: [{ name: "sam", perms: 5 }],
      groups: [],
    });
    expect(
      await screen.findByText(
        /The file permissions of .?a4share.? are set\./,
        {},
        LONG,
      ),
    ).toBeVisible();
    await waitFor(() =>
      expect(calls("ShareMgmt.getFileACL").length).toBeGreaterThan(reads),
    );
    // The draft ended with the run.
    await waitFor(() =>
      expect(
        screen.queryByRole("button", { name: SAVE }),
      ).not.toBeInTheDocument(),
    );
  });

  it("holds a cleared entry until Replace existing entries is on, and says what it removes", async () => {
    const { user } = await populated();
    await user.click(choose("family", "Not set"));
    const waiting =
      /Turn on Replace existing entries to remove the entry of .?family.?\./;
    expect(screen.getAllByText(waiting).length).toBeGreaterThan(0);
    expect(saveButton()).toHaveAttribute("aria-disabled", "true");
    await user.click(saveButton());
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();

    await user.click(
      screen.getByRole("checkbox", { name: "Replace existing entries" }),
    );
    expect(screen.queryAllByText(waiting)).toHaveLength(0);
    expect(
      screen.getByText(/The entry of .?family.? is removed\./),
    ).toBeVisible();
    await user.click(saveButton());
    const dialog = await screen.findByRole("alertdialog");
    expect(dialog).toHaveTextContent("What is lost");
    expect(dialog).toHaveTextContent(/The entry of .?family.? \(Read-only\)\./);
    await user.click(
      within(dialog).getByRole("button", { name: "Save file permissions" }),
    );
    await waitFor(() => expect(calls("ShareMgmt.setFileACL")).toHaveLength(1));
    expect(lastParams("ShareMgmt.setFileACL")).toEqual({
      uuid: UUID,
      file: "/",
      recursive: false,
      replace: true,
      users: [{ name: "alex", perms: 7 }],
      groups: [],
    });
  });

  it("applies to everything inside: every permission and entry is sent, and the confirmation says what is overwritten", async () => {
    const { user } = await populated();
    const other = screen.getByRole("group", { name: "Everyone else can" });
    await user.click(within(other).getByRole("checkbox", { name: "Read" }));
    await user.click(
      screen.getByRole("checkbox", { name: "Apply to everything inside" }),
    );
    expect(
      screen.getByText(
        /What each file and folder inside .?a4share.? has now is overwritten\./,
      ),
    ).toBeVisible();
    await user.click(saveButton());
    const dialog = await screen.findByRole("alertdialog");
    expect(dialog).toHaveTextContent(
      /Every file and folder inside .?a4share.? gets these permissions and entries\./,
    );
    expect(dialog).toHaveTextContent("Everyone else can no longer read.");
    expect(dialog).toHaveTextContent(
      /The permissions and entries each file and folder inside .?a4share.? has now\./,
    );
    await user.click(
      within(dialog).getByRole("button", { name: "Save file permissions" }),
    );
    await waitFor(() => expect(calls("ShareMgmt.setFileACL")).toHaveLength(1));
    expect(lastParams("ShareMgmt.setFileACL")).toEqual({
      uuid: UUID,
      file: "/",
      recursive: true,
      replace: false,
      userperms: 7,
      groupperms: 7,
      otherperms: 1,
      users: [{ name: "alex", perms: 7 }],
      groups: [{ name: "family", perms: 5 }],
    });
  });

  it("shows the server's words when the task fails, and keeps the draft for Try again", async () => {
    const { user } = await populated({
      answers: {
        shareMgmtSetFileACL: {
          status: 500,
          message: "setfacl: Operation not supported",
        },
      },
    });
    await user.click(choose("sam", "Read and write"));
    await user.click(saveButton());
    const dialog = await screen.findByRole("alertdialog");
    await user.click(
      within(dialog).getByRole("button", { name: "Save file permissions" }),
    );
    expect(
      await screen.findByText("setfacl: Operation not supported", {}, LONG),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "Try again" })).toBeVisible();
    expect(choose("sam", "Read and write")).toBeChecked();
  });
});

describe("the way in", () => {
  it("is a link on the folder's page, in the interface itself", async () => {
    const { user } = await renderApp({
      signedIn: true,
      path: `/storage/shared-folders/${UUID}`,
    });
    const link = await screen.findByRole(
      "link",
      { name: /^Set the file permissions of .?a4share.?$/ },
      LONG,
    );
    expect(link).toHaveAttribute(
      "href",
      `/ui/storage/shared-folders/${UUID}/permissions`,
    );
    expect(link).not.toHaveAttribute("target");
    await user.click(link);
    expect(
      await screen.findByRole(
        "heading",
        { level: 2, name: "Users and groups" },
        LONG,
      ),
    ).toBeVisible();
  });
});
