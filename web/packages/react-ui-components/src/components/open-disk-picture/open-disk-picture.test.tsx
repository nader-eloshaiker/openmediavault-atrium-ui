// SPDX-License-Identifier: GPL-3.0-or-later
// The opened hard disk: decorative, every part inked from a class (no colour in the drawing), the arm
// turning about its pivot from the park position on the ramp to its track, and the geometry inside
// the case.
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { OpenDiskPicture } from "./open-disk-picture";
import {
  ARM_LENGTH,
  ARM_PARK_DEG,
  DISK_CASE,
  HEAD_TRACK,
  headAt,
  openDiskLayout,
  PARK_TRACK,
  PIVOT,
  PLATTER,
} from "./open-disk-picture-model";

const distance = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  Math.hypot(a.x - b.x, a.y - b.y);
const SPINDLE = { x: PLATTER.cx, y: PLATTER.cy };

describe("open disk geometry", () => {
  it("puts the head on its track at rest and just off the rim when parked, at the arm's length", () => {
    for (const track of [HEAD_TRACK, PARK_TRACK]) {
      const head = headAt(track);
      expect(distance(head, SPINDLE)).toBeCloseTo(track, 6);
      expect(distance(head, PIVOT)).toBeCloseTo(ARM_LENGTH, 6);
    }
    expect(PARK_TRACK).toBeGreaterThan(PLATTER.r);
  });

  it("keeps the platter, the pivot and the parked head inside the case", () => {
    const inside = (p: { x: number; y: number }) =>
      p.x > 0 && p.x < DISK_CASE.w && p.y > 0 && p.y < DISK_CASE.l;
    expect(PLATTER.cx - PLATTER.r).toBeGreaterThan(0);
    expect(PLATTER.cx + PLATTER.r).toBeLessThan(DISK_CASE.w);
    expect(inside(PIVOT)).toBe(true);
    expect(inside(headAt(PARK_TRACK))).toBe(true);
  });

  it("swings the arm a small turn out to the ramp", () => {
    expect(Math.abs(ARM_PARK_DEG)).toBeGreaterThan(10);
    expect(Math.abs(ARM_PARK_DEG)).toBeLessThan(35);
  });

  it("fits the tilted case and its wall into the box", () => {
    const { width, height, matrix, wallEdges } = openDiskLayout();
    const corners = [
      [0, 0],
      [DISK_CASE.w, 0],
      [0, DISK_CASE.l],
      [DISK_CASE.w, DISK_CASE.l],
    ].map(([x = 0, y = 0]) => ({
      x: matrix.a * x + matrix.c * y + matrix.e,
      y: matrix.b * x + matrix.d * y + matrix.f,
    }));
    for (const c of corners) {
      expect(c.x).toBeGreaterThanOrEqual(0);
      expect(c.x).toBeLessThanOrEqual(width);
      expect(c.y).toBeGreaterThanOrEqual(0);
      expect(c.y).toBeLessThanOrEqual(height);
    }
    expect(wallEdges).toHaveLength(2);
  });
});

describe("OpenDiskPicture", () => {
  it("is decorative and named for its stylesheet", () => {
    const { container } = render(<OpenDiskPicture />);
    const svg = container.querySelector("svg[data-slot=open-disk-picture]");
    expect(svg).toHaveAttribute("aria-hidden", "true");
    expect(svg?.querySelector("[data-part=platter]")).not.toBeNull();
    expect(svg?.querySelector("[data-part=head]")).not.toBeNull();
  });

  it("writes no colour into the drawing: every ink is a class or a theme role", () => {
    for (const field of [false, true]) {
      const { container, unmount } = render(<OpenDiskPicture field={field} />);
      for (const el of container.querySelectorAll("svg *")) {
        for (const attr of ["fill", "stroke", "color", "stop-color"]) {
          const value = el.getAttribute(attr);
          // The fade's gradient is a mask, its only "fill" a reference to it.
          expect(
            value === null ||
              value === "none" ||
              /^url\(#[\w-]+\)$/.test(value),
            `${attr}=${String(value)}`,
          ).toBe(true);
        }
      }
      // The sheen's sectors take their ink from the theme's roles, through the style API.
      for (const sector of container.querySelectorAll<SVGPathElement>(
        "[data-part=sheen] path, [data-part=field-sheen] path",
      )) {
        expect(["var(--theme-brand)", "var(--theme-action)"]).toContain(
          sector.style.fill,
        );
      }
      unmount();
    }
  });

  it("lights the platter in Racing blue with one Volt highlight, and the page in blue only", () => {
    const { container } = render(<OpenDiskPicture field />);
    const inks = (part: string) =>
      new Set(
        [
          ...container.querySelectorAll<SVGPathElement>(
            `[data-part=${part}] path`,
          ),
        ].map((p) => p.style.fill),
      );
    expect(inks("sheen")).toEqual(
      new Set(["var(--theme-brand)", "var(--theme-action)"]),
    );
    expect(inks("field-sheen")).toEqual(new Set(["var(--theme-brand)"]));
  });

  it("turns the hub with Debian's swirl on it, and lays the lid with openmediavault's label only behind a field", () => {
    const plain = render(<OpenDiskPicture />);
    const spin = plain.container.querySelector("[data-part=spin]");
    expect(spin?.querySelector("[data-part=swirl]")).not.toBeNull();
    expect(spin?.querySelector("[data-part=clamp]")).not.toBeNull();
    expect(plain.container.querySelector("[data-part=lid]")).toBeNull();
    expect(plain.container.querySelector("[data-part=field-sheen]")).toBeNull();
    plain.unmount();

    const { container } = render(<OpenDiskPicture field />);
    const label = container.querySelector("[data-part=lid] [data-part=label]");
    expect(label?.querySelector("[data-part=omv-mark]")).not.toBeNull();
    expect(label?.textContent).toBe("openmediavault");
    const mask = container.querySelector("mask");
    expect(
      container.querySelector("[data-part=field-sheen]")?.getAttribute("mask"),
    ).toBe(`url(#${String(mask?.id)})`);
  });

  it("gives the arm its park angle for the arrival, through the style API", () => {
    const { container } = render(<OpenDiskPicture />);
    const arm = container.querySelector<SVGGElement>("[data-part=arm]");
    expect(arm?.style.getPropertyValue("--open-disk-park")).toBe(
      `${ARM_PARK_DEG.toFixed(2)}deg`,
    );
  });
});
