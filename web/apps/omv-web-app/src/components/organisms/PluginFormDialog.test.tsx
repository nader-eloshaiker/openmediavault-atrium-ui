// SPDX-License-Identifier: GPL-3.0-or-later
// A plugin table's form dialog (OMV's formDialog; plugin contracts, section 3) through the whole app
// on the mock: Podman's Images page and its Pull image dialog (podmanAnswers.ts). The dialog opens
// with its row, offers the tags in the interface's own list, refuses an empty field in words, sends
// what OMV's dialog sends (a pull adds, so nothing asks first), shows the backend's refusal inside
// itself, and the list is read again once the pull ends. A call read as one that may erase data
// asks for the typed name first. An action that needs no row stands above the rows.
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

/** Type into the Tag field, then close its suggestions, as a reader moving on does. */
async function typeTag(
  user: Awaited<ReturnType<typeof open>>["user"],
  dialog: HTMLElement,
  text: string,
) {
  await user.type(within(dialog).getByRole("combobox", { name: "Tag" }), text);
  await user.keyboard("{Escape}");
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
    expect(lastParams("Podman.imageTags")).toEqual({
      name: "docker.io/library/nginx",
    });
    // The tags the registry lists are offered in the interface's own list as the reader types.
    await user.type(tag, "1.27");
    const offered = await screen.findAllByRole("option", {}, LONG);
    expect(offered.map((o) => o.textContent)).toEqual(["1.27", "1.27-alpine"]);
    await user.click(screen.getByRole("option", { name: "1.27-alpine" }));
    expect(tag).toHaveValue("1.27-alpine");
    expect(pulls()).toEqual([]);
  });

  it("refuses an empty field in words, and sends nothing", async () => {
    const { user } = await open();
    const dialog = await openPull(user);
    await user.click(within(dialog).getByRole("button", { name: "Pull" }));
    expect(await within(dialog).findByText("Enter a value.")).toBeVisible();
    expect(within(dialog).getByRole("combobox", { name: "Tag" })).toHaveFocus();
    expect(pulls()).toEqual([]);
  });

  it("sends what OMV's dialog sends without asking, follows the pull, and reads the list again once it ends", async () => {
    const { user, state } = await open();
    const dialog = await openPull(user);
    await typeTag(user, dialog, "1.27-alpine");
    await user.click(within(dialog).getByRole("button", { name: "Pull" }));
    // A pull adds an image: nothing asks first.
    await waitFor(() => expect(pulls()).toHaveLength(1));
    expect(screen.queryByRole("alertdialog")).toBeNull();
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
    await typeTag(user, dialog, "1.27-alpine");
    await user.click(within(dialog).getByRole("button", { name: "Pull" }));
    expect(
      await within(dialog).findByText(
        "Failed to start the background process.",
        {},
        LONG,
      ),
    ).toBeVisible();
    expect(within(dialog).getByText("Not done.")).toBeVisible();
    expect(within(dialog).getByRole("combobox", { name: "Tag" })).toHaveValue(
      "1.27-alpine",
    );
  });
});

/** The mock's index with Podman's pull read as one that may erase data, as a correction can say. */
function indexWithErasingPull(): PluginIndex {
  const index = structuredClone(PLUGIN_INDEX) as unknown as {
    plugins: { id: string; calls: Record<string, { destructive: unknown }> }[];
  };
  const podman = index.plugins.find((p) => p.id === "podman");
  const call = podman?.calls["Podman.imagePullBg"];
  if (call === undefined) {
    throw new Error("the mock's Podman calls changed");
  }
  call.destructive = {
    kind: "data",
    reasons: ["a correction says so"],
    lost: "This may erase data that cannot be recovered.",
    typeField: null,
    typeName: {
      template: [
        { out: { path: ["Repository"] } },
        { text: ":" },
        { out: { path: ["Tag"] } },
      ],
    },
  };
  return index as unknown as PluginIndex;
}

function serveIndex(index: PluginIndex) {
  answerPlugins();
  forgetPluginIndex();
  pluginLayer.unshift(
    http.get(`*${PLUGIN_INDEX_PATH}`, () => HttpResponse.json(index)),
  );
}

describe("a dialog whose call may erase data", () => {
  it("asks for the typed name first; Cancel goes back to the dialog with what was typed", async () => {
    serveIndex(indexWithErasingPull());
    const { user } = await renderApp({
      scenario: "admin",
      signedIn: true,
      path: IMAGES,
    });
    await screen.findByRole("list", { name: "Images" }, LONG);
    const dialog = await openPull(user);
    await typeTag(user, dialog, "1.27-alpine");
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
    await user.click(screen.getByRole("button", { name: "Pull" }));
    const again = await screen.findByRole("alertdialog");
    await user.type(within(again).getByRole("textbox"), NGINX);
    await user.click(within(again).getByRole("button", { name: "Pull" }));
    await waitFor(() => expect(pulls()).toHaveLength(1));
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
