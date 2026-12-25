// SPDX-License-Identifier: GPL-3.0-or-later
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { SectionNav, SectionNavItem } from "./section-nav";

function Bar({ current }: { current: "page" | "section" }) {
  return (
    <SectionNav aria-label="Pages of QNAP">
      <SectionNavItem home href="/qnap" icon={<svg data-testid="home-icon" />}>
        QNAP
      </SectionNavItem>
      <SectionNavItem href="/qnap/overview">Overview</SectionNavItem>
      <SectionNavItem href="/qnap/fan" current={current}>
        Fan control
      </SectionNavItem>
    </SectionNav>
  );
}

describe("SectionNav", () => {
  it("is a named navigation of links, the home first, the current page marked", () => {
    render(<Bar current="page" />);
    const nav = screen.getByRole("navigation", { name: "Pages of QNAP" });
    const links = [...nav.querySelectorAll("a")];
    expect(links.map((a) => a.getAttribute("href"))).toEqual([
      "/qnap",
      "/qnap/overview",
      "/qnap/fan",
    ]);
    expect(screen.getByRole("link", { name: "Fan control" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("link", { name: "QNAP" })).not.toHaveAttribute(
      "aria-current",
    );
    // Navigation, not tabs: each page is an address of its own.
    expect(screen.queryByRole("tab")).not.toBeInTheDocument();
    expect(screen.queryByRole("tablist")).not.toBeInTheDocument();
    // The home is set apart, and its icon is a picture only.
    expect(
      screen.getByRole("link", { name: "QNAP" }).closest("li"),
    ).toHaveAttribute("data-home");
    expect(
      screen.getByTestId("home-icon").closest("[aria-hidden]"),
    ).not.toBeNull();
  });

  it("marks the page that holds the one shown as its section, not as the page", () => {
    render(<Bar current="section" />);
    expect(screen.getByRole("link", { name: "Fan control" })).toHaveAttribute(
      "aria-current",
      "true",
    );
  });

  it("names each link by its words once", () => {
    render(<Bar current="page" />);
    // The hidden semibold copy that holds the width is not read.
    expect(
      screen.getByRole("link", { name: "Fan control" }),
    ).toHaveAccessibleName("Fan control");
  });

  it("is reached link by link with Tab", async () => {
    const user = userEvent.setup();
    render(<Bar current="page" />);
    await user.tab();
    expect(screen.getByRole("link", { name: "QNAP" })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole("link", { name: "Overview" })).toHaveFocus();
  });

  it("never wraps: the row scrolls sideways inside room for the focus ring", () => {
    render(<Bar current="page" />);
    const scroller = document.querySelector(
      '[data-slot="section-nav-scroller"]',
    );
    expect(scroller).toHaveClass("overflow-x-auto", "p-1", "-m-1");
    expect(scroller?.firstElementChild).toHaveClass("w-max");
  });
});
