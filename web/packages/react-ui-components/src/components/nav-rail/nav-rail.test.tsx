// SPDX-License-Identifier: GPL-3.0-or-later
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { describe, expect, it, vi } from "vitest";
import { NavIcon, type NavIconName } from "./nav-icons";
import {
  NavIndex,
  NavIndexItem,
  NavRail,
  NavRailItem,
  RailNav,
} from "./nav-rail";

function Harness({ start = "storage" }: { start?: string }) {
  const [shown, setShown] = React.useState<string | undefined>(start);
  return (
    <RailNav aria-label="Navigation">
      <NavRail current="storage" currentArea="storage">
        <NavRailItem
          value="dashboard"
          icon="dashboard"
          area="brand"
          render={<a href="#/" />}
        >
          Dashboard
        </NavRailItem>
        {(["storage", "network"] as const).map((group) => (
          <NavRailItem
            key={group}
            value={group}
            icon={group}
            area={group}
            current={group === "storage"}
            expanded={shown === group}
            controls="index"
            onClick={() => setShown(shown === group ? undefined : group)}
          >
            {group === "storage" ? "Storage" : "Network"}
          </NavRailItem>
        ))}
      </NavRail>
      {shown ? (
        <NavIndex
          id="index"
          heading={shown === "storage" ? "Storage" : "Network"}
          area={shown === "storage" ? "storage" : "network"}
          icon={shown === "storage" ? "storage" : "network"}
          current={shown === "storage" ? "disks" : null}
        >
          {shown === "storage" ? (
            <>
              <NavIndexItem value="disks" current href="#disks">
                Disks
              </NavIndexItem>
              <NavIndexItem
                value="raid"
                href="#raid"
                classicOnly={{ label: "Classic" }}
              >
                RAID
              </NavIndexItem>
            </>
          ) : (
            <NavIndexItem value="interfaces" href="#interfaces">
              Interfaces
            </NavIndexItem>
          )}
        </NavIndex>
      ) : null}
    </RailNav>
  );
}

