// SPDX-License-Identifier: GPL-3.0-or-later
// Plugin pages (decision D14; plugin contracts, section 8) through the whole app on the mock: the
// Add-ons list, each kind of page the one renderer draws (navigation, table, form, text, tabs), the
// two kinds of confirmation, a background task, and the addresses that select nothing. The plugin
// index and the FTP, USB backup and ClamAV backends are the mock's (pluginScenarios.ts).
import type {
  PluginIndex,
  PluginIndexPage,
} from "@atrium-ui/react-api-omv/generated";
import {
  forgetPluginIndex,
  PLUGIN_INDEX_PATH,
} from "@atrium-ui/react-api-omv/mocks";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import {
  NEW_OBJECT_UUID,
  newPluginMockState,
  PLUGIN_INDEX,
  type PluginMockState,
} from "../../mocks/pluginScenarios.ts";
import { answerPlugins } from "../../test/plugins.ts";
import { renderApp } from "../../test/renderApp.tsx";
import { callNames, pluginLayer, seenCalls } from "../../test/server.ts";

const LONG = { timeout: 8000 };
const SHARE_A = "6f7d3c5a-1b2e-4c8d-9a0f-1e2d3c4b5a61";

async function open(path: string, given?: PluginMockState) {
  const view = await renderApp({ scenario: "admin", signedIn: true, path });
  const state = answerPlugins({ session: view.mock, state: given });
  return { ...view, state };
}

const writes = () =>
  callNames().filter((c) =>
    /^(FTP|UsbBackup|ClamAV)\.(set|delete|execute)/u.test(c),
  );

/** The parameters of the last call of `call` the server saw. */
function lastParams(call: string): unknown {
  return seenCalls.filter((c) => c.call === call).at(-1)?.params;
}

