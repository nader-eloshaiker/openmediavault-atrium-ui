// SPDX-License-Identifier: GPL-3.0-or-later
// The idle wait behind the sign-in's rain: true after the wait with no input, false again on any
// input with the wait started over, never while off, and no timer or listener left once it is gone.
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { IDLE_INPUTS, useIdle } from "./useIdle.ts";

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe("useIdle", () => {
  it("turns true once the wait has passed with no input", () => {
    const { result } = renderHook(() => useIdle(30_000, true));
    expect(result.current).toBe(false);
    act(() => {
      vi.advanceTimersByTime(29_999);
    });
    expect(result.current).toBe(false);
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(result.current).toBe(true);
  });

  it.each(IDLE_INPUTS)("turns false on %s and starts the wait over", (name) => {
    const { result } = renderHook(() => useIdle(30_000, true));
    act(() => {
      vi.advanceTimersByTime(30_000);
    });
    expect(result.current).toBe(true);
    act(() => {
      window.dispatchEvent(new Event(name));
    });
    expect(result.current).toBe(false);
    act(() => {
      vi.advanceTimersByTime(29_000);
    });
    expect(result.current).toBe(false);
    act(() => {
      vi.advanceTimersByTime(1_000);
    });
    expect(result.current).toBe(true);
  });

  it("an input before the wait ends starts it over", () => {
    const { result } = renderHook(() => useIdle(30_000, true));
    act(() => {
      vi.advanceTimersByTime(20_000);
      window.dispatchEvent(new Event("keydown"));
      vi.advanceTimersByTime(20_000);
    });
    expect(result.current).toBe(false);
  });

  it("is never true while off, and runs no timer", () => {
    const { result } = renderHook(() => useIdle(30_000, false));
    expect(vi.getTimerCount()).toBe(0);
    act(() => {
      vi.advanceTimersByTime(60_000);
    });
    expect(result.current).toBe(false);
  });

  it("turning off stops it at once", () => {
    const { result, rerender } = renderHook(
      ({ on }: { on: boolean }) => useIdle(30_000, on),
      { initialProps: { on: true } },
    );
    act(() => {
      vi.advanceTimersByTime(30_000);
    });
    expect(result.current).toBe(true);
    rerender({ on: false });
    expect(result.current).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("leaves no timer and no listener behind once unmounted", () => {
    const remove = vi.spyOn(window, "removeEventListener");
    const { unmount } = renderHook(() => useIdle(30_000, true));
    expect(vi.getTimerCount()).toBe(1);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
    for (const name of IDLE_INPUTS) {
      expect(remove).toHaveBeenCalledWith(name, expect.any(Function), {
        capture: true,
      });
    }
    remove.mockRestore();
  });
});