describe("RailNav", () => {
  it("is one navigation landmark with the rail's areas and the index's pages", () => {
    render(<Harness />);
    const nav = screen.getByRole("navigation", { name: "Navigation" });
    expect(nav).toContainElement(
      screen.getByRole("link", { name: "Dashboard" }),
    );
    expect(nav).toContainElement(screen.getByRole("link", { name: "Disks" }));
    expect(screen.getByRole("group", { name: "Storage" })).toBeInTheDocument();
  });

  it("marks where the reader is: the current area and the current page", () => {
    render(<Harness />);
    const storage = screen.getByRole("button", { name: "Storage" });
    expect(storage).toHaveAttribute("aria-current", "true");
    expect(storage).toHaveAttribute("aria-expanded", "true");
    expect(storage).toHaveAttribute("aria-controls", "index");
    expect(screen.getByRole("link", { name: "Disks" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("link", { name: /RAID/ })).not.toHaveAttribute(
      "aria-current",
    );
  });

  it("lists another area's pages from its tile, and the tile says so", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const network = screen.getByRole("button", { name: "Network" });
    expect(network).toHaveAttribute("aria-expanded", "false");
    expect(network).not.toHaveAttribute("aria-controls");
    await user.click(network);
    expect(network).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("link", { name: "Interfaces" })).toBeVisible();
    expect(screen.queryByRole("link", { name: "Disks" })).toBeNull();
    // A second press puts the index away.
    await user.click(network);
    expect(network).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("group")).toBeNull();
  });

  it("says a classic-only page leaves before it is followed", () => {
    render(<Harness />);
    expect(screen.getByRole("link", { name: /RAID/ })).toHaveTextContent(
      "Classic",
    );
  });

  it("heads the index with the area's drawing over its name", () => {
    render(<Harness />);
    const index = screen.getByRole("group", { name: "Storage" });
    const masthead = index.querySelector('[data-slot="nav-masthead"]');
    expect(masthead).toHaveAttribute("data-area", "storage");
    expect(masthead?.querySelector('[data-nav-icon="storage"]')).not.toBeNull();
  });

  it("plays its arrival once, then never again, so the pages are always shown", () => {
    // owner, 2026-12-23: the index sometimes stayed a dashed sketch with no pages. The arrival's
    // animations are keyed on data-arriving (nav.css), which the index wears only while it arrives,
    // so a browser that starts them again later has nothing to start.
    vi.useFakeTimers();
    try {
      render(<Harness />);
      const index = screen.getByRole("group", { name: "Storage" });
      expect(index).toHaveAttribute("data-arriving");
      act(() => {
        vi.advanceTimersByTime(1000);
      });
      expect(index).not.toHaveAttribute("data-arriving");
      expect(screen.getByRole("link", { name: "Disks" })).toBeVisible();
    } finally {
      vi.useRealTimers();
    }
  });

  it("nests a page's own pages under it, in a labelled list, the current one marked", () => {
    render(
      <NavIndex
        id="system"
        heading="System"
        area="system"
        icon="system"
        current="qnap:fan"
      >
        <NavIndexItem value="general" href="#general">
          General
        </NavIndexItem>
        <NavIndexItem
          value="qnap:home"
          href="#qnap"
          holdsCurrent
          subpagesLabel="Pages of QNAP"
          subpages={
            <>
              <NavIndexItem value="qnap:overview" href="#overview">
                Overview
              </NavIndexItem>
              <NavIndexItem value="qnap:fan" href="#fan" current>
                Fan control
              </NavIndexItem>
            </>
          }
        >
          QNAP
        </NavIndexItem>
      </NavIndex>,
    );
    const nested = screen.getByRole("list", { name: "Pages of QNAP" });
    // Inside the plugin's own item, after its link, so the reading order is the plugin, then its pages.
    const qnap = screen.getByRole("link", { name: "QNAP" });
    expect(qnap.closest("li")).toContainElement(nested);
    expect([...nested.querySelectorAll("a")].map((a) => a.textContent)).toEqual(
      ["Overview", "Fan control"],
    );
    expect(screen.getByRole("link", { name: "Fan control" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    // The plugin's link holds the current page: a cue, not a second current page.
    expect(qnap).not.toHaveAttribute("aria-current");
    expect(qnap).toHaveAttribute("data-holds-current");
    // The nested pages are a step smaller, and not animated apart from the page that holds them.
    expect(
      screen.getByRole("link", { name: "Overview" }).closest("li"),
    ).toHaveAttribute("data-slot", "nav-index-subitem");
  });

  it("nests a built-in page's objects, then its job pages after a hairline", () => {
    render(
      <NavIndex
        id="storage"
        heading="Storage"
        area="storage"
        icon="storage"
        current="zfs:tank"
      >
        <NavIndexItem value="disks" href="#disks">
          Disks
        </NavIndexItem>
        <NavIndexItem
          value="zfs"
          href="#zfs"
          holdsCurrent
          subpagesLabel="Under ZFS"
          subpages={
            <>
              <NavIndexItem value="zfs:tank" href="#tank" current>
                tank
              </NavIndexItem>
              <NavIndexItem value="zfs:backup" href="#backup">
                backup-pool-offsite-2026
              </NavIndexItem>
              <NavIndexItem
                value="zfs:snapshots"
                href="#snapshots"
                separatorBefore
              >
                Snapshot jobs
              </NavIndexItem>
              <NavIndexItem value="zfs:scrub" href="#scrub">
                Scrub jobs
              </NavIndexItem>
            </>
          }
        >
          ZFS
        </NavIndexItem>
      </NavIndex>,
    );
    const nested = screen.getByRole("list", { name: "Under ZFS" });
    // One list, both groups in reading order.
    expect([...nested.querySelectorAll("a")].map((a) => a.textContent)).toEqual(
      ["tank", "backup-pool-offsite-2026", "Snapshot jobs", "Scrub jobs"],
    );
    expect(screen.getByRole("link", { name: "tank" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    const separators = nested.querySelectorAll(
      '[data-slot="nav-index-separator"]',
    );
    expect(separators).toHaveLength(1);
    expect(separators[0]).toHaveAttribute("aria-hidden", "true");
    expect(separators[0]).toHaveClass("bg-border", "h-px");
    // Above the job pages' first link, inside its own list item.
    const snapshots = screen.getByRole("link", { name: "Snapshot jobs" });
    expect(snapshots.previousElementSibling).toBe(separators[0]);
    expect(snapshots.closest("li")).toHaveAttribute(
      "data-slot",
      "nav-index-subitem",
    );
    // A user's pool name may be long: it breaks anywhere rather than widening the column.
    expect(
      screen.getByText("backup-pool-offsite-2026").getAttribute("class"),
    ).toContain("[overflow-wrap:anywhere]");
  });

  it("draws the rail dark in both themes", () => {
    render(<Harness />);
    const rail = document.querySelector('[data-slot="nav-rail"]');
    expect(rail).toHaveClass("dark");
  });
});

const NAV_ICON_NAMES: readonly NavIconName[] = [
  "dashboard",
  "storage",
  "network",
  "services",
  "users",
  "system",
  "diagnostics",
  "account",
  "addOns",
];

describe("NavIcon", () => {
  it.each(NAV_ICON_NAMES)("draws %s with square ends and one plane", (name) => {
    const { container } = render(<NavIcon name={name} />);
    const svg = container.querySelector("svg")!;
    expect(svg).toHaveAttribute("aria-hidden", "true");
    expect(svg).toHaveAttribute("stroke-linecap", "square");
    expect(svg).toHaveAttribute("stroke-linejoin", "miter");
    expect(svg.querySelectorAll('[data-part="plane"]')).toHaveLength(1);
    // One LED, lit in Volt only where the reader is (nav.css).
    expect(svg.querySelectorAll('[data-part="led"]')).toHaveLength(1);
  });

  it("draws the masthead large, with a finer line than the rail's", () => {
    const { container } = render(<NavIcon name="storage" size="masthead" />);
    const svg = container.querySelector("svg")!;
    expect(svg).toHaveClass("size-14");
    expect(Number(svg.getAttribute("stroke-width"))).toBeLessThan(1.5);
  });
});
