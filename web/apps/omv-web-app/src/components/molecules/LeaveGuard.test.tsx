// SPDX-License-Identifier: GPL-3.0-or-later
// One question per leave (owner, 2026-12-23): a page with unsaved changes asks in the app's dialog
// when the person moves inside the app, and the browser's own prompt is off for that leave once they
// confirm; a reload asks with the browser's prompt only.
import {
  createBrowserHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from "@tanstack/react-router";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import "../../services/i18n/index.ts";
import { LeaveGuard } from "./LeaveGuard.tsx";

/** What the browser asks before it unloads the page: true when a listener holds the leave. */
function browserWouldAsk(): boolean {
  const event = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(event);
  return event.defaultPrevented;
}

let destroy: (() => void) | undefined;
afterEach(() => {
  destroy?.();
  destroy = undefined;
  window.history.replaceState(null, "", "/");
});

/**
 * A form page with unsaved changes and two ways on: a page whose code never arrives (the leave stays
 * in progress, as when the router reloads the document for the next page's missing code), and the
 * same page at another address (the page stays). This router is the test's own, so the moves go
 * through its history (the app's typed links and `navigate` name the app's routes only).
 */
function renderGuarded() {
  window.history.replaceState(null, "", "/form");
  const root = createRootRoute({ component: () => <Outlet /> });
  const form = createRoute({
    getParentRoute: () => root,
    path: "/form",
    validateSearch: (search: Record<string, unknown>) => ({
      tab: typeof search.tab === "string" ? search.tab : undefined,
    }),
    component: () => (
      <main>
        <h1>Proxy</h1>
        <LeaveGuard when />
      </main>
    ),
  });
  const elsewhere = createRoute({
    getParentRoute: () => root,
    path: "/elsewhere",
    loader: () => new Promise<never>(() => undefined),
    component: () => <h1>Dashboard</h1>,
  });
  const history = createBrowserHistory();
  destroy = () => history.destroy();
  const router = createRouter({
    routeTree: root.addChildren([form, elsewhere]),
    history,
  });
  render(<RouterProvider router={router} />);
  return {
    router,
    toDashboard: () =>
      act(() => {
        history.push("/elsewhere");
      }),
    toSecondTab: () =>
      act(() => {
        history.push("/form?tab=second");
      }),
  };
}

describe("LeaveGuard", () => {
  it("leaves a reload to the browser's prompt alone, with no dialog of its own", async () => {
    renderGuarded();
    await screen.findByRole("heading", { name: "Proxy" });
    expect(browserWouldAsk()).toBe(true);
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });

  it("asks once: after Leave in its dialog, the browser does not ask again for that leave", async () => {
    const user = userEvent.setup();
    const app = renderGuarded();
    await screen.findByRole("heading", { name: "Proxy" });
    await app.toDashboard();
    const dialog = await screen.findByRole("alertdialog", {
      name: "Leave without saving?",
    });
    expect(dialog).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: "Leave without saving" }),
    );
    // The next page has not arrived; this page and its guard are still here, and the document
    // could unload now (the router's reload for code missing after an update).
    expect(screen.getByRole("heading", { name: "Proxy" })).toBeInTheDocument();
    expect(browserWouldAsk()).toBe(false);
  });

  it("asks again, with the browser's prompt, when the leave was not taken", async () => {
    const user = userEvent.setup();
    const app = renderGuarded();
    await screen.findByRole("heading", { name: "Proxy" });
    await app.toDashboard();
    await screen.findByRole("alertdialog", { name: "Leave without saving?" });
    await user.click(screen.getByRole("button", { name: "Stay on this page" }));
    expect(browserWouldAsk()).toBe(true);
  });

  it("arms the browser's prompt again when the page stays at another address", async () => {
    const user = userEvent.setup();
    const { router, toSecondTab } = renderGuarded();
    await screen.findByRole("heading", { name: "Proxy" });
    await toSecondTab();
    await screen.findByRole("alertdialog", { name: "Leave without saving?" });
    await user.click(
      screen.getByRole("button", { name: "Leave without saving" }),
    );
    await expect
      .poll(() => router.state.location.search)
      .toEqual({ tab: "second" });
    expect(screen.getByRole("heading", { name: "Proxy" })).toBeInTheDocument();
    await expect.poll(browserWouldAsk).toBe(true);
  });
});
