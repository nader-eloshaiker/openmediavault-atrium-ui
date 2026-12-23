// SPDX-License-Identifier: GPL-3.0-or-later
// How an mdadm level lays out files (docs/design/redesign-raid.md 1.1): a column per disk, a block per
// piece of a file, the same letter twice for a copy, P and Q for parity. Drawn at (x, y) inside an
// SVG: the level's glyph on its choice card, and over the bracket of the array picture. The geometry is
// Add storage's way glyph, so the two read alike. In a list's row the glyph is drawn at its `row`
// size: 40px tall, two rows of blocks with 10px letters (owner, 2026-12-23). Decorative.
import type * as React from "react";
import { GLYPH_SCALE } from "../../filesystems/storagePicture.ts";
import {
  LEVEL_COLUMN,
  LEVEL_GAP,
  LEVEL_TALL,
  type LevelBlock,
  levelBlocks,
  levelLeast,
  levelWidth,
  ROW_GLYPH,
  rowGlyphDisks,
  rowGlyphWidth,
} from "../../raid/arrayPicture.ts";
import type { KnownLevel } from "../../raid/raidModel.ts";

/** Where a glyph's blocks stand: the card's three rows, or a row's two larger ones. */
export type GlyphSize = "card" | "row";

const CARD = {
  column: LEVEL_COLUMN,
  gap: LEVEL_GAP,
  tall: LEVEL_TALL,
  rows: 3,
  top: 4,
  blockH: 9,
  step: 11.5,
  inset: 2.5,
  font: "text-[7px]",
  baseline: 7,
} as const;

const ROW = { ...ROW_GLYPH, font: "text-[10px]", baseline: 11 } as const;

export function LevelBlocks({
  level,
  rows: given,
  disks,
  size = "card",
  x = 0,
  y = 0,
}: {
  level?: KnownLevel;
  /** The blocks to draw instead of a level's: a ZFS layout's (zfs/poolPicture.ts). */
  rows?: (LevelBlock | null)[][] | null;
  disks: number;
  size?: GlyphSize;
  x?: number;
  y?: number;
}) {
  const g = size === "row" ? ROW : CARD;
  const rows = (given ?? (level ? levelBlocks(level, disks) : [])).slice(
    0,
    g.rows,
  );
  return (
    <g transform={`translate(${String(x)} ${String(y)})`}>
      {Array.from({ length: disks }, (_, d) => {
        const left = d * (g.column + g.gap);
        return (
          <g key={`disk-${String(d)}`}>
            <rect
              x={left + 0.75}
              y={0.75}
              width={g.column - 1.5}
              height={g.tall - 1.5}
              rx={3}
              className="fill-surface stroke-art-line stroke-[1.5]"
            />
            {rows.map((row, r) => {
              const block = row[d];
              return block ? (
                <g key={`row-${String(r)}`}>
                  <rect
                    x={left + g.inset}
                    y={g.top + r * g.step}
                    width={g.column - g.inset * 2}
                    height={g.blockH}
                    rx={1.5}
                    className={
                      block.parity
                        ? "fill-none stroke-art-line stroke-1 [stroke-dasharray:2_1.5]"
                        : "fill-art-surface stroke-trace stroke-1"
                    }
                  />
                  <text
                    x={left + g.column / 2}
                    y={g.top + g.baseline + r * g.step}
                    textAnchor="middle"
                    className={`${
                      block.parity ? "fill-muted-foreground" : "fill-foreground"
                    } font-sans ${g.font} font-semibold`}
                  >
                    {block.letter}
                  </text>
                </g>
              ) : null;
            })}
          </g>
        );
      })}
    </g>
  );
}

/**
 * A level on its own: on its choice card as many disks as are ticked, within the level's range; in a
 * list's row (`size="row"`) at most four, 40px tall.
 */
export function LevelGlyph({
  level,
  disks,
  size = "card",
}: {
  level: KnownLevel;
  disks: number;
  size?: GlyphSize;
}) {
  return size === "row" ? (
    <RowGlyph
      disks={rowGlyphDisks(disks, levelLeast(level))}
      draw={(count) => <LevelBlocks level={level} disks={count} size="row" />}
    />
  ) : (
    <CardGlyph disks={disks}>
      <LevelBlocks level={level} disks={disks} />
    </CardGlyph>
  );
}

/** The choice card's glyph box: the card geometry, drawn larger so its letters read on their own. */
export function CardGlyph({
  disks,
  scale = GLYPH_SCALE,
  children,
}: {
  disks: number;
  scale?: number;
  children: React.ReactNode;
}) {
  const w = levelWidth(disks);
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      data-slot="level-glyph"
      data-size="card"
      width={w * scale}
      height={LEVEL_TALL * scale}
      viewBox={`0 0 ${String(w)} ${String(LEVEL_TALL)}`}
      className="block flex-none overflow-visible"
    >
      {children}
    </svg>
  );
}

/** A row's glyph box: drawn at its own size, never scaled, so its letters stay 10px. */
export function RowGlyph({
  disks,
  draw,
}: {
  disks: number;
  draw: (count: number) => React.ReactNode;
}) {
  const w = rowGlyphWidth(disks);
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      data-slot="level-glyph"
      data-size="row"
      width={w}
      height={ROW_GLYPH.tall}
      viewBox={`0 0 ${String(w)} ${String(ROW_GLYPH.tall)}`}
      className="block flex-none overflow-visible"
    >
      {draw(disks)}
    </svg>
  );
}
