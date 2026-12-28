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

  it("wraps at every width, so no page is hidden past the edge", () => {
    render(<Bar current="page" />);
    const nav = screen.getByRole("navigation", { name: "Pages of QNAP" });
    const list = nav.querySelector("ul");
    expect(list).toHaveClass("flex-wrap");
    expect(nav.querySelector('[data-slot="section-nav-scroller"]')).toBeNull();
    expect(nav.querySelector(".overflow-x-auto")).toBeNull();
    // The home keeps its rule after it, and is no longer pinned over a scrolling row.
    const home = screen.getByRole("link", { name: "QNAP" }).closest("li");
    expect(home).toHaveClass("after:bg-border");
    expect(home).not.toHaveClass("sticky");
  });

  it("tightens its items on a narrow page, and lets a name too long for the row break", () => {
    render(<Bar current="page" />);
    const link = screen.getByRole("link", { name: "Overview" });
    expect(link).toHaveClass(
      "@max-[40rem]/page:px-2",
      "@max-[40rem]/page:text-sm",
      "[overflow-wrap:anywhere]",
    );
    expect(link).not.toHaveClass("whitespace-nowrap");
  });
});
