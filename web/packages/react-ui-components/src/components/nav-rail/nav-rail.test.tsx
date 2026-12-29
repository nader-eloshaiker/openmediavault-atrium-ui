// SPDX-License-Identifier: GPL-3.0-or-later
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { describe, expect, it, vi } from "vitest";
import { MotionProvider } from "../motion/motion-scope";
import { REDUCED_MOTION_TOKENS } from "../motion/reduced-motion";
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

  it("draws the rail dark in both themes, as a floating pill with round ends", () => {
    render(<Harness />);
    const rail = document.querySelector('[data-slot="nav-rail"]');
    expect(rail).toHaveClass("dark", "rounded-full");
  });

  it("reads the pill's ground in the page's theme, so it lifts off a dark page", () => {
    // owner, 2026-12-29: on a dark page the pill nearly disappeared. The nav, outside the rail's
    // dark class, captures the page theme's rail ground, hover step and elevation.
    render(<Harness />);
    const nav = screen.getByRole("navigation", { name: "Navigation" });
    expect(nav).toHaveClass(
      "[--rail-ground:var(--theme-rail-ground)]",
      "[--rail-hover:var(--theme-rail-hover)]",
      "[--rail-shadow:var(--theme-shadow-rail)]",
    );
    // Slice 33: the ground is the brand's navy gradient, painted as the pill's background image;
    // the surface colour under it shows only outside a RailNav.
    const rail = document.querySelector('[data-slot="nav-rail"]');
    expect(rail).toHaveClass("bg-(image:--rail-ground)");
    expect(rail?.className).toContain("shadow-[var(--rail-shadow");
  });

  it("draws each area as its drawing alone, its name the control's accessible name", () => {
    render(<Harness />);
    const storage = screen.getByRole("button", { name: "Storage" });
    // The name is read out, not drawn: its only text is visually hidden.
    const name = storage.querySelector(".sr-only");
    expect(name).toHaveTextContent("Storage");
    expect(storage.textContent).toBe("Storage");
    expect(storage.querySelector('[data-nav-icon="storage"]')).not.toBeNull();
    // 6.3 holds as before.
    expect(storage).toHaveAttribute("aria-current", "true");
    expect(storage).toHaveAttribute("aria-expanded", "true");
    expect(storage).toHaveAttribute("aria-controls", "index");
    expect(screen.getByRole("link", { name: "Dashboard" })).not.toHaveAttribute(
      "aria-current",
    );
  });

  it("shows the name beside the pill on hover, hidden from assistive technology", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const network = screen.getByRole("button", { name: "Network" });
    await user.hover(network);
    const label = await screen.findByText("Network", {
      selector: '[data-slot="nav-rail-tooltip"]',
    });
    expect(label).toHaveAttribute("aria-hidden", "true");
    // The label adds nothing to the name or the description.
    expect(network).not.toHaveAttribute("aria-describedby");
    expect(screen.getByRole("button", { name: "Network" })).toBe(network);
  });

  it("marks the current area with a disc and a notch that glide on the spring", () => {
    render(<Harness />);
    const disc = document.querySelector('[data-slot="nav-rail-disc"]');
    expect(disc).not.toBeNull();
    expect(disc?.closest('[aria-hidden="true"]')).not.toBeNull();
    // Shaded, not tinted (owner, 2026-12-29): the light disc, the same in every area.
    expect(disc).toHaveClass("rounded-full", "bg-rail-current");
    expect(disc?.className).not.toMatch(/bg-area/);
    // The notch is the disc's ::after, in the rail's ground, on the pill's edge: the same
    // gradient, sized to the pill and moved up by where the notch stands (slice 33).
    expect(disc).toHaveClass(
      "after:bg-(image:--rail-ground)",
      "after:[background-size:100%_var(--rail-length,100%)]",
    );
    expect(disc?.className).toContain("var(--rail-disc-mid)");
    expect(disc?.className).toContain(
      "--rail-disc-mid_var(--duration-spring)_var(--ease-spring)",
    );
    expect(disc?.className).toContain("after:rounded-e-full");
    expect(disc?.className).toContain(
      "top_var(--duration-spring)_var(--ease-spring)",
    );
  });

  it("draws the current area's drawing in the near-black on the disc, on the same circle as the hover veil", () => {
    // owner, 2026-12-29: the selected item must match the hover's round shape, and be shaded, not
    // tinted. The item is the circle; hover fills it with the veil, the current area with the disc.
    render(<Harness />);
    const storage = screen.getByRole("button", { name: "Storage" });
    const network = screen.getByRole("button", { name: "Network" });
    for (const item of [storage, network]) {
      expect(item).toHaveClass("size-10", "rounded-full");
      expect(item.className).toContain("hover:bg-[var(--rail-hover");
    }
    const drawing = (item: HTMLElement) =>
      item.querySelector('[data-slot="area-tile-nav"]');
    expect(drawing(storage)).toHaveClass("text-rail-current-foreground");
    expect(drawing(storage)).not.toHaveClass("text-area");
    expect(drawing(network)).toHaveClass("text-area");
    expect(drawing(network)).toHaveAttribute("data-area", "neutral");
    // The ends of the pill are no exception: no item and not the disc takes a group selector's
    // squircle corner (the dashboard's disc read as a rounded square, owner 2026-12-29).
    const rail = document.querySelector('[data-slot="nav-rail"]');
    expect(rail?.querySelector("[data-segment-corners]")).toBeNull();
  });

  it("wears the selection's fill under the current page in the index, the same in every area", () => {
    render(<Harness />);
    const index = screen.getByRole("group", { name: "Storage" });
    const thumb = index.querySelector("[data-shown]");
    expect(thumb).toHaveClass("bg-selected-fill");
    expect(thumb?.className).not.toMatch(/bg-area/);
    expect(screen.getByRole("link", { name: "Disks" }).className).toContain(
      "aria-[current=page]:text-area-title",
    );
  });

  it("keeps the notch's ground in step with the pill: where the disc stands and how tall the pill is", async () => {
    render(<Harness />);
    const disc = document.querySelector<HTMLElement>(
      '[data-slot="nav-rail-disc"]',
    );
    expect(disc).not.toBeNull();
    // Written through the CSSOM, never as markup (UI-1); a new place of the disc follows at once.
    disc!.style.top = "96px";
    disc!.style.height = "40px";
    await waitFor(() =>
      expect(disc!.style.getPropertyValue("--rail-disc-mid")).toBe("116px"),
    );
    expect(disc!.style.getPropertyValue("--rail-length")).toMatch(/^\d+px$/);
  });

  it("lands the disc at once under reduced motion: its duration is one the reduced scope zeroes", () => {
    render(
      <MotionProvider reduced>
        <Harness />
      </MotionProvider>,
    );
    const disc = document.querySelector('[data-slot="nav-rail-disc"]');
    const durations = [
      ...(disc?.className ?? "").matchAll(/var\((--duration-[a-z]+)\)/g),
    ].map((m) => m[1]!);
    expect(durations).toContain("--duration-spring");
    for (const name of durations) {
      expect(REDUCED_MOTION_TOKENS[name]).toBe("0ms");
    }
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
