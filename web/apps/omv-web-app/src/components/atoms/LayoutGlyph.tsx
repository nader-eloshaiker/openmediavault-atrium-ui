// SPDX-License-Identifier: GPL-3.0-or-later
// A ZFS layout's glyph (docs/design/redesign-zfs.md 1.2): the RAID level glyph's columns and blocks
// for a pool's layout, so a mirror, RAID-Z1 to RAID-Z3 and a stripe read as their mdadm siblings do.
// For the create form's choice cards and, at its `row` size (40px tall, 10px letters), the pools
// list. Decorative.
import { rowGlyphDisks } from "../../raid/arrayPicture.ts";
import {
  GLYPH_LEAST,
  layoutBlocks,
  layoutGlyphDisks,
} from "../../zfs/poolPicture.ts";
import type { LayoutKey } from "../../zfs/zfsModel.ts";
import {
  CardGlyph,
  type GlyphSize,
  LevelBlocks,
  RowGlyph,
} from "./LevelBlocks.tsx";

export function LayoutGlyph({
  layout,
  disks,
  size = "card",
}: {
  layout: LayoutKey;
  /** How many disks are ticked; the glyph keeps within the layout's range. */
  disks: number;
  /** The choice card's size by default; `row` in a table row. */
  size?: GlyphSize;
}) {
  const count = layoutGlyphDisks(layout, disks);
  if (size === "row") {
    return (
      <RowGlyph
        disks={rowGlyphDisks(count, GLYPH_LEAST[layout])}
        draw={(n) => (
          <LevelBlocks rows={layoutBlocks(layout, n)} disks={n} size="row" />
        )}
      />
    );
  }
  return (
    <CardGlyph disks={count}>
      <LevelBlocks rows={layoutBlocks(layout, count)} disks={count} />
    </CardGlyph>
  );
}
