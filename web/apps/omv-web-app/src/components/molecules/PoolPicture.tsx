// SPDX-License-Identifier: GPL-3.0-or-later
// A ZFS pool drawn as what it is (docs/design/redesign-zfs.md 1.1): one shared space over its disk
// groups, as the pool icon draws it (design F, owner 2026-12-29: a basin read as "a bunch of discs in
// a fish tank"). Each disk group is drawn as a RAID array is (ArrayGroup): the drives on one
// baseline, each its kind and wearing its role, the bracket with the layout's word, and the layout's
// blocks over each disk. The pool's bar runs over every group, the spares and the other classes, a
// stem down to each, because the pool is one store of space whatever its groups are.
//
// aria-hidden: the text beside it says every fact it shows. JSX from props (UI-2); the words come in
// translated, and a device's name is drawn as text.
import {
  arrayGroupBox,
  arrayGroupWidth,
  GROUP,
  GROUP_DRIVE_FOOT,
  needsAttention,
  type PictureMember,
  rowSubset,
} from "../../raid/arrayPicture.ts";
import { layoutBlocks, PICTURE_ROLE } from "../../zfs/poolPicture.ts";
import type { LayoutKey, Role } from "../../zfs/zfsModel.ts";
import {
  ArrayGroup,
  type ArrayPictureWords,
  Drive,
  MemberDrive,
  MORE_W,
  MoreDisks,
  Progress,
} from "./ArrayPicture.tsx";

/** A disk of the pool: ZFS's role (phase-5-zfs 0.4), or "joining" for the replace flow's new disk. */
export interface PoolMember {
  /** Drawn under the disk: "sdb"; empty for a missing disk. */
  id: string;
  role: Role | "joining";
  shape: PictureMember["shape"];
  /** 0 to 100, a rebuilding disk's progress. */
  progress?: number;
  /** A short line under the role: "Was sdb", "In place of sdb". */
  note?: string;
}

export interface PoolGroup {
  layout: LayoutKey;
  members: readonly PoolMember[];
}

export interface PoolClass {
  /** On its bracket: "Read cache", "Write log". */
  label: string;
  members: readonly PoolMember[];
}

export interface PoolPictureWords {
  /** On each group's bracket: "Mirror", "Parity (RAID-Z1)"; a layout not drawn says it as received. */
  layouts: Partial<Record<LayoutKey, string>>;
  /** Under each disk, by ZFS's role, and "New" for a disk joining. */
  roles: Record<Role | "joining", string>;
  /** Under a spare, small: "Waits". */
  spareNote: string;
}

type Size = "large" | "small";

const GROUP_GAP = 26;
const PAD = 14;
/** The small picture's geometry: the array picture's row disks (24 by 30px) under the pool's bar. */
const SMALL = {
  slot: 28,
  groupGap: 12,
  pad: 6,
  drive: { w: 24, h: 30 },
  bar: 7,
  stem: 3,
};
/** The large picture's bar over the groups, and the stem from it down to each group. */
const BAR = { h: 12, stem: 12, r: 4 };

/** The icon's plane at the bar's left end, a third of its length: the pool's look, not a reading. */
function planePath(
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): string {
  const end = x + w / 3;
  return `M${String(x + r)} ${String(y)}H${String(end)}V${String(y + h)}H${String(x + r)}a${String(r)} ${String(r)} 0 0 1 ${String(-r)} ${String(-r)}V${String(y + r)}a${String(r)} ${String(r)} 0 0 1 ${String(r)} ${String(-r)}Z`;
}

const asPicture = (m: PoolMember, words?: PoolPictureWords): PictureMember => {
  const role = m.role === "joining" ? "joining" : PICTURE_ROLE[m.role];
  const out: PictureMember = {
    id: m.id,
    role,
    shape: m.shape,
    ...(m.progress === undefined ? {} : { progress: m.progress }),
    ...(m.note === undefined ? {} : { note: m.note }),
  };
  if (words && m.role !== "joining") {
    out.label = words.roles[m.role];
  }
  return out;
};