describe("Add-ons", () => {
  it("opens the plugins with page setup here and the others in the classic interface", async () => {
    await open("/add-ons");
    const list = await screen.findByRole(
      "list",
      { name: "Installed plugins" },
      LONG,
    );
    const ftp = await within(list).findByRole("link", { name: "FTP" }, LONG);
    expect(ftp).toHaveAttribute("href", "/ui/add-ons/ftp/home");
    const ftpRow = ftp.closest("li") as HTMLElement;
    expect(ftpRow).toHaveTextContent(
      "Built from this plugin's own settings pages.",
    );
    expect(ftpRow).toHaveTextContent("Opens here");
    // The UPS plugin opens here now that its graphs do (slice 7); Wake-on-LAN has no index entry.
    expect(
      await within(list).findByRole("link", { name: "UPS" }, LONG),
    ).toHaveAttribute("href", "/ui/add-ons/nut/home");
    const wol = within(list).getByText("wol").closest("li") as HTMLElement;
    expect(
      within(wol).getByRole("link", { name: "wol (opens in a new tab)" }),
    ).toHaveAttribute("href", "/");
    expect(wol).toHaveTextContent("Classic");
    expect(writes()).toEqual([]);
  });

  it("opens every plugin in the classic interface when the NAS answers the index with its plain 404", async () => {
    // What the nginx snippet sends when the tool has written no index (docs/06-plugin-packaging.md).
    answerPlugins();
    forgetPluginIndex();
    pluginLayer.unshift(
      http.get(
        `*${PLUGIN_INDEX_PATH}`,
        () =>
          new HttpResponse("Not found\n", {
            status: 404,
            headers: { "Content-Type": "text/plain" },
          }),
      ),
    );
    await renderApp({ scenario: "admin", signedIn: true, path: "/add-ons" });
    const list = await screen.findByRole(
      "list",
      { name: "Installed plugins" },
      LONG,
    );
    const ftp = within(list).getByText("ftp").closest("li") as HTMLElement;
    expect(
      within(ftp).getByRole("link", { name: "ftp (opens in a new tab)" }),
    ).toHaveAttribute("href", "/");
    expect(within(list).queryByText("Opens here")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(writes()).toEqual([]);
  });

  it("lists the plugin pages in their menu group", async () => {
    await open("/add-ons/ftp/home");
    await screen.findByRole("heading", { level: 1, name: "FTP" }, LONG);
    const nav = screen.getByRole("navigation", { name: "Main navigation" });
    // The page is in Services: its index is open, with the plugin pages after its own.
    expect(
      within(nav).getByRole("button", { name: "Services" }),
    ).toHaveAttribute("aria-expanded", "true");
    expect(
      await within(nav).findByRole("link", { name: "USB Backup" }, LONG),
    ).toHaveAttribute("href", "/ui/add-ons/usbbackup/home");
    expect(within(nav).getByRole("link", { name: "FTP" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });
});

describe("a plugin's pages", () => {
  it("shows the plugin's home with where each page stands, and writes nothing", async () => {
    await open("/add-ons/ftp/home");
    await screen.findByRole("heading", { level: 1, name: "FTP" }, LONG);
    const pages = screen.getByRole("list", { name: "Pages of FTP" });
    const settings = within(pages).getByRole("link", { name: "Settings" });
    expect(settings).toHaveAttribute("href", "/ui/add-ons/ftp/settings");
    await waitFor(() => expect(settings.closest("li")).toHaveTextContent("On"));
    const bans = within(pages).getByRole("link", { name: "Ban Rules" });
    await waitFor(() =>
      expect(bans.closest("li")).toHaveTextContent("2 entries"),
    );
    expect(
      screen.getByText("Built from this plugin's own settings pages."),
    ).toBeVisible();
    // FTP's other place in the menu: its status under Diagnostics.
    expect(
      within(screen.getByRole("list", { name: "Also in the menu" })).getByRole(
        "link",
        {
          name: "FTP",
        },
      ),
    ).toHaveAttribute("href", "/ui/add-ons/ftp/diagnostics-services-ftp");
    expect(writes()).toEqual([]);
  });

  it("lists a table's rows, each opening its edit page", async () => {
    await open("/add-ons/ftp/shares");
    const list = await screen.findByRole("list", { name: "Shares" }, LONG);
    const row = await within(list).findByRole(
      "link",
      { name: "a4share" },
      LONG,
    );
    expect(row).toHaveAttribute(
      "href",
      `/ui/add-ons/ftp/shares-edit/${SHARE_A}`,
    );
    const item = row.closest("li") as HTMLElement;
    expect(item).toHaveTextContent("office");
    expect(item).toHaveTextContent("On");
    expect(screen.getByRole("link", { name: "Add" })).toHaveAttribute(
      "href",
      "/ui/add-ons/ftp/shares-create",
    );
  });

  it("asks plainly before deleting settings, naming the row and what is lost", async () => {
    const { user, state } = await open("/add-ons/ftp/ban-rules");
    await screen.findByRole("list", { name: "Ban Rules" }, LONG);
    await user.click(
      await screen.findByRole(
        "button",
        { name: "Delete MaxLoginAttempts" },
        LONG,
      ),
    );
    const dialog = await screen.findByRole("alertdialog");
    expect(dialog).toHaveTextContent(
      "Delete the Ban Rules entry MaxLoginAttempts?",
    );
    expect(dialog).toHaveTextContent("Only its settings are removed.");
    expect(within(dialog).queryByRole("textbox")).toBeNull();
    await user.click(within(dialog).getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(state.ftp.banRules).toHaveLength(1));
    expect(lastParams("FTP.deleteModBanRule")).toEqual({
      uuid: "8a2b4c6d-3e5f-4a7b-8c9d-0e1f2a3b4c71",
    });
    await waitFor(() =>
      expect(
        screen.queryByRole("button", { name: "Delete MaxLoginAttempts" }),
      ).toBeNull(),
    );
  });

  it("asks for the row's name before a delete that may erase data", async () => {
    const { user, state } = await open("/add-ons/usbbackup/home");
    await screen.findByRole("list", { name: "USB Backup" }, LONG);
    await user.click(
      await screen.findByRole("button", { name: "Delete Photos" }, LONG),
    );
    const dialog = await screen.findByRole("alertdialog");
    expect(dialog).toHaveTextContent("Delete the USB Backup entry Photos?");
    expect(dialog).toHaveTextContent(
      "This may erase data that cannot be recovered.",
    );
    const confirm = within(dialog).getByRole("button", { name: "Delete" });
    expect(confirm).toHaveAttribute("aria-disabled", "true");
    await user.type(within(dialog).getByRole("textbox"), "Photos");
    expect(confirm).not.toHaveAttribute("aria-disabled", "true");
    await user.click(confirm);
    await waitFor(() => expect(state.usbBackup.jobs).toHaveLength(1));
    expect(callNames()).toContain("UsbBackup.delete");
  });

  it("starts a plugin's background task after its typed confirmation and shows its output", async () => {
    const { user } = await open("/add-ons/usbbackup/home");
    await screen.findByRole("list", { name: "USB Backup" }, LONG);
    await user.click(
      await screen.findByRole("button", { name: "Run: Photos" }, LONG),
    );
    const dialog = await screen.findByRole("alertdialog");
    expect(dialog).toHaveTextContent("Run the USB Backup entry Photos?");
    expect(callNames()).not.toContain("UsbBackup.execute");
    await user.type(within(dialog).getByRole("textbox"), "Photos");
    await user.click(within(dialog).getByRole("button", { name: "Run" }));
    await waitFor(() => expect(callNames()).toContain("UsbBackup.execute"));
    expect(
      await screen.findByRole("dialog", { name: /Run backup job/u }, LONG),
    ).toBeVisible();
  });

  it("adds a share from the plugin's form, refusing it without a shared folder", async () => {
    const { user, state } = await open("/add-ons/ftp/shares-create");
    await screen.findByRole("form", { name: "Create settings" }, LONG);
    await user.click(screen.getByRole("button", { name: "Add" }));
    expect(await screen.findByText("Fix this before saving:")).toBeVisible();
    expect(writes()).toEqual([]);
    await user.click(
      await screen.findByRole("combobox", { name: "Shared folder" }, LONG),
    );
    await user.click(await screen.findByRole("option", { name: "a4share" }));
    await user.type(screen.getByRole("textbox", { name: "Tags" }), "guests");
    await user.click(screen.getByRole("button", { name: "Add" }));
    await waitFor(() => expect(state.ftp.shares).toHaveLength(3));
    expect(lastParams("FTP.setShare")).toMatchObject({
      uuid: NEW_OBJECT_UUID,
      enable: true,
      comment: "guests",
      extraoptions: "",
    });
    // Back to the list, where the change is pending.
    expect(
      await screen.findByRole("list", { name: "Shares" }, LONG),
    ).toBeVisible();
  });

  it("saves a settings form, sending numbers as numbers", async () => {
    const { user, state } = await open("/add-ons/ftp/settings");
    const port = await screen.findByRole("textbox", { name: "Port" }, LONG);
    expect(port).toHaveValue("21");
    await user.clear(port);
    await user.type(port, "2121");
    expect(await screen.findByText("Port changed.")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Save the change" }));
    await waitFor(() => expect(state.ftp.settings.port).toBe(2121));
    expect(lastParams("FTP.setSettings")).toMatchObject({
      port: 2121,
      enable: true,
    });
  });

  it("refuses a value out of range before anything is sent", async () => {
    const { user } = await open("/add-ons/ftp/settings");
    const port = await screen.findByRole("textbox", { name: "Port" }, LONG);
    await user.clear(port);
    await user.type(port, "70000");
    await user.click(screen.getByRole("button", { name: "Save the change" }));
    expect(
      await screen.findAllByText(/Enter 65535 or less\./u),
    ).not.toHaveLength(0);
    expect(writes()).toEqual([]);
  });

  it("shows a text page as text", async () => {
    await open("/add-ons/ftp/diagnostics-services-ftp");
    const output = await screen.findByLabelText("FTP output", {}, LONG);
    expect(output.textContent).not.toBe("");
    expect(screen.getByRole("button", { name: "Read again" })).toBeVisible();
  });

  it.each([
    "/add-ons/ftp/nope",
    "/add-ons/nope/home",
    "/add-ons/ftp/shares-edit/not-a-uuid",
    "/add-ons/ftp/shares/extra",
    "/add-ons/k8s/settings",
    "/add-ons/k8s/resources-service-describe/traefik",
    "/add-ons/k8s/resources-service-describe/traefik?namespace=kube-system&kind=x",
    "/add-ons/k8s/resources-service-describe/traefik?namespace=a%2Fb",
  ])("says %s is not a page and calls nothing of the plugin", async (path) => {
    await open(path);
    expect(
      await screen.findByRole(
        "heading",
        { level: 1, name: "No such plugin page" },
        LONG,
      ),
    ).toBeVisible();
    expect(
      callNames().filter((c) =>
        /^(FTP|UsbBackup|ClamAV|Kubectl|Crictl|K3s)\./u.test(c),
      ),
    ).toEqual([]);
  });

  it("reads a page's namespace from its address, and its kind from the page", async () => {
    await open(
      "/add-ons/k8s/resources-service-describe/traefik?namespace=kube-system",
    );
    // kubectl describe's labels and values read as a report.
    const report = await screen.findByRole(
      "group",
      { name: "Describe @ kube-system/traefik report" },
      LONG,
    );
    expect(
      within(report).getByText("Name").nextElementSibling,
    ).toHaveTextContent("traefik");
    expect(
      within(report).getByText("Namespace").nextElementSibling,
    ).toHaveTextContent("kube-system");
    expect(
      seenCalls.find((r) => r.call === "Kubectl.describe")?.params,
    ).toEqual({ type: "service", name: "traefik", namespace: "kube-system" });
  });

  it("shows a code page as read-only text in its language", async () => {
    await open(
      "/add-ons/k8s/resources-configmap-get/coredns?namespace=kube-system",
    );
    const code = await screen.findByLabelText(
      "View @ coredns, YAML text",
      {},
      LONG,
    );
    expect(code.textContent).toMatch(/^apiVersion: v1\nkind: ConfigMap/u);
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  it("shows no plugin page when the NAS has no plugin index", async () => {
    await renderApp({
      scenario: "admin",
      signedIn: true,
      path: "/add-ons/ftp/home",
    });
    expect(
      await screen.findByRole(
        "heading",
        { level: 1, name: "No such plugin page" },
        LONG,
      ),
    ).toBeVisible();
  });

  it("draws a page of tabs, each part with the same renderer", async () => {
    const ftp = PLUGIN_INDEX.plugins.find((p) => p.id === "ftp");
    const settings = ftp?.pages.find((p) => p.slug === "settings");
    const shares = ftp?.pages.find((p) => p.slug === "shares");
    if (ftp === undefined || settings === undefined || shares === undefined) {
      throw new Error("the mock index lost FTP");
    }
    const tabs: PluginIndexPage = {
      ...settings,
      slug: "overview",
      kind: "tabs",
      param: null,
      config: {
        tabs: [
          { label: "General", kind: "form", config: settings.config as never },
          { label: "Shares", kind: "table", config: shares.config as never },
        ],
      },
    };
    const index: PluginIndex = {
      ...PLUGIN_INDEX,
      plugins: PLUGIN_INDEX.plugins.map((p) =>
        p.id === "ftp" ? { ...p, pages: [...p.pages, tabs] } : p,
      ),
    };
    // This index in front of the mock's, before the app reads it.
    answerPlugins();
    forgetPluginIndex();
    pluginLayer.unshift(
      http.get(`*${PLUGIN_INDEX_PATH}`, () => HttpResponse.json(index)),
    );
    const { user } = await renderApp({
      scenario: "admin",
      signedIn: true,
      path: "/add-ons/ftp/overview",
    });
    expect(
      await screen.findByRole("textbox", { name: "Port" }, LONG),
    ).toBeVisible();
    await user.click(screen.getByRole("radio", { name: "Shares" }));
    expect(
      await screen.findByRole("link", { name: "a4share" }, LONG),
    ).toBeVisible();
  });

  /**
   * FTP's settings call with one secret field, on a page of its own; the NAS holds a value for it.
   * `whole`: the page keeps FTP's other fields too, so a save sends a request the NAS takes.
   */
  async function openSecretPage(whole = false) {
    const ftp = PLUGIN_INDEX.plugins.find((p) => p.id === "ftp");
    const settings = ftp?.pages.find((p) => p.slug === "settings");
    if (ftp === undefined || settings === undefined) {
      throw new Error("the mock index lost FTP");
    }
    const secret = {
      type: "passwordInput",
      name: "masqueradeaddress",
      label: "Shared secret",
      secret: true,
    };
    interface Field {
      name?: string;
      fields?: Field[];
    }
    const config = settings.config as { fields: Field[] };
    // The secret takes the masquerade address's place, inside its container.
    const swap = (fields: Field[]): Field[] =>
      fields.map((f) =>
        f.name === "masqueradeaddress"
          ? secret
          : f.fields === undefined
            ? f
            : { ...f, fields: swap(f.fields) },
      );
    const secretPage: PluginIndexPage = {
      ...settings,
      slug: "secret",
      config: {
        ...config,
        fields: whole ? swap(config.fields) : [secret],
      } as PluginIndexPage["config"],
    };
    const index: PluginIndex = {
      ...PLUGIN_INDEX,
      plugins: PLUGIN_INDEX.plugins.map((p) =>
        p.id === "ftp" ? { ...p, pages: [...p.pages, secretPage] } : p,
      ),
    };
    const state = answerPlugins();
    state.ftp.settings.masqueradeaddress = "stored-secret";
    forgetPluginIndex();
    pluginLayer.unshift(
      http.get(`*${PLUGIN_INDEX_PATH}`, () => HttpResponse.json(index)),
    );
    const view = await renderApp({
      scenario: "admin",
      signedIn: true,
      path: "/add-ons/ftp/secret",
    });
    const field = await screen.findByLabelText("Shared secret", {}, LONG);
    return { ...view, state, field };
  }

  it("masks a secret field and never fills it from the reply", async () => {
    const { field } = await openSecretPage();
    expect(field).toHaveAttribute("type", "password");
    expect(field).toHaveValue("");
    expect(document.body.textContent).not.toContain("stored-secret");
    expect(
      screen.getByText("Leave it empty to keep the stored value."),
    ).toBeVisible();
  });

  it("sends a typed secret once, then empties its field; Discard empties it too", async () => {
    const { user, field } = await openSecretPage(true);
    await user.type(field, "typed-once");
    expect(await screen.findByText("Shared secret changed.")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Discard" }));
    expect(await screen.findByLabelText("Shared secret", {}, LONG)).toHaveValue(
      "",
    );

    await user.type(screen.getByLabelText("Shared secret"), "typed-once");
    await user.click(screen.getByRole("button", { name: "Save the change" }));
    await waitFor(() =>
      expect(lastParams("FTP.setSettings")).toMatchObject({
        masqueradeaddress: "typed-once",
      }),
    );
    await waitFor(() =>
      expect(screen.getByLabelText("Shared secret")).toHaveValue(""),
    );
    expect(document.body.textContent).not.toContain("typed-once");
  });
});

describe("a plugin's graph page (UI-10)", () => {
  const GRAPHS = "/add-ons/nut/diagnostics-performance-statistics-nut";
  const picture = (src: string | null) => {
    const url = new URL(src ?? "", "https://nas.example.org");
    return {
      path: url.pathname,
      service: url.searchParams.get("service"),
      method: url.searchParams.get("method"),
      params: JSON.parse(url.searchParams.get("params") ?? "null") as unknown,
      time: url.searchParams.get("time"),
    };
  };

  it("shows openmediavault's own picture of one graph and period, from the transport's address", async () => {
    const { user } = await open(GRAPHS);
    const img = await screen.findByRole(
      "img",
      { name: "Graph of Charge over the last day, drawn by openmediavault." },
      LONG,
    );
    // The title and the menu go by the same name, which differs from the plugin's other "UPS" pages.
    expect(
      screen.getByRole("heading", { level: 1, name: "UPS graphs" }),
    ).toBeVisible();
    expect(
      screen.getAllByRole("link", { name: "UPS graphs" }).length,
    ).toBeGreaterThan(0);
    expect(picture(img.getAttribute("src"))).toMatchObject({
      path: "/download.php",
      service: "Rrd",
      method: "getGraph",
      params: { kind: "nut-charge", period: "day" },
    });
    await user.click(screen.getByRole("radio", { name: "Week" }));
    await user.click(screen.getByRole("radio", { name: "Load" }));
    const load = await screen.findByRole("img", {
      name: "Graph of Load over the last week, drawn by openmediavault.",
    });
    expect(picture(load.getAttribute("src")).params).toEqual({
      kind: "nut-load",
      period: "week",
    });
    // A graph page makes no call of the plugin, and writes nothing.
    expect(callNames().filter((c) => c.startsWith("Nut."))).toEqual([]);
    expect(writes()).toEqual([]);
  });

  it("says there is no graph yet when the picture cannot be read", async () => {
    await open(GRAPHS);
    const img = await screen.findByRole(
      "img",
      { name: /^Graph of Charge/u },
      LONG,
    );
    fireEvent.error(img);
    expect(await screen.findByText("No graph yet")).toBeVisible();
    expect(screen.queryByRole("img", { name: /^Graph of/u })).toBeNull();
  });

  it("points to Monitoring when the statistics are off", async () => {
    const view = await renderApp({
      scenario: "admin",
      signedIn: true,
      path: GRAPHS,
      answers: { perfStatsGet: { status: 200, value: { enable: false } } },
    });
    answerPlugins({ session: view.mock });
    expect(
      await screen.findByText("Performance statistics are off", {}, LONG),
    ).toBeVisible();
    expect(
      screen.getByRole("link", { name: "Turn them on in Monitoring" }),
    ).toHaveAttribute("href", "/ui/system/monitoring");
    expect(screen.queryByRole("img", { name: /^Graph of/u })).toBeNull();
  });
});

describe("a plugin's link to one of the interface's own pages (UI-3)", () => {
  const WALLPAPER = "/add-ons/wbprefs/workbench-wallpaper";
  /**
   * The wallpaper page as an add page (its Cancel shows), with a button to `core`: the mock's index
   * with that one page changed, as a plugin could write it.
   */
  async function wallpaperLinkingTo(core: string) {
    const index: PluginIndex = {
      ...PLUGIN_INDEX,
      plugins: PLUGIN_INDEX.plugins.map((p) =>
        p.id !== "wbprefs"
          ? p
          : {
              ...p,
              pages: p.pages.map((page) =>
                page.slug !== "workbench-wallpaper"
                  ? page
                  : ({
                      ...page,
                      config: {
                        ...page.config,
                        editing: false,
                        buttons: [
                          {
                            kind: "button",
                            label: "Web interface",
                            execute: { type: "link", to: { core } },
                          },
                          {
                            kind: "cancel",
                            execute: { type: "link", to: { core } },
                          },
                          { kind: "submit", label: "Apply" },
                        ],
                      },
                    } as PluginIndexPage),
              ),
            },
      ),
    };
    answerPlugins();
    forgetPluginIndex();
    pluginLayer.unshift(
      http.get(`*${PLUGIN_INDEX_PATH}`, () => HttpResponse.json(index)),
    );
    const view = await renderApp({
      scenario: "admin",
      signedIn: true,
      path: WALLPAPER,
    });
    await screen.findByRole("combobox", { name: "Page" }, LONG);
    return view;
  }

  it("opens the wallpaper page, whose link goes back to the web interface page", async () => {
    await open(WALLPAPER);
    expect(
      await screen.findByRole("combobox", { name: "Page" }, LONG),
    ).toBeVisible();
    expect(writes()).toEqual([]);
  });

  it("opens the interface's own page with its router, from a button and from Cancel", async () => {
    const { user, app } = await wallpaperLinkingTo("/system/workbench");
    await user.click(screen.getByRole("button", { name: "Web interface" }));
    await waitFor(() =>
      expect(app.router.state.location.pathname).toBe("/system/workbench"),
    );
  });

  it("drops a link to a page the route tree does not know, and never follows it", async () => {
    const { user, app } = await wallpaperLinkingTo("/system/no-such-page");
    expect(screen.queryByRole("button", { name: "Web interface" })).toBeNull();
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(app.router.state.location.pathname).not.toBe("/system/no-such-page");
  });
});

describe("the compose plugin's pages (slice 8)", () => {
  const webUuid = String(
    newPluginMockState().compose.files.find((f) => f.name === "web")?.uuid,
  );

  it("edits a compose file as text in a code box, its language beside the label", async () => {
    const { user, state } = await open(
      `/add-ons/compose/files-edit/${webUuid}`,
    );
    const file = await screen.findByRole("textbox", { name: "File" }, LONG);
    expect(file.tagName).toBe("TEXTAREA");
    expect(file).toHaveAttribute("wrap", "off");
    expect((file as HTMLTextAreaElement).value).toMatch(
      /^services:\n {2}nginx:\n {4}image: docker\.io\/library\/nginx:1\.27/u,
    );
    expect(screen.getAllByText("YAML")[0]).toHaveAttribute(
      "data-slot",
      "code-language",
    );
    // A switch only switches: the environment box stays in view, disabled while its switch is off
    // (the classic page hides it), and the switch says why once.
    expect(
      screen.getByRole("textbox", { name: /^Environment/u }),
    ).toBeDisabled();
    expect(
      screen.getByText("Turn on Show environment file to change these."),
    ).toBeVisible();
    await user.type(file, "{Enter}# kept");
    await user.click(screen.getByRole("button", { name: "Save the change" }));
    await waitFor(() =>
      expect(
        String(state.compose.files.find((f) => f.uuid === webUuid)?.body),
      ).toMatch(/# kept$/u),
    );
  });

  it("shows the plugin's HTML columns as text, a port's words without its link", async () => {
    await open("/add-ons/compose/containers");
    const list = await screen.findByRole("list", { name: "Containers" }, LONG);
    const row = (
      await within(list).findAllByText("8080:80/tcp", {}, LONG)
    )[0]?.closest("li") as HTMLElement;
    expect(row).toHaveTextContent("8443:443/tcp");
    expect(within(row).queryByRole("link", { name: /8080/u })).toBeNull();
    expect(row.querySelector("[href]")).toBeNull();
    expect(row).not.toHaveTextContent("192.0.2.10");
  });

  it("chooses a group from every group on the NAS, system groups included", async () => {
    const { user } = await open("/add-ons/compose/settings");
    const group = await screen.findByRole(
      "combobox",
      { name: "Group of directories and files" },
      LONG,
    );
    await waitFor(() => expect(group).toHaveTextContent("users"));
    await user.click(group);
    expect(await screen.findByRole("option", { name: "docker" })).toBeVisible();
    expect(screen.getByRole("option", { name: "root" })).toBeVisible();
  });

  it("chooses an import folder in the interface's own folder list", async () => {
    const { user } = await open("/add-ons/compose/files");
    await screen.findByRole("list", { name: "Files" }, LONG);
    // The plugin's add menu holds its imports.
    await user.click(screen.getByRole("button", { name: "Add" }));
    await user.click(
      await screen.findByRole("menuitem", { name: "Import one" }),
    );
    const dialog = await screen.findByRole("dialog", {}, LONG);
    await user.click(within(dialog).getByRole("button", { name: "Browse…" }));
    const folders = await within(dialog).findByRole(
      "group",
      { name: "Folders in /" },
      LONG,
    );
    await user.click(
      await within(folders).findByRole("button", { name: "srv" }, LONG),
    );
    await user.click(
      await within(dialog).findByRole("button", { name: "compose" }, LONG),
    );
    await within(dialog).findByRole("button", { name: "portainer-old" }, LONG);
    await user.click(
      within(dialog).getByRole("button", { name: "Use this folder" }),
    );
    expect(within(dialog).getByRole("textbox", { name: "Path" })).toHaveValue(
      "srv/compose/",
    );
    expect(lastParams("FolderBrowser.get")).toMatchObject({
      uuid: "79684322-3eac-11ea-a974-63a080abab18",
      type: "mntent",
      path: "srv/compose/",
    });
  });

  it("shows a container's logs with no question: a read of a general call", async () => {
    const { user } = await open("/add-ons/compose/containers");
    await screen.findByRole("list", { name: "Containers" }, LONG);
    await user.click(
      await screen.findByRole("button", { name: "logs: web-nginx" }, LONG),
    );
    await waitFor(() =>
      expect(callNames()).toContain("Compose.doContainerCommand"),
    );
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(lastParams("Compose.doContainerCommand")).toMatchObject({
      command: "logs",
    });
  });

  it("asks plainly before a stop, saying what stops and that nothing is erased", async () => {
    const { user } = await open("/add-ons/compose/services");
    await screen.findByRole("list", { name: "Services" }, LONG);
    await user.click(
      await screen.findByRole("button", { name: "stop: web-nginx" }, LONG),
    );
    const dialog = await screen.findByRole("alertdialog");
    expect(dialog).toHaveTextContent("Stop the Services entry web-nginx?");
    expect(dialog).toHaveTextContent(
      "The service's containers stop. Nothing is erased, and they can be started again.",
    );
    expect(within(dialog).getByRole("button", { name: "Stop" })).toBeVisible();
    expect(within(dialog).queryByRole("textbox")).toBeNull();
    expect(callNames()).not.toContain("Compose.doServiceCommand");
  });

  it("asks for the typed name before a volume is removed", async () => {
    const { user } = await open("/add-ons/compose/volumes");
    await screen.findByRole("list", { name: "Volumes" }, LONG);
    await user.click(
      await screen.findByRole("button", { name: "Delete: media_cache" }, LONG),
    );
    const dialog = await screen.findByRole("alertdialog");
    expect(dialog).toHaveTextContent(
      "This may erase data that cannot be recovered.",
    );
    expect(within(dialog).getByRole("textbox")).toBeVisible();
    expect(callNames()).not.toContain("Compose.doDockerVolumeCmd");
  });
});

// The QNAP plugin (openmediavault-qnap 8.0.26) on the mock: the owner's server showed rows titled
// "Entry 2", levels at a different place in each row with "Level" said twice, and Locate and Stop
// locate drawn alike (plugin contracts, section 3.6).
describe("moving between a plugin's pages (slice 19)", () => {
  const hrefs = (links: HTMLElement[]) =>
    links.map((l) => l.getAttribute("href"));

  it("lists the plugin's pages under its title and nested in the menu, the current one marked", async () => {
    await open("/add-ons/qnap/fan");
    await screen.findByRole("heading", { level: 1, name: "Fan control" }, LONG);
    // The bar under the title: the home first, then each page, the one shown marked.
    const bar = screen.getByRole("navigation", { name: "Pages of QNAP" });
    const links = within(bar).getAllByRole("link");
    expect(hrefs(links).slice(0, 3)).toEqual([
      "/ui/add-ons/qnap/home",
      "/ui/add-ons/qnap/overview",
      "/ui/add-ons/qnap/status",
    ]);
    expect(links[0]).toHaveAccessibleName("QNAP");
    expect(
      within(bar).getByRole("link", { name: "Fan control" }),
    ).toHaveAttribute("aria-current", "page");
    // Navigation, not tabs.
    expect(within(bar).queryByRole("tab")).toBeNull();
    // The menu nests the same pages under the plugin's entry, which stays a link to its home.
    const nav = screen.getByRole("navigation", { name: "Main navigation" });
    const nested = await within(nav).findByRole(
      "list",
      { name: "Pages under QNAP" },
      LONG,
    );
    expect(
      within(nested).getByRole("link", { name: "Fan control" }),
    ).toHaveAttribute("aria-current", "page");
    const home = within(nav).getByRole("link", { name: "QNAP" });
    expect(home).toHaveAttribute("href", "/ui/add-ons/qnap/home");
    expect(home).not.toHaveAttribute("aria-current");
    // The breadcrumb stays, as a second way back.
    expect(
      within(screen.getByRole("navigation", { name: "Breadcrumb" })).getByRole(
        "link",
        { name: "QNAP" },
      ),
    ).toHaveAttribute("href", "/ui/add-ons/qnap/home");
    expect(writes()).toEqual([]);
  });

  it("marks the home on the home, in the bar and the menu", async () => {
    await open("/add-ons/qnap/home");
    await screen.findByRole("heading", { level: 1, name: "QNAP" }, LONG);
    const bar = screen.getByRole("navigation", { name: "Pages of QNAP" });
    expect(within(bar).getByRole("link", { name: "QNAP" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    const nav = screen.getByRole("navigation", { name: "Main navigation" });
    expect(within(nav).getByRole("link", { name: "QNAP" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(
      await within(nav).findByRole("list", { name: "Pages under QNAP" }, LONG),
    ).toBeInTheDocument();
  });

  it("marks the page an edit page belongs with as its section", async () => {
    await open(`/add-ons/ftp/shares-edit/${SHARE_A}`);
    const bar = await screen.findByRole(
      "navigation",
      { name: "Pages of FTP" },
      LONG,
    );
    expect(within(bar).getByRole("link", { name: "Shares" })).toHaveAttribute(
      "aria-current",
      "true",
    );
  });

  it("shows no bar on a plugin's page in another group, which has no pages under it", async () => {
    await open("/add-ons/ftp/diagnostics-services-ftp");
    await screen.findByRole("heading", { level: 1 }, LONG);
    expect(
      screen.queryByRole("navigation", { name: "Pages of FTP" }),
    ).toBeNull();
    const nav = screen.getByRole("navigation", { name: "Main navigation" });
    expect(
      within(nav).queryByRole("list", { name: "Pages under FTP" }),
    ).toBeNull();
  });

  it("starts the ZFS plugin's bar with the ZFS page, under which the menu nests its pages", async () => {
    await open("/add-ons/zfs/scrubjobs");
    const bar = await screen.findByRole(
      "navigation",
      { name: "Pages of ZFS" },
      LONG,
    );
    const links = within(bar).getAllByRole("link");
    expect(links[0]).toHaveAttribute("href", "/ui/storage/zfs");
    expect(links[0]).toHaveAccessibleName("ZFS");
    expect(
      within(bar).getByRole("link", { name: "Scrub Jobs" }),
    ).toHaveAttribute("aria-current", "page");
    const nav = screen.getByRole("navigation", { name: "Main navigation" });
    const nested = await within(nav).findByRole(
      "list",
      { name: "Pages under ZFS" },
      LONG,
    );
    expect(
      within(nested).getByRole("link", { name: "Scrub Jobs" }),
    ).toHaveAttribute("aria-current", "page");
    expect(within(nav).getByRole("link", { name: "ZFS" })).not.toHaveAttribute(
      "aria-current",
    );
  });
});

describe("QNAP's pages", () => {
  it("titles each overview row from its data and shows each level once, as a meter", async () => {
    await open("/add-ons/qnap/overview");
    const list = await screen.findByRole("list", { name: "Overview" }, LONG);
    const rows = await within(list).findAllByRole("listitem", {}, LONG);
    expect(list).not.toHaveTextContent(/Entry \d/u);
    // A fan group by its "What", a sensor by its "Sensor" (its "What" is empty).
    expect(rows[0]).toHaveTextContent(/^Fans/u);
    expect(within(list).getByText("Processor")).toBeVisible();
    for (const row of rows) {
      expect(within(row).getByRole("meter", { name: "Level" })).toBeVisible();
      expect(within(row).getAllByText("Level")).toHaveLength(1);
    }
    // The plugin's own words for the figure, and its warning past its threshold.
    const bay3 = rows.find((r) => r.textContent?.startsWith("Bay 3"));
    expect(bay3).toHaveTextContent(/Warning\d+ °C, full speed at \d+ °C/u);
    expect(writes()).toEqual([]);
  });

  it("draws Locate and Stop locate with different marks, and lights a bay with no question", async () => {
    const { user } = await open("/add-ons/qnap/disks");
    const locate = await screen.findByRole(
      "button",
      { name: "Locate (the light blinks red for 10 minutes): Bay 1" },
      LONG,
    );
    const stop = screen.getByRole("button", { name: "Stop Locate: Bay 1" });
    const glyph = (button: HTMLElement) =>
      button.querySelector("svg")?.getAttribute("class");
    expect(glyph(locate)).toMatch(/lucide-lightbulb(?!-off)/u);
    expect(glyph(stop)).toMatch(/lucide-lightbulb-off/u);
    await user.click(locate);
    await waitFor(() =>
      expect(lastParams("Qnap.locate")).toEqual({ id: "bay1", enable: true }),
    );
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });

  it("keeps what a switch would hide in view, disabled, and says why once under the switch", async () => {
    const { user } = await open("/add-ons/qnap/frontpanel");
    const night = await screen.findByRole(
      "switch",
      { name: "Dim the lights at night" },
      LONG,
    );
    const starts = screen.getByRole("textbox", { name: /^Night starts at/u });
    const reason = "Turn on Dim the lights at night to change these.";
    expect(night).toBeChecked();
    expect(starts).toBeEnabled();
    expect(screen.queryByText(reason)).toBeNull();
    await user.click(night);
    // A switch only switches: the fields stay where they are, disabled, with one line why.
    expect(
      screen.getByRole("textbox", { name: /^Night starts at/u }),
    ).toBeDisabled();
    expect(
      screen.getByRole("textbox", { name: /^Night ends at/u }),
    ).toBeDisabled();
    expect(screen.getAllByText(reason)).toHaveLength(1);
    await user.click(night);
    expect(
      screen.getByRole("textbox", { name: /^Night starts at/u }),
    ).toBeEnabled();
    expect(screen.queryByText(reason)).toBeNull();
  });
});

describe("the ZFS plugin's list pages (slice 16)", () => {
  it("reads a getlist store with OMV's paging and shows no jobs as an empty state with Create", async () => {
    const state = newPluginMockState();
    state.zfs.snapshotJobs = [];
    await open("/add-ons/zfs/snapshotjobs", state);
    expect(
      await screen.findByText("No snapshot jobs yet.", {}, LONG),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Add the first snapshot job to see it here."),
    ).toBeInTheDocument();
    expect(screen.queryByText("Cannot read this page's settings.")).toBeNull();
    expect(lastParams("zfs.getSnapshotJobList")).toEqual({
      start: 0,
      limit: -1,
    });
    const main = screen.getByRole("main");
    expect(
      within(main).getByRole("link", { name: /create|add/iu }),
    ).toHaveAttribute("href", "/ui/add-ons/zfs/snapshotjobs-create");
  });

  it("lists a getlist store's rows", async () => {
    await open("/add-ons/zfs/scrubjobs");
    expect(
      await screen.findByText("Monthly check of tank", {}, LONG),
    ).toBeInTheDocument();
    expect(lastParams("zfs.getScrubJobList")).toEqual({ start: 0, limit: -1 });
  });
});

describe("a plugin's button to the service's own web page (UI-3, owner 2026-12-31)", () => {
  const FILE_BROWSER = "/add-ons/filebrowser/home";

  it("opens the saved port on this page's host in a new tab", async () => {
    await open(FILE_BROWSER);
    const link = await screen.findByRole(
      "link",
      { name: "Open UI (opens in a new tab)" },
      LONG,
    );
    expect(link).toHaveAttribute(
      "href",
      `http://${window.location.hostname}:3670/`,
    );
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
    expect(lastParams("FileBrowser.get")).toBeDefined();
  });

  it("opens https when a certificate is saved, and nothing while the service is off", async () => {
    const state = newPluginMockState();
    state.fileBrowser.settings = {
      ...state.fileBrowser.settings,
      port: 8443,
      sslcertificateref: "6c5a1f2e-7d3b-4c8a-9e10-2b3c4d5e6f70",
    };
    const view = await open(FILE_BROWSER, state);
    expect(
      await screen.findByRole(
        "link",
        { name: "Open UI (opens in a new tab)" },
        LONG,
      ),
    ).toHaveAttribute("href", `https://${window.location.hostname}:8443/`);
    view.unmount();

    const off = newPluginMockState();
    off.fileBrowser.settings = { ...off.fileBrowser.settings, enable: false };
    await open(FILE_BROWSER, off);
    expect(
      await screen.findByRole(
        "button",
        { name: "Open UI (opens in a new tab)" },
        LONG,
      ),
    ).toBeDisabled();
    expect(
      screen.queryByRole("link", { name: "Open UI (opens in a new tab)" }),
    ).toBeNull();
  });
});
