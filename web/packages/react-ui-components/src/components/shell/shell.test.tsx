// SPDX-License-Identifier: GPL-3.0-or-later
import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Shell } from "./shell";

let asideTop = 0;
beforeEach(() => {
  vi.useFakeTimers({
    toFake: ["requestAnimationFrame", "cancelAnimationFrame"],
  });
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
    function (this: HTMLElement) {
      const top = this.dataset.slot === "shell-sidebar" ? asideTop : 0;
      return {
        top,
        bottom: top,
        left: 0,
        right: 0,
        width: 0,
        height: 0,
        x: 0,
        y: top,
        toJSON: () => ({}),
      };
    },
  );
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

function renderShell() {
  render(
    <Shell
      mainId="main"
      topBar={<header>openmediavault</header>}
      notices={<p>This connection is not encrypted.</p>}
      sidebar={<nav aria-label="Main navigation">Areas</nav>}
    >
      <h1>Shared folders</h1>
    </Shell>,
  );
  return document.querySelector<HTMLElement>('[data-slot="shell-sidebar"]');
}

describe("the shell's sidebar", () => {
  it("takes off the height of the bands still above it, so the rail's foot is on screen", () => {
    // owner, 2026-12-29: with the unencrypted-connection notice up, the rail's foot (Add-ons) was
    // below the window until the page scrolled.
    asideTop = 40;
    const aside = renderShell();
    expect(aside?.style.getPropertyValue("--shell-nav-below")).toBe("40px");
    expect(aside?.className).toContain(
      "h-[calc(100dvh-3.75rem-var(--shell-nav-below,0px))]",
    );
  });

  it("takes the full height again once the bands have scrolled away", () => {
    asideTop = 40;
    const aside = renderShell();
    asideTop = 0;
    act(() => {
      window.dispatchEvent(new Event("scroll"));
      vi.advanceTimersToNextFrame();
    });
    expect(aside?.style.getPropertyValue("--shell-nav-below")).toBe("0px");
  });
});

describe("the shell's colour", () => {
  it("tints the top of the content in the one brand tint, behind the index and the page alike", () => {
    // owner, 2026-12-29 (slice 33): "the app does feel a little too gray". One wash on the row of the
    // sidebar and the page, so no edge stands between the index and the page; the same tint in every
    // area (owner, 2026-12-29: one palette, no hue per area).
    render(
      <Shell
        mainId="main"
        area="storage"
        topBar={<header>openmediavault</header>}
        sidebar={<nav aria-label="Main navigation">Areas</nav>}
      >
        <h1>File systems</h1>
      </Shell>,
    );
    const body = document.querySelector('[data-slot="shell-body"]');
    expect(body).toHaveAttribute("data-area", "storage");
    expect(body).toHaveClass("page-tint");
    expect(body?.contains(document.querySelector("main"))).toBe(true);
    expect(
      body?.contains(document.querySelector('[data-slot="shell-sidebar"]')),
    ).toBe(true);
    // The bars above stay on the solid page ground.
    expect(body?.contains(document.querySelector("header"))).toBe(false);
  });

  it("names the brand area when none is given (the dashboard)", () => {
    renderShell();
    expect(document.querySelector('[data-slot="shell-body"]')).toHaveAttribute(
      "data-area",
      "brand",
    );
  });
});
