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
