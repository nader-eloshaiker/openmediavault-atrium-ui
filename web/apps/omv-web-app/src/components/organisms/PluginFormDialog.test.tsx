// SPDX-License-Identifier: GPL-3.0-or-later
// A plugin table's form dialog (OMV's formDialog; plugin contracts, section 3) through the whole app
// on the mock: Podman's Images page and its Pull image dialog (podmanAnswers.ts). The dialog opens
// with its row, refuses an empty field in words, asks for the typed name before a call that may
// erase data, sends what OMV's dialog sends, shows the backend's refusal inside itself, and the list
// is read again once the pull ends. An action that needs no row stands above the rows.
import type {
  PluginIndex,
  PluginIndexAction,
} from "@atrium-ui/react-api-omv/generated";
import {
  forgetPluginIndex,
  PLUGIN_INDEX_PATH,
} from "@atrium-ui/react-api-omv/mocks";
import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { PLUGIN_INDEX } from "../../mocks/pluginScenarios.ts";
import { answerPlugins } from "../../test/plugins.ts";
import { renderApp } from "../../test/renderApp.tsx";
import {
  callNames,
  pluginLayer,
  seenCalls,
  server,
} from "../../test/server.ts";

const LONG = { timeout: 8000 };
const TASK = { timeout: 15000 };
const IMAGES = "/add-ons/podman/images";
const NGINX = "docker.io/library/nginx:1.27";

async function open(path = IMAGES) {
  const view = await renderApp({ scenario: "admin", signedIn: true, path });
  const state = answerPlugins({ session: view.mock });
  await screen.findByRole("list", { name: "Images" }, LONG);
  return { ...view, state };
}

/** The parameters of the last call of `call` the server saw. */
const lastParams = (call: string): unknown =>
  seenCalls.filter((c) => c.call === call).at(-1)?.params;

const pulls = () => callNames().filter((c) => c === "Podman.imagePullBg");

async function openPull(user: Awaited<ReturnType<typeof open>>["user"]) {
  await user.click(
    await screen.findByRole("button", { name: `Pull: ${NGINX}` }, LONG),
  );
  return screen.findByRole("dialog", { name: "Pull image" });
}