const groupWords = (
  label: string,
  words: PoolPictureWords | undefined,
): ArrayPictureWords | undefined =>
  words
    ? {
        level: label,
        roles: {
          working: words.roles.working,
          errors: words.roles.workingErrors,
          rebuilding: words.roles.rebuilding,
          spare: words.roles.spare,
          failed: words.roles.failed,
          missing: words.roles.missing,
          offline: words.roles.offline,
          joining: words.roles.joining,
        },
        spareNote: words.spareNote,
      }
    : undefined;

export function PoolPicture({
  groups,
  spares = [],
  classes = [],
  size = "large",
  words,
  scale = 1,
  ghost = false,
  className,
}: {
  groups: readonly PoolGroup[];
  spares?: readonly PoolMember[];
  classes?: readonly PoolClass[];
  size?: Size;
  /** The large picture's words; without them (and for the small one) no words are drawn. */
  words?: PoolPictureWords;
  /** Drawn larger or smaller than its own geometry: 1.2 beside a page's answer. */
  scale?: number;
  /** Before there is a pool: the disks as dashed outlines, no blocks and no words (an empty state). */
  ghost?: boolean;
  className?: string;
}) {
  if (size === "small") {
    return (
      <SmallPool
        groups={groups}
        spares={spares}
        scale={scale}
        className={className}
      />
    );
  }

  // Each unit hangs from the pool's bar a step apart: the groups, then the spares, then each class.
  const units = [
    ...groups.map((g) => ({
      key: `group-${g.members.map((m) => m.id).join("-")}`,
      members: g.members.map((m) => asPicture(m, words)),
      rows: layoutBlocks(g.layout, g.members.length),
      label: words?.layouts[g.layout] ?? "",
    })),
    ...(spares.length > 0
      ? [
          {
            key: "spares",
            members: spares.map((m) => ({
              ...asPicture(m, words),
              role: "spare" as const,
            })),
            rows: null,
            label: "",
          },
        ]
      : []),
    ...classes.map((c) => ({
      key: `class-${c.label}`,
      members: c.members.map((m) => asPicture(m, words)),
      rows: null,
      label: c.label,
    })),
  ];
  let cursor = PAD;
  const placed = units.map((u) => {
    const x = cursor;
    cursor += arrayGroupWidth(u.members) + GROUP_GAP;
    return { ...u, x };
  });
  const width = cursor - GROUP_GAP + PAD;
  const boxes = placed.map((u) =>
    arrayGroupBox(u.members, Boolean(words), Boolean(words), ghost),
  );
  const groupsTop = Math.min(...boxes.map((b) => b.top));
  const barY = groupsTop - BAR.stem - BAR.h;
  const top = barY - 1;
  const height = Math.max(GROUP_DRIVE_FOOT + 2, ...boxes.map((b) => b.height));
  const shown = height - top;
  // Where each unit's stem lands: just over its layout's word or blocks, or over its drives (spares).
  const stemEnd = (u: (typeof placed)[number]) =>
    ghost
      ? GROUP.bracket - 10
      : (u.label !== "" && words) || u.rows
        ? -3
        : GROUP.driveTop - 3;
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      data-slot="pool-picture"
      data-size="large"
      width={width * scale}
      height={shown * scale}
      viewBox={`0 ${String(top)} ${String(width)} ${String(shown)}`}
      className={
        className ?? "block h-auto max-w-full flex-none overflow-visible"
      }
    >
      <g
        className={
          ghost
            ? "fill-none stroke-tertiary-foreground stroke-[1.5]"
            : "fill-art-surface stroke-art-line stroke-[1.5]"
        }
      >
        {ghost ? null : (
          <path
            d={planePath(0.75, barY, width - 1.5, BAR.h, BAR.r)}
            className="fill-art-plane stroke-none"
          />
        )}
        <rect
          data-slot="pool-bar"
          x={0.75}
          y={barY}
          width={width - 1.5}
          height={BAR.h}
          rx={BAR.r}
          className="fill-none"
        />
        {placed.map((u) => {
          const cx = u.x + arrayGroupWidth(u.members) / 2;
          return (
            <path
              key={u.key}
              d={`M${String(cx)} ${String(barY + BAR.h)}V${String(stemEnd(u))}`}
              className="fill-none"
            />
          );
        })}
      </g>
      {placed.map((u) => (
        <ArrayGroup
          key={u.key}
          members={u.members}
          rows={u.rows}
          words={groupWords(u.label, words)}
          ghost={ghost}
          x={u.x}
        />
      ))}
    </svg>
  );
}

