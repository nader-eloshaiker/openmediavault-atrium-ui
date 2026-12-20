// SPDX-License-Identifier: GPL-3.0-or-later
// The rain behind the sign-in page (owner, 2026-12-19), after the stock sign-in's easter egg: columns
// of falling characters, most in Racing blue and about one in ten in the pending gold. Pure: the columns, one
// step of their fall and what each cell shows, so the canvas only draws. The random source is passed
// in, so a test can fix it.

/** A column of falling characters. */
export interface RainColumn {
  /** The row its leading character is on; negative while it has not reached the top yet. */
  head: number;
  /** How many rows its trail fades over. */
  trail: number;
  /** 0: Racing blue, 1: the pending gold. */
  tone: 0 | 1;
  /** The character drawn on each row it has passed, by row. */
  glyphs: string[];
}

export interface RainState {
  columns: RainColumn[];
  rows: number;
}

/** A random number in [0, 1). */
export type Random = () => number;

/** The stock rain's characters: printable ASCII, "!" to "~". */
export function randomGlyph(random: Random): string {
  return String.fromCharCode(33 + Math.floor(random() * 94));
}

/** Nine columns in Racing blue to one in gold, as in the stock rain. */
function randomTone(random: Random): 0 | 1 {
  return random() < 0.1 ? 1 : 0;
}

function newColumn(rows: number, random: Random, start: number): RainColumn {
  return {
    head: start,
    trail: 8 + Math.floor(random() * Math.max(1, rows - 8)),
    tone: randomTone(random),
    glyphs: [],
  };
}

/**
 * The columns for a box `columns` wide and `rows` tall. Each starts above the top at its own height,
 * so the rain begins as a few drops and fills in.
 */
export function createRain(
  columns: number,
  rows: number,
  random: Random,
): RainState {
  return {
    rows,
    columns: Array.from({ length: Math.max(0, columns) }, () =>
      newColumn(rows, random, -Math.floor(random() * rows)),
    ),
  };
}

/** One step: each column falls a row; one whose trail has left the bottom starts again at the top. */
export function stepRain(state: RainState, random: Random): RainState {
  return {
    rows: state.rows,
    columns: state.columns.map((c) => {
      const head = c.head + 1;
      if (head - c.trail > state.rows) {
        return newColumn(state.rows, random, 0);
      }
      const glyphs = c.glyphs.slice();
      if (head >= 0) {
        glyphs[head] = randomGlyph(random);
      }
      return { ...c, head, glyphs };
    }),
  };
}

/** A cell to draw: its column, row, character, tone and opacity (1 at the head, fading up the trail). */
export interface RainCell {
  column: number;
  row: number;
  glyph: string;
  tone: 0 | 1;
  alpha: number;
}

/** The cells to draw now, within the box. */
export function rainCells(state: RainState): RainCell[] {
  const cells: RainCell[] = [];
  state.columns.forEach((c, column) => {
    for (let k = 0; k < c.trail; k++) {
      const row = c.head - k;
      const glyph = c.glyphs[row];
      if (row < 0 || row >= state.rows || glyph === undefined) {
        continue;
      }
      cells.push({ column, row, glyph, tone: c.tone, alpha: 1 - k / c.trail });
    }
  });
  return cells;
}
