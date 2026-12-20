// SPDX-License-Identifier: GPL-3.0-or-later
// The fitted height: nothing moves on the first render; a change of the content's height glides from
// the old height to the new and clips only while it does; a new width is followed at once; reduced
// motion takes the height at once; a child that appears fades in, and a new `contentKey` renders the
// content anew so it fades in as a whole.
import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MotionScope } from "../motion/motion-scope";
import { FitHeight } from "./fit-height";
import { fitHeightMotion } from "./fit-height-motion";

describe("fitHeightMotion", () => {
  const box = (width: number, height: number) => ({ width, height });
  it.each([
    ["the first size", null, box(300, 100), false, "none"],
    ["a taller content", box(300, 100), box(300, 160), false, "glide"],
    ["a shorter content", box(300, 160), box(300, 100), false, "glide"],
    ["the same height", box(300, 100), box(300, 100.2), false, "none"],
    ["a new width", box(300, 100), box(240, 140), false, "none"],
    ["reduced motion", box(300, 100), box(300, 160), true, "none"],
  ] as const)("%s: %s", (_case, before, after, reduced, expected) => {
    expect(fitHeightMotion(before, after, reduced)).toBe(expected);
  });
});

/** jsdom has no ResizeObserver: this one reports the sizes a test gives it. */
class FakeResizeObserver {
  static last: FakeResizeObserver | null = null;
  static all: FakeResizeObserver[] = [];
  private readonly callback: ResizeObserverCallback;
  constructor(callback: ResizeObserverCallback) {
    this.callback = callback;
    FakeResizeObserver.last = this;
    FakeResizeObserver.all.push(this);
  }
  // The test reports sizes itself: nothing to watch, nothing to stop.
  observe() {
    return undefined;
  }
  disconnect() {
    return undefined;
  }
  report(width: number, height: number) {
    act(() => {
      this.callback(
        [
          {
            borderBoxSize: [{ inlineSize: width, blockSize: height }],
          } as unknown as ResizeObserverEntry,
        ],
        this as unknown as ResizeObserver,
      );
    });
  }
}

interface Call {
  target: Element;
  frames: Keyframe[];
  finish: () => void;
}

let calls: Call[] = [];

beforeEach(() => {
  calls = [];
  FakeResizeObserver.all = [];
  vi.stubGlobal("ResizeObserver", FakeResizeObserver);
  // jsdom has no Web Animations API: record each animation and let the test end it.
  Element.prototype.animate = function animate(
    this: Element,
    frames: Keyframe[] | PropertyIndexedKeyframes | null,
  ) {
    let resolve: () => void = () => undefined;
    const finished = new Promise<void>((r) => {
      resolve = r;
    });
    calls.push({
      target: this,
      frames: frames as Keyframe[],
      finish: resolve,
    });
    return { finished, cancel: resolve } as unknown as Animation;
  };
});

afterEach(() => {
  vi.unstubAllGlobals();
  delete (Element.prototype as Partial<Element>).animate;
});

function Region({ more, keyed }: { more: boolean; keyed?: boolean }) {
  return (
    <FitHeight contentKey={keyed ? String(more) : undefined}>
      <p>Weekday</p>
      {more ? <p>On Monday and Friday</p> : null}
    </FitHeight>
  );
}

/** A mutation observer reports in a microtask, after the commit and before the next frame. */
async function mutationsReported() {
  await act(async () => {
    await Promise.resolve();
  });
}

const heightGlides = () =>
  calls.filter((call) => call.frames.some((frame) => "height" in frame));
const fades = () =>
  calls.filter((call) => call.frames.some((frame) => "opacity" in frame));

describe("FitHeight", () => {
  it("shows its content with no motion on the first render", async () => {
    const { container } = render(<Region more />);
    FakeResizeObserver.last?.report(300, 80);
    await mutationsReported();
    expect(screen.getByText("On Monday and Friday")).toBeInTheDocument();
    expect(calls).toHaveLength(0);
    expect(container.querySelector("[data-fitting]")).toBeNull();
  });

  it("glides to the new height, clipping only while it glides", async () => {
    const { container, rerender } = render(<Region more={false} />);
    const outer = container.querySelector('[data-slot="fit-height"]');
    FakeResizeObserver.last?.report(300, 40);
    rerender(<Region more />);
    FakeResizeObserver.last?.report(300, 80);
    expect(heightGlides()).toHaveLength(1);
    expect(heightGlides()[0]?.target).toBe(outer);
    expect(heightGlides()[0]?.frames.at(-1)).toEqual({ height: "80px" });
    expect(outer).toHaveAttribute("data-fitting");
    await act(async () => {
      heightGlides()[0]?.finish();
      await Promise.resolve();
    });
    expect(outer).not.toHaveAttribute("data-fitting");
  });

  it("fades in a child that appears, and only that one", async () => {
    const { rerender } = render(<Region more={false} />);
    rerender(<Region more />);
    await mutationsReported();
    expect(fades()).toHaveLength(1);
    expect(fades()[0]?.target).toHaveTextContent("On Monday and Friday");
    expect(fades()[0]?.frames[0]).toEqual({ opacity: 0 });
  });

  it("renders the content anew and fades it all in when the key changes", async () => {
    const { rerender } = render(<Region more={false} keyed />);
    const first = screen.getByText("Weekday");
    rerender(<Region more keyed />);
    await mutationsReported();
    expect(screen.getByText("Weekday")).not.toBe(first);
    expect(fades()).toHaveLength(2);
  });

  it("follows a new width at once", () => {
    render(<Region more />);
    FakeResizeObserver.last?.report(300, 80);
    FakeResizeObserver.last?.report(200, 120);
    expect(heightGlides()).toHaveLength(0);
  });

  it("takes the new height at once under reduced motion", () => {
    const { container, rerender } = render(
      <MotionScope reduced>
        <Region more={false} />
      </MotionScope>,
    );
    FakeResizeObserver.last?.report(300, 40);
    rerender(
      <MotionScope reduced>
        <Region more />
      </MotionScope>,
    );
    FakeResizeObserver.last?.report(300, 80);
    expect(heightGlides()).toHaveLength(0);
    expect(container.querySelector("[data-fitting]")).toBeNull();
  });

  it("follows a region inside that glides at once, so it never trails behind it", () => {
    function Nested({ more }: { more: boolean }) {
      return (
        <FitHeight>
          <p>Schedule</p>
          <Region more={more} />
        </FitHeight>
      );
    }
    const { rerender } = render(<Nested more={false} />);
    // Effects run inner first: the first observer is the inner region's.
    const [inner, outer] = FakeResizeObserver.all;
    inner?.report(300, 40);
    outer?.report(300, 80);
    rerender(<Nested more />);
    inner?.report(300, 80);
    outer?.report(300, 84);
    expect(heightGlides()).toHaveLength(1);
    expect(heightGlides()[0]?.target).toHaveTextContent("Weekday");
    expect(heightGlides()[0]?.target).not.toHaveTextContent("Schedule");
  });
});
