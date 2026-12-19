// SPDX-License-Identifier: GPL-3.0-or-later
// Network > Interfaces (phase 5 network design 3) through the whole app on MSW, with the network
// mock's stories: the connection line, the attention lines worst first (the unmanaged port as a plain
// line, VM fact 18.2 #7), "Add…" with its reasons, the table with members under their bond or
// bridge, "This page uses it", "Part of", "Runs on", how and the address of each family, the pending
// mark, virtual interfaces counted, the ports picture (redesign-network 3); the states of 3.3; hostile values as inert text; a normal user.
import type { FixedAnswer } from "@atrium-ui/react-api-omv/mocks";
import { screen, waitFor, within } from "@testing-library/react";
import { delay, http } from "msw";
import { describe, expect, it } from "vitest";
import type { ScenarioName } from "../../mocks/scenarios.ts";
import {
  requestRowFocus,
  rowFocusRequest,
} from "../../network/newIfaceFocus.ts";
import { renderApp } from "../../test/renderApp.tsx";
import { callNames, server } from "../../test/server.ts";

async function page(scenario: ScenarioName, answers = {}) {
  const view = await renderApp({
    signedIn: true,
    scenario,
    path: "/network/interfaces",
    answers,
  });
  await screen.findByRole("heading", { level: 1, name: "Interfaces" });
  return view;
}

const table = () => screen.findByRole("table", undefined, { timeout: 3000 });
const row = (name: string) => {
  const link = within(screen.getByRole("table")).getAllByRole("link", {
    name,
  })[0];
  const tr = link?.closest("tr") ?? null;
  if (tr === null) {
    throw new Error(`no row for ${name}`);
  }
  return tr;
};

