// SPDX-License-Identifier: GPL-3.0-or-later
// The top bar: the shell's, with the brand at the start and its controls at the end; and the centred
// one of the sign-in page, the brand alone in the middle and nothing to press but what it is given.
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { TopBar, TopBarBrand, TopBarClassicLink } from "./top-bar";

describe("TopBar", () => {
  it("keeps its controls at the start alignment", () => {
    render(
      <TopBar
        brand={<TopBarBrand productName="openmediavault" href="/ui/" />}
        user={<button type="button">Account</button>}
      />,
    );
    expect(screen.getByRole("banner")).toHaveAttribute("data-align", "start");
    expect(screen.getByRole("link", { name: "openmediavault" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Account" })).toBeVisible();
  });

  it("centred, shows the brand alone, as text and not a link", () => {
    render(
      <TopBar
        align="center"
        brand={
          <TopBarBrand
            layout="panel"
            productName="openmediavault"
            render={<div />}
          />
        }
        user={<button type="button">Account</button>}
      />,
    );
    const bar = screen.getByRole("banner");
    expect(bar).toHaveAttribute("data-align", "center");
    expect(bar).toHaveTextContent("openmediavault");
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("puts the way to the classic interface beside the account menu, as a link to a new tab", () => {
    render(
      <TopBar
        brand={<TopBarBrand productName="openmediavault" href="/ui/" />}
        classic={
          <TopBarClassicLink
            href="/#/storage/disks"
            word="Classic"
            label="Classic interface: open this page (opens in a new tab)"
            hint="Open this page in the classic interface"
          />
        }
        user={<button type="button">Account</button>}
      />,
    );
    const link = screen.getByRole("link", {
      name: "Classic interface: open this page (opens in a new tab)",
    });
    expect(link).toHaveAttribute("href", "/#/storage/disks");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
    expect(link).toHaveTextContent("Classic");
    // Right before the account menu, in the bar's row of controls.
    const account = screen.getByRole("button", { name: "Account" });
    expect(
      link.compareDocumentPosition(account) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(link.parentElement?.nextElementSibling).toBe(account);
  });
});
