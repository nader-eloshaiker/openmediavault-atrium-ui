// SPDX-License-Identifier: GPL-3.0-or-later
import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MotionProvider } from "../motion/motion-scope";
import { Page, PageHeader } from "../page-layout/page-layout";
import { Entrance } from "./entrance";
import { ENTRANCE_MS } from "./use-entrance";

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

function SharesPage({ count, opening }: { count: number; opening?: string }) {
  return (
    <Page
      opening={opening}
      header={<PageHeader title={<h1>Shared folders</h1>} />}
    >
      <section>{count} shared folders</section>
      <section>Recent changes</section>
    </Page>
  );
}

const page = () => document.querySelector('[data-slot="page"]');

describe("a page's entrance", () => {
  it("plays when the page opens, then never again", () => {
    render(<SharesPage count={4} />);
    expect(page()).toHaveAttribute("data-entering");
    act(() => {
      vi.advanceTimersByTime(ENTRANCE_MS);
    });
    expect(page()).not.toHaveAttribute("data-entering");
  });

  it("does not play again on a re-render with new data (a refetch, a poll)", () => {
    const { rerender } = render(<SharesPage count={4} />);
    act(() => {
      vi.advanceTimersByTime(ENTRANCE_MS);
    });
    rerender(<SharesPage count={5} />);
    expect(screen.getByText("5 shared folders")).toBeInTheDocument();
    expect(page()).not.toHaveAttribute("data-entering");
  });

  it("plays again when another page opens in the same component", () => {
    const { rerender } = render(
      <SharesPage count={4} opening="/storage/zfs/pools/tank" />,
    );
    act(() => {
      vi.advanceTimersByTime(ENTRANCE_MS);
    });
    rerender(<SharesPage count={4} opening="/storage/zfs/pools/backup" />);
    expect(page()).toHaveAttribute("data-entering");
    act(() => {
      vi.advanceTimersByTime(ENTRANCE_MS);
    });
    expect(page()).not.toHaveAttribute("data-entering");
  });

  it("is not played under reduced motion", () => {
    render(
      <MotionProvider reduced>
        <SharesPage count={4} />
      </MotionProvider>,
    );
    expect(page()).not.toHaveAttribute("data-entering");
  });

  it("can be left out", () => {
    render(
      <Page entrance="none" header={<PageHeader title={<h1>Logs</h1>} />}>
        <section>Lines</section>
      </Page>,
    );
    expect(page()).not.toHaveAttribute("data-entering");
  });

  it("plays on a page with a help margin too", () => {
    render(
      <Page
        help="auto"
        helpLabel="Help for Date and time"
        header={<PageHeader title={<h1>Date and time</h1>} />}
      >
        <section>Time zone</section>
      </Page>,
    );
    expect(page()).toHaveAttribute("data-entering");
  });
});

describe("Entrance", () => {
  it("brings its own blocks in once, for blocks outside a page", () => {
    const { rerender } = render(
      <Entrance className="grid gap-4">
        <div>Capacity</div>
      </Entrance>,
    );
    const container = document.querySelector('[data-slot="entrance"]');
    expect(container).toHaveAttribute("data-entering");
    expect(container).toHaveClass("grid", "gap-4");
    act(() => {
      vi.advanceTimersByTime(ENTRANCE_MS);
    });
    rerender(
      <Entrance className="grid gap-4">
        <div>Capacity, updated</div>
      </Entrance>,
    );
    expect(container).not.toHaveAttribute("data-entering");
  });
});
