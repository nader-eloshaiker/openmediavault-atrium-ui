// SPDX-License-Identifier: GPL-3.0-or-later
// "What uses it now" and ZFS's cache on the dashboard (owner, 2026-12-30), through the whole app on
// the mock: the lists show five lines until the person chooses 3 or 10, and with the ZFS plugin in
// the index the memory list says how much of the memory used is ZFS's cache, and the memory chart
// draws it as a band of its own.
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { showAround } from "../../shell/showAround.ts";
import { useBusiestCountStore } from "../../stores/useBusiestCountStore.ts";
import { useSeenStore } from "../../stores/useSeenStore.ts";
import { useWelcomeStore } from "../../stores/useWelcomeStore.ts";
import { answerPlugins } from "../../test/plugins.ts";
import { renderApp } from "../../test/renderApp.tsx";

const LONG = { timeout: 12000 };

beforeEach(() => {
  useWelcomeStore.setState({ seen: true });
  useSeenStore.setState({ seen: ["tip.new-interface", "tip.trace"] });
  showAround.reset();
});
afterEach(() => {
  useBusiestCountStore.setState({ count: 5 });
});

const column = (name: string) =>
  screen.getByRole("region", { name }) as HTMLElement;

describe("DashboardBusiest", () => {
  it("shows five lines in each list, and as many as the person chooses", async () => {
    const user = userEvent.setup();
    await renderApp({ signedIn: true });
    await screen.findByRole("heading", { name: "Memory, by program" }, LONG);
    await waitFor(
      () =>
        expect(
          within(column("Memory, by program")).getAllByRole("listitem"),
        ).toHaveLength(5),
      LONG,
    );
    const choice = screen.getByRole("radiogroup", {
      name: "Lines in each list",
    });
    await user.click(within(choice).getByRole("radio", { name: "3" }));
    expect(
      within(column("Memory, by program")).getAllByRole("listitem"),
    ).toHaveLength(3);
    expect(
      within(column("Processor, by program")).queryAllByRole("listitem").length,
    ).toBeLessThanOrEqual(3);
    expect(useBusiestCountStore.getState().count).toBe(3);
  });

  it("says how much of the memory used is ZFS's cache, and draws it in the memory chart", async () => {
    const view = await renderApp({ signedIn: true });
    answerPlugins({ session: view.mock });
    const memory = await screen.findByRole(
      "region",
      { name: "Memory, by program" },
      LONG,
    );
    await within(memory).findByText(
      /^The ZFS cache holds .+ of the .+ in use\./u,
      {},
      LONG,
    );
    // The chart's text alternative names the band, and the plot draws it.
    await waitFor(
      () =>
        expect(
          screen.getByRole("img", {
            name: /ZFS cache, inside the memory used/u,
          }),
        ).toBeInTheDocument(),
      LONG,
    );
    expect(document.querySelector('[data-part="band"]')).not.toBeNull();
  });

  it("draws no band and says nothing of a cache without the ZFS plugin in the index", async () => {
    await renderApp({ signedIn: true });
    const memory = await screen.findByRole(
      "region",
      { name: "Memory, by program" },
      LONG,
    );
    await waitFor(
      () =>
        expect(within(memory).getAllByRole("listitem").length).toBeGreaterThan(
          0,
        ),
      LONG,
    );
    expect(within(memory).queryByText(/ZFS cache/u)).toBeNull();
    expect(document.querySelector('[data-part="band"]')).toBeNull();
  });
});
