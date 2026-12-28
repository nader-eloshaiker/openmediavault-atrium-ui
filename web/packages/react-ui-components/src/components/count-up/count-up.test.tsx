// SPDX-License-Identifier: GPL-3.0-or-later
import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MotionProvider } from "../motion/motion-scope";
import { CountUp } from "./count-up";

beforeEach(() => {
  vi.useFakeTimers({
    toFake: ["requestAnimationFrame", "cancelAnimationFrame", "performance"],
  });
});
afterEach(() => {
  vi.useRealTimers();
});

const tib = (n: number) => `${n.toFixed(1)} TiB`;
const shown = () =>
  document.querySelector('[data-slot="count-up-shown"]')?.textContent;
const spoken = () => document.querySelector(".sr-only")?.textContent;

describe("CountUp", () => {
  it("counts up to its value once, formatting each frame", () => {
    render(<CountUp value={135} />);
    expect(shown()).toBe("0");
    act(() => {
      vi.advanceTimersByTime(200);
    });
    const midway = Number(shown());
    expect(midway).toBeGreaterThan(0);
    expect(midway).toBeLessThan(135);
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(shown()).toBe("135");
  });

  it("keeps the caller's units on every frame", () => {
    render(<CountUp value={7.2} format={tib} />);
    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(shown()).toMatch(/^\d+\.\d TiB$/);
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(shown()).toBe("7.2 TiB");
  });

  it("gives assistive technology the final value only, and no live region", () => {
    const { container } = render(
      <CountUp value={135} format={(n) => `${Math.round(n)} on duty`} />,
    );
    expect(spoken()).toBe("135 on duty");
    expect(
      document.querySelector('[data-slot="count-up-shown"]'),
    ).toHaveAttribute("aria-hidden", "true");
    expect(container.querySelector("[aria-live]")).toBeNull();
  });

  it("shows a later value at once: a live figure never keeps rolling", () => {
    const { rerender } = render(<CountUp value={20} />);
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(shown()).toBe("20");
    rerender(<CountUp value={24} />);
    expect(shown()).toBe("24");
    expect(spoken()).toBe("24");
  });

  it("jumps to a value that arrives while it is still counting", () => {
    const { rerender } = render(<CountUp value={100} />);
    act(() => {
      vi.advanceTimersByTime(100);
    });
    rerender(<CountUp value={80} />);
    expect(shown()).toBe("80");
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(shown()).toBe("80");
  });

  it("shows the value at once under reduced motion", () => {
    render(
      <MotionProvider reduced>
        <CountUp value={149} />
      </MotionProvider>,
    );
    expect(shown()).toBe("149");
  });
});
