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

  it("writes no colour into the drawing: every ink is a class", () => {
    const { container } = render(<OpenDiskPicture />);
    for (const el of container.querySelectorAll("svg *")) {
      for (const attr of ["fill", "stroke", "color", "stop-color"]) {
        const value = el.getAttribute(attr);
        expect(
          value === null || value === "none",
          `${attr}=${String(value)}`,
        ).toBe(true);
      }
    }
  });

  it("gives the arm its park angle for the arrival, through the style API", () => {
    const { container } = render(<OpenDiskPicture />);
    const arm = container.querySelector<SVGGElement>("[data-part=arm]");
    expect(arm?.style.getPropertyValue("--open-disk-park")).toBe(
      `${ARM_PARK_DEG.toFixed(2)}deg`,
    );
  });
});
