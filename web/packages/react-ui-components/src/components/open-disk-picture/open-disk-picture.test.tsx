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
  CASE_HEIGHT,
  DISK_CASE,
  HEAD_TRACK,
  headAt,
  openDiskLayout,
  PARK_TRACK,
  pathThroughGaps,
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

  it("fits the case, top and foot, into the box", () => {
    const { width, height, project } = openDiskLayout();
    for (const z of [0, CASE_HEIGHT]) {
      for (const [x, y] of [
        [0, 0],
        [DISK_CASE.w, 0],
        [0, DISK_CASE.l],
        [DISK_CASE.w, DISK_CASE.l],
      ] as const) {
        const c = project({ x, y }, z);
        expect(c.x).toBeGreaterThanOrEqual(0);
        expect(c.x).toBeLessThanOrEqual(width);
        expect(c.y).toBeGreaterThanOrEqual(0);
        expect(c.y).toBeLessThanOrEqual(height);
      }
    }
  });

  it("draws in perspective: the far end of the case is narrower than the near end", () => {
    const { project } = openDiskLayout();
    const across = (y: number) =>
      distance(project({ x: 0, y }), project({ x: DISK_CASE.w, y }));
    const ratio = across(0) / across(DISK_CASE.l);
    expect(ratio).toBeGreaterThan(0.75);
    expect(ratio).toBeLessThan(0.9);
  });

  it("places a small part where the camera puts it: the arm's slope keeps the pivot and the head within a unit", () => {
    const { project, localAt } = openDiskLayout();
    const head = headAt(HEAD_TRACK);
    const m = localAt({
      x: PIVOT.x + (head.x - PIVOT.x) * 0.4,
      y: PIVOT.y + (head.y - PIVOT.y) * 0.4,
    });
    for (const p of [PIVOT, head, headAt(PARK_TRACK)]) {
      const local = {
        x: m.a * p.x + m.c * p.y + m.e,
        y: m.b * p.x + m.d * p.y + m.f,
      };
      expect(distance(local, project(p))).toBeLessThan(1.25);
    }
  });

  it("leaves out what lies too near the camera, and keeps the rest of a ring", () => {
    const { projectNear } = openDiskLayout();
    const far = { x: PLATTER.cx, y: PLATTER.cy - 2000 };
    const near = { x: PLATTER.cx, y: PLATTER.cy + 2000 };
    expect(projectNear(far)).not.toBeNull();
    expect(projectNear(near)).toBeNull();
    expect(pathThroughGaps([null, { x: 0, y: 0 }, { x: 1, y: 1 }, null])).toBe(
      "M0.00 0.00 L1.00 1.00",
    );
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
