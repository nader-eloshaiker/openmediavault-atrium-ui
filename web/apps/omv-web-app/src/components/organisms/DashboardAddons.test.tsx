// SPDX-License-Identifier: GPL-3.0-or-later
// The plugins' dashboard items through the whole app on the mock (slice 12): the Add-ons area from
// the classic interface's choice, the notice of new items and its Dismiss, an item whose read fails,
// and the "Dashboard items" page with its switches, moves, Save and states. The plugin index and the
// plugins' backends are the mock's (pluginScenarios.ts); the store is the mock session's.
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { BOARD_KEY } from "../../dashboard/boardModel.ts";
import { answerPlugins } from "../../test/plugins.ts";
import { renderApp } from "../../test/renderApp.tsx";
import { callNames, seenCalls, server } from "../../test/server.ts";

const LONG = { timeout: 8000 };

/** The writes of the dashboard's key (the disk kinds have their own, written as they are learned). */
const storeWrites = () =>
  seenCalls.filter(
    (c) =>
      c.call === "WebGui.setLocalStorageItem" &&
      (c.params as { key?: unknown } | null)?.key === BOARD_KEY,
  );

async function openDashboard(options: Parameters<typeof renderApp>[0] = {}) {
  const view = await renderApp({ signedIn: true, path: "/", ...options });
  answerPlugins({ session: view.mock });
  return view;
}

const addons = () => screen.findByRole("region", { name: "Add-ons" }, LONG);

describe("the dashboard's Add-ons area", () => {
  it("shows the items chosen in the classic interface, a card per add-on, and writes nothing", async () => {
    await openDashboard();
    const area = await addons();
    const ups = await within(area).findByRole("region", { name: "UPS" }, LONG);
    expect(
      await within(ups).findByRole("meter", { name: "Battery" }, LONG),
    ).toHaveAttribute("aria-valuetext", "100%");
    expect(ups).toHaveTextContent("Low: 20%");
    // The UPS load is a live chart: one line, drawn from the readings of this visit.
    expect(
      await within(ups).findByRole("img", { name: "Load, live" }, LONG),
    ).toBeInTheDocument();

    const qnap = within(area).getByRole("region", { name: "QNAP" });
    expect(
      await within(qnap).findByText("Fan 1", undefined, LONG),
    ).toBeInTheDocument();

    const compose = within(area).getByRole("region", { name: "Compose" });
    const table = await within(compose).findByRole(
      "table",
      { name: "Containers" },
      LONG,
    );
    // The service's own row and the containers, the image as plain text.
    expect(within(table).getByText("Docker")).toBeInTheDocument();
    expect(table.querySelector("a, b, img")).toBeNull();

    // Opening the dashboard writes nothing (UI-4); the timed reads are background reads (UI-14).
    expect(storeWrites()).toEqual([]);
    await waitFor(() => expect(callNames()).toContain("Nut.getVariables"));
    expect(
      seenCalls.filter((c) => c.call === "Nut.getVariables")[0]?.background,
    ).toBe(true);
  });

  it("names the add-ons with new items, and Dismiss stores them as shown", async () => {
    const view = await openDashboard();
    const notice = await screen.findByRole(
      "region",
      { name: "New dashboard items: Compose, QNAP, UPS, and ZFS" },
      LONG,
    );
    expect(
      within(notice).getByRole("link", { name: "Choose dashboard items" }),
    ).toHaveAttribute("href", "/ui/account/dashboard");
    fireEvent.click(
      within(notice).getByRole("button", {
        name: "Dismiss the notice about new dashboard items",
      }),
    );
    await waitFor(() =>
      expect(
        screen.queryByRole("region", { name: /^New dashboard items/u }),
      ).toBeNull(),
    );
    expect(storeWrites()).toHaveLength(1);
    const stored = view.mock.localStore[BOARD_KEY] ?? "";
    expect(stored).toContain("16b7007d-1585-4920-8893-073af0e3356c");
    expect(stored).not.toMatch(/UPS|QNAP|Compose/u);
    // What was shown stays shown.
    expect(
      within(await addons()).getByRole("region", { name: "UPS" }),
    ).toBeInTheDocument();
  });

  it("says when an item's read failed, with the server's words, and reads again on Try again", async () => {
    await openDashboard();
    // The UPS answers with an error until "Try again".
    let fail = true;
    server.use(
      http.post("*/rpc.php", async ({ request }) => {
        const body = (await request.clone().json()) as { method?: string };
        if (body.method !== "getVariables" || !fail) {
          return undefined;
        }
        return HttpResponse.json(
          {
            response: null,
            error: {
              code: 0,
              message: "upsc: Driver not connected",
              trace: "",
            },
          },
          { status: 500 },
        );
      }),
    );
    const area = await addons();
    const ups = await within(area).findByRole("region", { name: "UPS" }, LONG);
    // The battery and the load share one read, so both say it failed.
    expect(
      await within(ups).findAllByText(
        "Cannot read this item.",
        undefined,
        LONG,
      ),
    ).toHaveLength(2);
    expect(ups).toHaveTextContent("upsc: Driver not connected");
    fail = false;
    const [again] = within(ups).getAllByRole("button", { name: "Try again" });
    fireEvent.click(again as HTMLElement);
    expect(
      await within(ups).findByRole("meter", { name: "Battery" }, LONG),
    ).toBeInTheDocument();
    expect(
      await within(ups).findByRole("img", { name: "Load, live" }, LONG),
    ).toBeInTheDocument();
  });

  it("is not on the dashboard when no add-on offers items", async () => {
    await renderApp({ signedIn: true, path: "/" });
    await screen.findByRole("heading", { name: "System map" }, LONG);
    expect(screen.queryByRole("region", { name: "Add-ons" })).toBeNull();
    expect(
      screen.queryByRole("region", { name: /^New dashboard items/u }),
    ).toBeNull();
  });
});