/** The small picture: the pool's bar over its drives, a stem to each group, no words. */
function SmallPool({
  groups,
  spares,
  scale,
  className,
}: {
  groups: readonly PoolGroup[];
  spares: readonly PoolMember[];
  scale: number;
  className?: string | undefined;
}) {
  const s = SMALL;
  const units = [
    ...groups.map((g) => g.members),
    ...(spares.length > 0 ? [spares] : []),
  ];
  // At most five disks in a row, as the array picture: past that, four and "+N", never leaving out a
  // disk in trouble; a group none of whose disks is drawn is left out with them.
  const flat = units.flatMap((members, unit) =>
    members.map((m) => ({ m, unit })),
  );
  const subset = rowSubset(flat, ({ m }) => needsAttention(asPicture(m)));
  const kept = units
    .map((_, unit) =>
      subset.shown.filter((e) => e.unit === unit).map((e) => e.m),
    )
    .filter((members) => members.length > 0);
  let cursor = s.pad;
  const placed = kept.map((members) => {
    const x = cursor;
    cursor += members.length * s.slot + s.groupGap;
    return { members, x };
  });
  const moreX = cursor - s.groupGap + 4;
  const width = cursor - s.groupGap + (subset.more > 0 ? MORE_W : 0) + s.pad;
  const driveY = s.bar + s.stem + 0.75;
  const height = driveY + s.drive.h + 11;
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      data-slot="pool-picture"
      data-size="small"
      width={width * scale}
      height={height * scale}
      viewBox={`0 0 ${String(width)} ${String(height)}`}
      className={className ?? "block flex-none overflow-visible"}
    >
      <g className="fill-none stroke-art-line stroke-[1.5]">
        <path
          d={planePath(0.75, 0.75, width - 1.5, s.bar, 2)}
          className="fill-art-plane stroke-none"
        />
        <rect
          data-slot="pool-bar"
          x={0.75}
          y={0.75}
          width={width - 1.5}
          height={s.bar}
          rx={2}
        />
        {placed.map(({ members, x }) => {
          const cx = x + (members.length * s.slot) / 2;
          return (
            <path
              key={`stem-${String(x)}`}
              d={`M${String(cx)} ${String(s.bar + 0.75)}V${String(driveY)}`}
            />
          );
        })}
      </g>
      {placed.map(({ members, x }) =>
        members.map((m, i) => {
          const cx = x + i * s.slot + s.slot / 2;
          const member = asPicture(m);
          return (
            <g key={m.id || `slot-${String(cx)}`}>
              <Drive
                member={member}
                size="small"
                x={cx - s.drive.w / 2}
                y={driveY}
              />
              {member.role === "rebuilding" ? (
                <Progress
                  x={cx - s.drive.w / 2}
                  y={driveY + s.drive.h + 4}
                  w={s.drive.w}
                  h={4}
                  percent={member.progress ?? 0}
                />
              ) : null}
            </g>
          );
        }),
      )}
      <MoreDisks x={moreX} y={driveY + s.drive.h / 2} more={subset.more} />
    </svg>
  );
}

/** One disk of the pool drawn alone, beside the words that name it ("What to do now"). */
export function PoolDrive({ member }: { member: PoolMember }) {
  return <MemberDrive member={asPicture(member)} />;
}