describe("a plugin's form dialog", () => {
  it("opens with the row it was pressed on, focus in the first field it takes", async () => {
    const { user } = await open();
    const dialog = await openPull(user);
    const repository = within(dialog).getByRole("textbox", {
      name: "Repository",
    });
    expect(repository).toHaveValue("docker.io/library/nginx");
    expect(repository).toHaveAttribute("readonly");
    const tag = within(dialog).getByRole("combobox", { name: "Tag" });
    await waitFor(() => expect(tag).toHaveFocus());
    // The tags the registry lists are offered as the reader types.
    await waitFor(() =>
      expect(
        dialog.querySelector('datalist option[value="1.27-alpine"]'),
      ).not.toBeNull(),
    );
    expect(lastParams("Podman.imageTags")).toEqual({
      name: "docker.io/library/nginx",
    });
    expect(pulls()).toEqual([]);
  });

  it("refuses an empty field in words, and sends nothing", async () => {
    const { user } = await open();
    const dialog = await openPull(user);
    await user.click(within(dialog).getByRole("button", { name: "Pull" }));
    expect(await within(dialog).findByText("Enter a value.")).toBeVisible();
    expect(within(dialog).getByRole("combobox", { name: "Tag" })).toHaveFocus();
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(pulls()).toEqual([]);
  });

  it("asks for the typed name first; Cancel goes back to the dialog with what was typed", async () => {
    const { user } = await open();
    const dialog = await openPull(user);
    await user.type(
      within(dialog).getByRole("combobox", { name: "Tag" }),
      "1.27-alpine",
    );
    await user.click(within(dialog).getByRole("button", { name: "Pull" }));
    const confirm = await screen.findByRole("alertdialog");
    expect(confirm).toHaveTextContent(`Pull the Images entry ${NGINX}?`);
    expect(confirm).toHaveTextContent(
      "This may erase data that cannot be recovered.",
    );
    expect(
      within(confirm).getByRole("button", { name: "Pull" }),
    ).toHaveAttribute("aria-disabled", "true");
    await user.click(within(confirm).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    expect(screen.getByRole("combobox", { name: "Tag" })).toHaveValue(
      "1.27-alpine",
    );
    expect(pulls()).toEqual([]);
  });

  it("sends what OMV's dialog sends, follows the pull, and reads the list again once it ends", async () => {
    const { user, state } = await open();
    const dialog = await openPull(user);
    await user.type(
      within(dialog).getByRole("combobox", { name: "Tag" }),
      "1.27-alpine",
    );
    await user.click(within(dialog).getByRole("button", { name: "Pull" }));
    const confirm = await screen.findByRole("alertdialog");
    await user.type(within(confirm).getByRole("textbox"), NGINX);
    await user.click(within(confirm).getByRole("button", { name: "Pull" }));
    await waitFor(() => expect(pulls()).toHaveLength(1));
    // A task sends only its own parameters, filled in from the fields.
    expect(lastParams("Podman.imagePullBg")).toEqual({
      source: "docker.io/library/nginx:1.27-alpine",
    });
    await waitFor(() =>
      expect(screen.queryByRole("form", { name: "Pull image" })).toBeNull(),
    );
    expect(
      await screen.findByRole("dialog", { name: /Pull image/u }, LONG),
    ).toBeVisible();
    await waitFor(
      () =>
        expect(state.podman.images.some((i) => i.Tag === "1.27-alpine")).toBe(
          true,
        ),
      TASK,
    );
    // Behind the task's own dialog, the list now has the pulled image.
    const list = screen.getByRole("list", { name: "Images", hidden: true });
    expect(
      await within(list).findByText(
        "docker.io/library/nginx:1.27-alpine",
        {},
        TASK,
      ),
    ).toBeVisible();
  }, 30000);

  it("shows the backend's refusal inside the dialog and keeps what was typed", async () => {
    const { user } = await open();
    server.use(
      http.post("*/rpc.php", async ({ request }) => {
        const body = (await request.clone().json()) as { method?: string };
        if (body.method !== "imagePullBg") {
          return undefined;
        }
        return HttpResponse.json(
          {
            response: null,
            error: {
              code: 0,
              message: "Failed to start the background process.",
              trace: "",
            },
          },
          { status: 500 },
        );
      }),
    );
    const dialog = await openPull(user);
    await user.type(
      within(dialog).getByRole("combobox", { name: "Tag" }),
      "1.27-alpine",
    );
    await user.click(within(dialog).getByRole("button", { name: "Pull" }));
    const confirm = await screen.findByRole("alertdialog");
    await user.type(within(confirm).getByRole("textbox"), NGINX);
    await user.click(within(confirm).getByRole("button", { name: "Pull" }));
    // The confirmation says it was not done; closing it leaves the words in the dialog.
    expect(
      await within(confirm).findByText(
        "Failed to start the background process.",
        {},
        LONG,
      ),
    ).toBeVisible();
    await user.click(within(confirm).getByRole("button", { name: "Cancel" }));
    const form = await screen.findByRole("dialog", { name: "Pull image" });
    expect(
      within(form).getByText("Failed to start the background process."),
    ).toBeVisible();
    expect(within(form).getByRole("combobox", { name: "Tag" })).toHaveValue(
      "1.27-alpine",
    );
  });
});

/** The Images page with one more action: a dialog that needs no row, as OMV's toolbar has. */
function indexWithPageAction(): PluginIndex {
  const index = structuredClone(PLUGIN_INDEX) as unknown as {
    plugins: {
      id: string;
      pages: { slug: string; config: { actions: PluginIndexAction[] } }[];
    }[];
  };
  const images = index.plugins
    .find((p) => p.id === "podman")
    ?.pages.find((p) => p.slug === "images");
  const pull = images?.config.actions.find((a) => a.tooltip === "Pull");
  if (
    images === undefined ||
    pull === undefined ||
    pull.execute?.type !== "dialog"
  ) {
    throw new Error("the mock's Images page changed");
  }
  const dialog = pull.execute;
  images.config.actions.push({
    kind: "button",
    icon: "mdi:download",
    label: "Pull image",
    execute: {
      ...dialog,
      fields: [
        {
          type: "textInput",
          name: "repository",
          label: "Repository",
          value: "",
          validators: { required: true },
        },
        { type: "textInput", name: "tag", label: "Tag", value: "latest" },
      ],
    },
  });
  return index as unknown as PluginIndex;
}

describe("where a table's actions stand", () => {
  it("puts an action that needs no row above the rows, and one that needs a row on each row", async () => {
    answerPlugins();
    forgetPluginIndex();
    const index = indexWithPageAction();
    pluginLayer.unshift(
      http.get(`*${PLUGIN_INDEX_PATH}`, () => HttpResponse.json(index)),
    );
    const { user } = await renderApp({
      scenario: "admin",
      signedIn: true,
      path: IMAGES,
    });
    const list = await screen.findByRole("list", { name: "Images" }, LONG);
    // One Pull per row, and the page's own once, outside the rows.
    expect(
      within(list).getAllByRole("button", { name: /^Pull: /u }),
    ).toHaveLength(4);
    const above = screen.getByRole("button", { name: "Pull image" });
    expect(list).not.toContainElement(above);
    // A row's delete is there only while its rule holds: not for an image a container uses.
    expect(
      within(list).getByRole("button", { name: `Delete ${NGINX}` }),
    ).toBeDisabled();
    expect(
      within(list).getByRole("button", {
        name: "Delete docker.io/library/alpine:3.20",
      }),
    ).not.toBeDisabled();
    await user.click(above);
    const dialog = await screen.findByRole("dialog", { name: "Pull image" });
    expect(
      within(dialog).getByRole("textbox", { name: "Repository" }),
    ).toHaveValue("");
    expect(within(dialog).getByRole("textbox", { name: "Tag" })).toHaveValue(
      "latest",
    );
  });
});