describe("the Dashboard items page", () => {
  async function openChooser(options: Parameters<typeof renderApp>[0] = {}) {
    const view = await renderApp({
      signedIn: true,
      path: "/account/dashboard",
      ...options,
    });
    answerPlugins({ session: view.mock });
    await screen.findByRole("heading", { name: "Dashboard items", level: 1 });
    return view;
  }

  it("turns an item on, moves an add-on up and saves only on Save", async () => {
    const view = await openChooser();
    const qnap = await screen.findByRole("region", { name: "QNAP" }, LONG);
    const fan = within(qnap).getByRole("switch", { name: "Show Fan power" });
    expect(fan).not.toBeChecked();
    fireEvent.click(fan);
    expect(fan).toBeChecked();
    // A new item is marked, until a save marks it as shown.
    expect(qnap).toHaveTextContent("New");

    const ups = screen.getByRole("region", { name: "UPS" });
    fireEvent.click(within(ups).getByRole("button", { name: "Move UPS up" }));
    fireEvent.click(within(ups).getByRole("button", { name: "Move UPS up" }));
    const names = screen
      .getAllByRole("heading", { level: 3 })
      .map((h) => h.textContent);
    expect(names).toEqual(["UPS", "Compose", "QNAP", "ZFS"]);
    // At the top, Move up stays focusable but does nothing.
    expect(
      within(ups).getByRole("button", { name: "Move UPS up" }),
    ).toHaveAttribute("aria-disabled", "true");

    expect(storeWrites()).toEqual([]);
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(
      await screen.findByText("Dashboard choice saved.", undefined, LONG),
    ).toBeInTheDocument();
    expect(storeWrites()).toHaveLength(1);
    const value = JSON.parse(view.mock.localStore[BOARD_KEY] ?? "{}") as {
      order: string[];
      show: string[];
    };
    expect(value.show).toContain("bac88621-9b2c-4a30-8afa-438cf3d37f9c");
    expect(
      value.order.filter((id) => id.startsWith("plugin:")).slice(0, 3),
    ).toEqual(["plugin:nut", "plugin:compose", "plugin:qnap"]);
    expect(within(qnap).queryByText("New")).toBeNull();
  });

  it("turns off a section of the dashboard and Discard puts it back", async () => {
    await openChooser();
    const temps = await screen.findByRole(
      "switch",
      { name: "Show Disk temperatures" },
      LONG,
    );
    expect(temps).toBeChecked();
    // The Add-ons area moves but has no switch.
    expect(screen.queryByRole("switch", { name: "Show Add-ons" })).toBeNull();
    fireEvent.click(temps);
    fireEvent.click(screen.getByRole("button", { name: "Discard changes" }));
    expect(
      screen.getByRole("switch", { name: "Show Disk temperatures" }),
    ).toBeChecked();
    expect(storeWrites()).toEqual([]);
  });

  it("says when the store cannot be read", async () => {
    await openChooser({
      answers: {
        webGuiGetLocalStorageItems: {
          status: 500,
          message: "No store",
          code: 0,
        },
      },
    });
    expect(
      await screen.findByText(
        "Cannot read your dashboard choice.",
        undefined,
        LONG,
      ),
    ).toBeInTheDocument();
    expect(screen.getByText("No store")).toBeInTheDocument();
  });

  it("says when no add-on offers items", async () => {
    await renderApp({ signedIn: true, path: "/account/dashboard" });
    expect(
      await screen.findByText(
        "No installed add-on offers dashboard items.",
        undefined,
        LONG,
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("switch", { name: "Show System map" }),
    ).toBeChecked();
  });

  it("is for administrators only", async () => {
    await renderApp({
      scenario: "user",
      signedIn: true,
      path: "/account/dashboard",
    });
    expect(
      await screen.findByRole("heading", { name: "Dashboard items" }, LONG),
    ).toBeInTheDocument();
    expect(screen.queryByRole("switch")).toBeNull();
  });
});
