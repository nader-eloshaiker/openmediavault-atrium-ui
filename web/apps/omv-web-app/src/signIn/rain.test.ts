// SPDX-License-Identifier: GPL-3.0-or-later
// The rain's model: columns start above the top, fall a row a step, draw the stock rain's characters
// fading up their trail, start again at the top once their trail has left the box, and take the gold
// about one time in ten.
import { describe, expect, it } from "vitest";
import {
  createRain,
  rainCells,
  randomGlyph,
  stepRain,
  type RainState,
  type Random,
} from "./rain.ts";

/** A fixed sequence, repeated. */
function sequence(...values: number[]): Random {
  let i = 0;
  return () => values[i++ % values.length] ?? 0;
}

describe("the rain", () => {
  it("draws printable ASCII only, from ! to ~", () => {
    expect(randomGlyph(() => 0)).toBe("!");
    expect(randomGlyph(() => 0.99999)).toBe("~");
  });

  it("makes one column per tile across, each starting at or above the top", () => {
    const rain = createRain(12, 40, sequence(0.3, 0.7, 0.05, 0.5));
    expect(rain.columns).toHaveLength(12);
    expect(rain.rows).toBe(40);
    for (const c of rain.columns) {
      expect(c.head).toBeLessThanOrEqual(0);
      expect(c.trail).toBeGreaterThanOrEqual(8);
    }
    expect(createRain(0, 40, Math.random).columns).toEqual([]);
  });

  it("takes the gold for about one column in ten", () => {
    const rain = createRain(2000, 40, Math.random);
    const gold = rain.columns.filter((c) => c.tone === 1).length;
    expect(gold).toBeGreaterThan(100);
    expect(gold).toBeLessThan(320);
  });

  it("falls a row a step, the head brightest and the trail fading", () => {
    let rain: RainState = {
      rows: 20,
      columns: [{ head: -1, trail: 4, tone: 0, glyphs: [] }],
    };
    for (let i = 0; i < 4; i++) {
      rain = stepRain(rain, () => 0.5);
    }
    expect(rain.columns[0]?.head).toBe(3);
    const cells = rainCells(rain);
    expect(cells.map((c) => c.row)).toEqual([3, 2, 1, 0]);
    expect(cells.map((c) => c.alpha)).toEqual([1, 0.75, 0.5, 0.25]);
  });

  it("starts a column again at the top once its trail has left the box", () => {
    let rain: RainState = {
      rows: 5,
      columns: [{ head: 8, trail: 3, tone: 0, glyphs: [] }],
    };
    rain = stepRain(rain, () => 0.5);
    expect(rain.columns[0]?.head).toBe(0);
    expect(rain.columns[0]?.glyphs).toEqual([]);
  });

  it("draws nothing outside the box", () => {
    const rain: RainState = {
      rows: 3,
      columns: [
        {
          head: 5,
          trail: 6,
          tone: 1,
          glyphs: ["a", "b", "c", "d", "e", "f"],
        },
      ],
    };
    expect(rainCells(rain).map((c) => c.row)).toEqual([2, 1, 0]);
  });
});