describe("3.2: the populated page", () => {
  it("says which interface this page uses, and lists each one with its connection and addresses", async () => {
    await page("networkOne");
    await table();
    expect(screen.getByText(/^This page uses (?!it$)/u)).toHaveTextContent(
      "This page uses enp2s0 at 192.0.2.10.",
    );
    const enp2s0 = row("enp2s0");
    expect(enp2s0).toHaveTextContent("Ethernet");
    expect(enp2s0).toHaveTextContent("This page uses it");
    expect(enp2s0).toHaveTextContent("1 Gbit/s");
    expect(enp2s0).toHaveTextContent("00:00:5e:00:53:01");
    expect(enp2s0).toHaveTextContent("DHCP192.0.2.10/24");
    expect(enp2s0).toHaveTextContent("Auto (SLAAC)2001:db8::10/64");
    expect(
      within(enp2s0).getByRole("link", { name: "enp2s0" }),
    ).toHaveAttribute("href", "/ui/network/interfaces/enp2s0");
    // Loopback is left out; the link is a status (redesign-network 3).
    expect(screen.queryByRole("link", { name: "lo" })).toBeNull();
    expect(enp2s0.querySelector("[data-slot=status-pill]")).toHaveAttribute(
      "data-status",
      "ok",
    );
    expect(
      screen.getByRole("link", {
        name: /^Interfaces in the classic interface/u,
      }),
    ).toHaveAttribute("href", "/#/network/interfaces");
    // The answer: the status and the count, and the ports picture with this page's port.
    expect(screen.getByText("Connected")).toBeVisible();
    expect(screen.getByText("1 port with a link")).toBeVisible();
    expect(
      screen.getByRole("img", {
        name: "The NAS's ports: 1 port with a link. This page uses enp2s0.",
      }),
    ).toBeInTheDocument();
    expect(
      screen.queryByText("Traffic charts are in the classic interface."),
    ).toBeNull();
    expect(screen.queryByRole("button", { name: "Refresh" })).toBeNull();
  });

  it("shows a port with no settings as not set up here, with no address", async () => {
    await page("networkTwo");
    await table();
    const enp3s0 = row("enp3s0");
    expect(enp3s0).toHaveTextContent("Not set up");
    expect(enp3s0).toHaveTextContent("Not set up hereNo address");
    expect(row("enp2s0")).toHaveTextContent("Static192.0.2.10/24");
  });

  it("lists members under their bond or bridge, with Part of and Runs on", async () => {
    await page("networkLayers");
    const frame = await table();
    const order = within(frame)
      .getAllByRole("row")
      .slice(1)
      .map((r) => within(r).getAllByRole("link")[0]?.textContent ?? "");
    // Each member sits right under its parent, one level in.
    const bond = order.indexOf("bond0");
    expect(order.slice(bond + 1, bond + 3).sort()).toEqual([
      "enp26s0",
      "enp3s0",
    ]);
    const bridge = order.indexOf("br0");
    expect(order[bridge + 1]).toBe("enp4s0");
    expect(order.filter((n) => n === "enp3s0")).toHaveLength(1);
    expect(row("enp3s0")).toHaveAttribute("data-depth", "1");
    expect(row("bond0")).toHaveAttribute("data-depth", "0");
    expect(row("enp3s0")).toHaveTextContent("Part of bond0");
    expect(row("enp4s0")).toHaveTextContent("Part of br0");
    expect(row("bond0.10")).toHaveTextContent("Runs on bond0");
    expect(row("bond0.10")).toHaveTextContent("This page uses it");
    expect(row("bond0")).not.toHaveTextContent("This page uses it");
    // The picture: the bond as a bracket under its ports, the VLAN as a tag, the bridge over a port.
    const picture = screen.getByRole("img", { name: /^The NAS's ports/u });
    const bracket = [...picture.querySelectorAll('[data-part="bracket"]')].map(
      (b) => b.textContent,
    );
    expect(bracket.some((b) => b?.startsWith("bond0 Bond"))).toBe(true);
    expect(bracket.some((b) => b?.startsWith("br0 Bridge"))).toBe(true);
    expect(picture).toHaveTextContent("VLAN 10 bond0.10");
  });

  it("counts virtual interfaces under the table instead of listing them", async () => {
    await page("networkVpn");
    await table();
    expect(
      screen.getByText(
        "Also 1 virtual interface, used by containers or VPNs, is not shown.",
      ),
    ).toBeVisible();
    expect(screen.queryByRole("link", { name: "wg0" })).toBeNull();
  });

  it("marks settings not applied yet, and leads with them in the attention lines", async () => {
    await page("networkPending");
    await table();
    expect(row("enp3s0")).toHaveTextContent("Not applied");
    const line = screen.getByText(/are not applied yet/u);
    expect(line).toHaveTextContent(
      "The settings of enp3s0 are not applied yet.",
    );
    expect(within(line).getByRole("link", { name: "enp3s0" })).toHaveAttribute(
      "href",
      "/ui/network/interfaces/enp3s0",
    );
  });

  it("says plainly when this page's port has no settings here, with no offer to set it up as it is (VM fact)", async () => {
    await page("networkUnmanaged");
    await table();
    expect(screen.getByText(/It is set up elsewhere/u)).toHaveTextContent(
      "This page uses enp2s0. It is set up elsewhere and changes here leave it as it is.",
    );
    expect(screen.queryByText(/Set it up as it is now/u)).toBeNull();
    expect(screen.queryByText(/may leave it without an address/u)).toBeNull();
  });
});

describe("5.7: after a new interface is saved", () => {
  it("moves focus to its row once listed, and forgets the request", async () => {
    const { app } = await renderApp({
      signedIn: true,
      scenario: "networkTwo",
      path: "/account/settings",
    });
    requestRowFocus("enp3s0");
    await app.router.navigate({ to: "/network/interfaces" });
    await table();
    await waitFor(() =>
      expect(
        within(screen.getByRole("table")).getByRole("link", { name: "enp3s0" }),
      ).toHaveFocus(),
    );
    expect(rowFocusRequest()).toBeNull();
  });
});

describe("3.2 item 4: Set up…", () => {
  it("offers each kind, with the reason beside an item that has nothing to choose from", async () => {
    const { user } = await page("networkOne");
    await table();
    await user.click(screen.getByRole("button", { name: "Add an interface" }));
    const menu = await screen.findByRole("menu");
    const port = within(menu).getByRole("menuitem", {
      name: /Ethernet/u,
    });
    expect(port).toHaveTextContent("Every port is set up.");
    expect(port).toHaveAttribute("aria-disabled", "true");
    expect(
      within(menu).getByRole("menuitem", { name: /Wi-Fi/u }),
    ).toHaveTextContent("Every Wi-Fi device is set up, or the NAS has none.");
    expect(
      within(menu).getByRole("menuitem", { name: /^Bond/u }),
    ).toHaveTextContent("A bond needs a port with no settings.");
    // A VLAN can run on the port with settings.
    expect(
      within(menu).getByRole("menuitem", { name: "VLAN" }),
    ).not.toHaveAttribute("aria-disabled", "true");
  });

  it("offers a network port when one has no settings", async () => {
    const { user } = await page("networkTwo");
    await table();
    await user.click(screen.getByRole("button", { name: "Add an interface" }));
    const menu = await screen.findByRole("menu");
    const port = within(menu).getByRole("menuitem", { name: "Ethernet port" });
    expect(port).not.toHaveAttribute("aria-disabled", "true");
    await user.click(port);
    await waitFor(() =>
      expect(window.location.pathname).toBe("/ui/network/interfaces/add/port"),
    );
  });
});

describe("3.3: states", () => {
  it("while loading, works out which interface this page uses", async () => {
    const { app } = await renderApp({
      signedIn: true,
      scenario: "networkOne",
      path: "/account/settings",
    });
    // Answered after the scenario's own answers, so this one is asked first.
    server.use(
      http.post("*/rpc.php", async ({ request }) => {
        const body = (await request.clone().json()) as { method?: string };
        if (body.method === "enumerateDevicesList") {
          await delay("infinite");
        }
        return undefined;
      }),
    );
    await app.router.navigate({ to: "/network/interfaces" });
    expect(
      await screen.findByText("Reading the interfaces…"),
    ).toBeInTheDocument();
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("when the interfaces cannot be read: the server's message, Try again, and nothing to add to", async () => {
    const { user } = await page("networkReadFails");
    expect(
      await screen.findByText("Cannot read the network interfaces."),
    ).toBeVisible();
    expect(screen.getByText(/Cannot open netlink socket/u)).toBeVisible();
    expect(
      screen.getByText(
        "The interface this page uses is unknown because the interfaces cannot be read.",
      ),
    ).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Add an interface" }),
    ).toBeNull();
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(
      callNames().filter((c) => c === "Network.enumerateDevicesList").length,
    ).toBeGreaterThan(1);
  });

  it("when the settings cannot be read: what is in use, Settings not read, and Set up… unavailable with the reason", async () => {
    await page("networkReadFailsList");
    await table();
    expect(row("enp2s0")).toHaveTextContent("Not read192.0.2.10/24");
    const setUp = screen.getByRole("button", { name: "Add an interface" });
    expect(setUp).toHaveAttribute("aria-disabled", "true");
    expect(setUp).toHaveAccessibleDescription(
      "Cannot read the network settings.",
    );
  });

  it("is empty when the NAS reports nothing but loopback and virtual interfaces", async () => {
    const empty: FixedAnswer = {
      status: 200,
      value: {
        total: 1,
        data: [
          {
            uuid: "fa4b1c66-ef79-11e5-87a0-0002b3a176b4",
            devicename: "lo",
            type: "loopback",
            address: "127.0.0.1",
            netmask: "255.0.0.0",
            prefix: 8,
            gateway: "",
            address6: "::1",
            netmask6: "",
            prefix6: 128,
            gateway6: "",
            ether: "00:00:00:00:00:00",
            mtu: "65536",
            state: "UNKNOWN",
            link: true,
            vlan: false,
            vlanid: -1,
            speed: -1,
            description: "lo",
            _used: false,
            _readonly: false,
          },
        ],
      },
    };
    await page("networkOne", { networkEnumerateDevicesList: () => empty });
    expect(
      await screen.findByText(
        "No physical network ports. There are only virtual interfaces.",
      ),
    ).toBeVisible();
  });
});

describe("hostile values", () => {
  it("renders names, addresses and notes from the NAS as inert text", async () => {
    await page("networkHostile");
    await table();
    expect(row("enx00005e005301")).toHaveTextContent("This page uses it");
    expect(document.querySelector("img")).toBeNull();
    expect(document.querySelector("script")).toBeNull();
  });
});

describe("14.1: a normal user", () => {
  it("gets the only-administrators page, and nothing is called first", async () => {
    await renderApp({
      signedIn: true,
      scenario: "user",
      path: "/network/interfaces",
    });
    expect(
      await screen.findByText("Only administrators can open this page."),
    ).toBeVisible();
    await waitFor(() => expect(callNames()).toContain("System.getInformation"));
    for (const call of callNames()) {
      expect(call.startsWith("Network.")).toBe(false);
    }
  });
});
