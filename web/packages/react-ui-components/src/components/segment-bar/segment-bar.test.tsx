// SPDX-License-Identifier: GPL-3.0-or-later
// The usage bar as a page meets it (owner, 2026-12-23: one plain meter, not twenty segments): a meter
// with its value, range, name and words; one track and one fill; the warning level as a tick; the
// warning stroke only on the used part past a crossed mark and only with the status word; a small
// value still visible; the mark's value written where there is room.
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { FILE_SYSTEMS, segmentBarArgs } from "../../fixtures/chart-fixtures";
import { SegmentBar } from "./segment-bar";

/** The pages' words keep a number and its unit together with a non-breaking space. */
const nb = (words: string) =>
  words.replace(/(\d) (?=[%A-Za-z°])/gu, "$1\u00a0");

const SIZES = ["row", "cell", "narrow", "page"] as const;

describe("SegmentBar", () => {
  it("is a meter with its value, range, name and text alternative", () => {
    render(<SegmentBar {...segmentBarArgs(FILE_SYSTEMS.data, "row")} />);
    const meter = screen.getByRole("meter", { name: "Data drive: space used" });
    expect(meter).toHaveAttribute("aria-valuenow", "62");
    expect(meter).toHaveAttribute("aria-valuemin", "0");
    expect(meter).toHaveAttribute("aria-valuemax", "100");
    expect(meter.getAttribute("aria-valuetext")).toBe(
      nb("62 % used, 1.4 TiB free of 3.6 TiB, the warning mark is at 85 %."),
    );
    // No stray text in the meter: the hidden "x" Base UI adds to an empty meter is not there.
    expect(meter.textContent).toBe(nb("85 %"));
  });

  it("draws one track and one fill at every size, never segments", () => {
    const { container } = render(
      <>
        {SIZES.map((size) => (
          <SegmentBar key={size} {...segmentBarArgs(FILE_SYSTEMS.data, size)} />
        ))}
      </>,
    );
    for (const bar of container.querySelectorAll("[data-slot=segment-bar]")) {
      expect(
        bar.querySelectorAll("[data-slot=segment-bar-track]"),
      ).toHaveLength(1);
      const used = bar.querySelectorAll("[data-part=used]");
      expect(used).toHaveLength(1);
      expect(used[0]?.getAttribute("class")).toContain("bg-usage");
      expect((used[0] as HTMLElement).style.width).toBe("max(62%, 4px)");
      expect(bar.querySelector("[data-segment]")).toBeNull();
      expect(bar.querySelector("svg")).toBeNull();
    }
  });

  it("puts the warning level as a tick at its exact value, with its words as the tooltip", () => {
    const { container } = render(
      <SegmentBar {...segmentBarArgs(FILE_SYSTEMS.backup, "cell")} />,
    );
    const tick = container.querySelector<HTMLElement>("[data-part=mark]");
    expect(tick?.style.insetInlineStart).toBe("88%");
    expect(tick).toHaveAttribute("title", nb("88 %"));
    expect(tick?.getAttribute("class")).toContain("bg-foreground");
  });

  it("gives the used part past the mark the warning stroke only with the word", () => {
    const { container, rerender } = render(
      <SegmentBar {...segmentBarArgs(FILE_SYSTEMS.media, "row")} />,
    );
    // Media is at 91 % past 85 %: the part from 85 % to 91 % in the warning stroke.
    const over = () => container.querySelector<HTMLElement>("[data-part=over]");
    expect(over()?.getAttribute("class")).toContain("bg-warning-stroke");
    expect(over()?.style.insetInlineStart).toBe("85%");
    expect(over()?.style.width).toBe("6%");
    expect(
      container.querySelector("[data-part=used]")?.getAttribute("class"),
    ).toContain("bg-usage");
    expect(screen.getByText("Almost full")).toBeInTheDocument();
    // The same reading with no word: the fill stays blue.
    rerender(
      <SegmentBar
        {...segmentBarArgs(FILE_SYSTEMS.media, "row")}
        threshold={undefined}
      />,
    );
    expect(over()).toBeNull();
    expect(container.querySelector(".bg-warning-stroke")).toBeNull();
  });

  it("shows a few pixels of fill for a small value, and none for 0", () => {
    const small = { ...FILE_SYSTEMS.data, percentage: 1 };
    const { container, rerender } = render(
      <SegmentBar {...segmentBarArgs(small, "cell")} />,
    );
    expect(
      container.querySelector<HTMLElement>("[data-part=used]")?.style.width,
    ).toBe("max(1%, 4px)");
    rerender(
      <SegmentBar
        {...segmentBarArgs({ ...FILE_SYSTEMS.data, percentage: 0 }, "cell")}
      />,
    );
    expect(container.querySelector("[data-part=used]")).toBeNull();
  });

  it("draws no tick or mark value when no mark is set", () => {
    const { container } = render(
      <SegmentBar {...segmentBarArgs(FILE_SYSTEMS.tank, "page")} />,
    );
    expect(container.querySelector("[data-part=mark]")).toBeNull();
    expect(container.querySelector("[data-slot=segment-bar-mark]")).toBeNull();
    expect(screen.getByText("No warning level is set.")).toBeInTheDocument();
  });

  it("writes the mark's value on a page and in a row, but not in a cell", () => {
    const { rerender } = render(
      <SegmentBar {...segmentBarArgs(FILE_SYSTEMS.data, "page")} />,
    );
    // The text queries fold the non-breaking space into a plain one.
    expect(screen.getByText("Warning at 85 %")).toBeInTheDocument();
    rerender(<SegmentBar {...segmentBarArgs(FILE_SYSTEMS.data, "cell")} />);
    expect(screen.queryByText("85 %")).toBeNull();
  });

  it("fills and outlines nothing: no edge round the track or the fill", () => {
    const { container } = render(
      <>
        {SIZES.map((size) => (
          <SegmentBar
            key={size}
            {...segmentBarArgs(FILE_SYSTEMS.media, size)}
          />
        ))}
      </>,
    );
    const parts = container.querySelectorAll(
      "[data-slot=segment-bar-track], [data-part=used], [data-part=over]",
    );
    expect(parts.length).toBe(12);
    for (const part of parts) {
      for (const utility of (part.getAttribute("class") ?? "").split(/\s+/u)) {
        expect(utility).not.toMatch(/^(border|outline|ring|shadow)/u);
      }
    }
  });

  it("keeps one fixed width at each size, whatever the reading", () => {
    const { container } = render(
      <>
        {[FILE_SYSTEMS.data, FILE_SYSTEMS.backup, FILE_SYSTEMS.tank].map(
          (row) => (
            <SegmentBar key={row.devicename} {...segmentBarArgs(row, "row")} />
          ),
        )}
      </>,
    );
    const widths = [
      ...container.querySelectorAll<HTMLElement>(
        "[data-slot=segment-bar-segments]",
      ),
    ].map((el) => el.style.width);
    expect(widths).toEqual(["198px", "198px", "198px"]);
  });

  it("draws the narrow size 60px wide, the figures beside it, the tick without its value", () => {
    const { container } = render(
      <SegmentBar {...segmentBarArgs(FILE_SYSTEMS.media, "narrow")} />,
    );
    const root = container.querySelector("[data-slot=segment-bar]");
    expect(root).toHaveAttribute("data-size", "narrow");
    expect(root?.className).toContain("flex-row");
    expect(
      container.querySelector<HTMLElement>("[data-slot=segment-bar-segments]")
        ?.style.width,
    ).toBe("60px");
    expect(container.querySelector("[data-part=mark]")).not.toBeNull();
    expect(container.querySelector("[data-slot=segment-bar-mark]")).toBeNull();
    // No room for the status word: the row beside it says it.
    expect(
      container.querySelector("[data-slot=segment-bar-threshold]"),
    ).toBeNull();
    expect(root).toHaveTextContent("83.0 GiB free");
  });

  it("fades the word in only when a new reading brings it", () => {
    const { container, unmount } = render(
      <SegmentBar {...segmentBarArgs(FILE_SYSTEMS.media, "row")} />,
    );
    expect(
      container.querySelector("[data-slot=segment-bar-threshold]")?.className,
    ).not.toContain("animate-fade-in");
    unmount();
    const later = render(
      <SegmentBar {...segmentBarArgs(FILE_SYSTEMS.data, "row")} />,
    );
    later.rerender(
      <SegmentBar {...segmentBarArgs(FILE_SYSTEMS.media, "row")} />,
    );
    expect(
      later.container.querySelector("[data-slot=segment-bar-threshold]")
        ?.className,
    ).toContain("animate-fade-in");
  });
});
