// SPDX-License-Identifier: GPL-3.0-or-later
// The one way to the classic interface (slice 10): "Classic" in the top bar, beside the account menu,
// opens the page the reader is on there, in a new tab; on a phone the account menu offers it instead.
// Through the whole app on MSW serving the contract's examples.
import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PHONE_QUERY } from "../../hooks/useMediaQuery.ts";
import { answerPlugins } from "../../test/plugins.ts";
import { renderApp } from "../../test/renderApp.tsx";

const LONG = { timeout: 8000 };
const THIS_PAGE = "Classic interface: open this page (opens in a new tab)";
const START_PAGE =
  "Classic interface: open the start page (opens in a new tab)";

const bar = () => screen.getAllByRole("banner")[0]!;

async function shell(path: string) {
  const view = await renderApp({ signedIn: true, path });
  await screen.findAllByRole("banner");
  return view;
}

/** A viewport under 640px, as the account menu reads it. */
function asPhone() {
  vi.spyOn(window, "matchMedia").mockImplementation(
    (query: string) =>
      ({
        matches: query === PHONE_QUERY,
        media: query,
        onchange: null,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
        addListener: () => undefined,
        removeListener: () => undefined,
        dispatchEvent: () => false,
      }) as MediaQueryList,
  );
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("Classic in the top bar", () => {
  it("opens the page the reader is on in the classic interface, in a new tab", async () => {
    await shell("/storage/disks");
    const link = await within(bar()).findByRole("link", { name: THIS_PAGE });
    expect(link).toHaveAttribute("href", "/#/storage/disks");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
    expect(link).toHaveTextContent("Classic");
    // It sits right before the account menu.
    const account = within(bar()).getByRole("button", { name: /^Account/ });
    expect(link.parentElement?.nextElementSibling).toBe(account);
    // The page itself no longer links there.
    await screen.findByRole("heading", { level: 1, name: "Disks" });
    expect(
      within(screen.getByRole("main")).queryByRole("link", {
        name: /classic interface/i,
      }),
    ).toBeNull();
  });

  it("follows the reader to the next page", async () => {
    const { user } = await shell("/storage/disks");
    await within(bar()).findByRole("link", { name: THIS_PAGE });
    await user.click(
      within(
        screen.getAllByRole("navigation", { name: "Main navigation" })[0]!,
      ).getByRole("button", { name: "Services" }),
    );
    await user.click(screen.getAllByRole("link", { name: /^SMB/ })[0]!);
    await waitFor(() =>
      expect(
        within(bar()).getByRole("link", { name: THIS_PAGE }),
      ).toHaveAttribute("href", "/#/services/smb/settings"),
    );
  });

  it("opens the start page from a page the classic interface does not have", async () => {
    await shell("/about");
    const link = await within(bar()).findByRole("link", { name: START_PAGE });
    expect(link).toHaveAttribute("href", "/");
  });

  it("opens a plugin page at the address the checked plugin index gives", async () => {
    const view = await renderApp({
      signedIn: true,
      path: "/add-ons/ftp/shares",
    });
    answerPlugins({ session: view.mock });
    await waitFor(
      () =>
        expect(
          within(bar()).getByRole("link", { name: THIS_PAGE }),
        ).toHaveAttribute("href", "/#/services/ftp/shares"),
      LONG,
    );
  });

  it("is not in the account menu where the top bar has room for it", async () => {
    const { user } = await shell("/storage/disks");
    await user.click(
      screen.getByRole("button", { name: "Account: example-user" }),
    );
    await screen.findByRole("menuitem", { name: "About this interface" });
    expect(
      screen.queryByRole("menuitem", { name: /classic interface/i }),
    ).toBeNull();
  });
});

describe("Classic in the account menu on a phone", () => {
  it("opens the page the reader is on in the classic interface, in a new tab", async () => {
    asPhone();
    const { user } = await shell("/system/date-time");
    await user.click(
      screen.getByRole("button", { name: "Account: example-user" }),
    );
    const item = await screen.findByRole("menuitem", {
      name: "Open this page in the classic interface (opens in a new tab)",
    });
    expect(item).toHaveAttribute("href", "/#/system/date-time");
    expect(item).toHaveAttribute("target", "_blank");
    expect(item).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("opens the start page from a page the classic interface does not have", async () => {
    asPhone();
    const { user } = await shell("/about");
    await user.click(
      screen.getByRole("button", { name: "Account: example-user" }),
    );
    const item = await screen.findByRole("menuitem", {
      name: "Open the classic interface (opens in a new tab)",
    });
    expect(item).toHaveAttribute("href", "/");
  });
});
