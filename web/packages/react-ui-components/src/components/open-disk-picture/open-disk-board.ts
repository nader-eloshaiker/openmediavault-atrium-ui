// SPDX-License-Identifier: GPL-3.0-or-later
// The small circuit board that drives the heads (owner, 2026-12-20: "typically there is a small circuit
// board driving the head of the HDD"): the preamplifier's board on the actuator's flex cable, beside
// the pivot, with the preamplifier, a second chip, small passives, the traces between them ending in
// vias, and its screws. Laid out on its own plan in the case's units; drawn as an illustration, not a
// copy of any vendor's board.

/** A point on the board's plan. */
type At = readonly [number, number];

export const BOARD = { w: 24, l: 13, r: 1.2 } as const;

/** Where the board lies on the case's plan, beside the actuator's pivot: its corner, and its turn. */
export const BOARD_AT = { x: 45, y: 123, deg: -8 } as const;

/** A chip: its body, and how many pins on each side that has them. */
export interface Chip {
  x: number;
  y: number;
  w: number;
  l: number;
  pins: number;
  /** All four sides, or the two long sides only. */
  sides: "all" | "long";
}

export const CHIPS: readonly Chip[] = [
  { x: 3.5, y: 3, w: 7, l: 7, pins: 3, sides: "all" }, // the preamplifier
  { x: 14, y: 3, w: 7, l: 3.5, pins: 3, sides: "long" },
];

/** Small passives: where each sits, and whether it lies across or along the board. */
export const PASSIVES: readonly (readonly [number, number, boolean])[] = [
  [14, 9, true],
  [17.6, 9, true],
];

/** The traces, each a run of straight lines with 45° turns, from a pin to a via. */
export const TRACES: readonly (readonly At[])[] = [
  [
    [11.6, 4.75],
    [13, 4.75],
  ],
  [
    [11.6, 6.5],
    [12.6, 6.5],
    [12.6, 10.8],
    [16, 10.8],
  ],
  [
    [11.6, 8.25],
    [11.9, 8.25],
    [11.9, 11.8],
    [6, 11.8],
  ],
  [
    [17.5, 1.9],
    [17.5, 1.2],
    [21, 1.2],
    [22.4, 2.6],
    [22.4, 7],
  ],
];

/** The board's two screws. */
export const HOLES: readonly At[] = [
  [1.8, 1.8],
  [BOARD.w - 1.8, BOARD.l - 1.8],
];

/** The pins of a chip, each a short line out from its edge, on the board's plan. */
export function chipPins(chip: Chip): [At, At][] {
  const out = 1.1;
  const pins: [At, At][] = [];
  const along = (from: number, length: number, i: number) =>
    from + (length * (i + 1)) / (chip.pins + 1);
  for (let i = 0; i < chip.pins; i++) {
    const x = along(chip.x, chip.w, i);
    pins.push([
      [x, chip.y],
      [x, chip.y - out],
    ]);
    pins.push([
      [x, chip.y + chip.l],
      [x, chip.y + chip.l + out],
    ]);
    if (chip.sides === "all") {
      const y = along(chip.y, chip.l, i);
      pins.push([
        [chip.x, y],
        [chip.x - out, y],
      ]);
      pins.push([
        [chip.x + chip.w, y],
        [chip.x + chip.w + out, y],
      ]);
    }
  }
  return pins;
}
