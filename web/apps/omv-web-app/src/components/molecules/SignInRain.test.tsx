// SPDX-License-Identifier: GPL-3.0-or-later
// The rain behind the sign-in: decorative, it falls after 30 seconds with no input and clears on any
// input, never under reduced motion (the system's or the "Animations" preference), and nothing runs
// once the page is left.
import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useMotionStore } from "../../stores/useMotionStore.ts";
import { RAIN_IDLE_MS, SignInRain } from "./SignInRain.tsx";

const canvas = (container: HTMLElement) =>
  container.querySelector("canvas[data-slot=sign-in-rain]");

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  useMotionStore.setState({ motion: "full" });
});

describe("SignInRain", () => {
  it("is decorative and still until the page has waited 30 seconds", () => {
    const { container } = render(<SignInRain />);
    expect(canvas(container)).toHaveAttribute("aria-hidden", "true");
    expect(canvas(container)).not.toHaveAttribute("data-raining");
    act(() => {
      vi.advanceTimersByTime(RAIN_IDLE_MS);
    });
    expect(canvas(container)).toHaveAttribute("data-raining");
  });

  it("clears on input and waits again", () => {
    const { container } = render(<SignInRain />);
    act(() => {
      vi.advanceTimersByTime(RAIN_IDLE_MS);
    });
    act(() => {
      window.dispatchEvent(new Event("pointermove"));
    });
    expect(canvas(container)).not.toHaveAttribute("data-raining");
    act(() => {
      vi.advanceTimersByTime(RAIN_IDLE_MS);
    });
    expect(canvas(container)).toHaveAttribute("data-raining");
  });

  it("never falls under the Animations preference Reduced", () => {
    useMotionStore.setState({ motion: "reduced" });
    const { container } = render(<SignInRain />);
    act(() => {
      vi.advanceTimersByTime(RAIN_IDLE_MS * 3);
    });
    expect(canvas(container)).not.toHaveAttribute("data-raining");
    expect(vi.getTimerCount()).toBe(0);
  });

  it("never falls when the system asks for reduced motion", () => {
    vi.stubGlobal(
      "matchMedia",
      (query: string) =>
        ({
          matches: query.includes("prefers-reduced-motion"),
          media: query,
          addEventListener: () => undefined,
          removeEventListener: () => undefined,
        }) as unknown as MediaQueryList,
    );
    const { container } = render(<SignInRain />);
    act(() => {
      vi.advanceTimersByTime(RAIN_IDLE_MS * 3);
    });
    expect(canvas(container)).not.toHaveAttribute("data-raining");
  });

  it("leaves no timer running once the page is left", () => {
    const { unmount } = render(<SignInRain />);
    act(() => {
      vi.advanceTimersByTime(RAIN_IDLE_MS);
    });
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
