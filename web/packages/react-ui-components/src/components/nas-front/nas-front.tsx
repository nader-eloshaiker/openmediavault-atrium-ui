// SPDX-License-Identifier: GPL-3.0-or-later
// The drawing of the NAS's drives (journal 2026-11-27; redrawn 2026-12-26): every drive drawn as the
// device it is (a 3.5" hard disk, a 2.5" SSD, an M.2 SATA or NVMe stick, a USB flash drive), grouped
// by what it belongs to.
//
// The owner, on real hardware (2026-12-26): the grouping did not match the pool, and the drive-bay
// cage round each disk was "busy" and "confusing". So there is no cage, no bay and no chassis: the
// drives stand on the page, and a group is drawn by what holds it together. The drives of one pool,
// array or file system stand side by side on one shared base, its name and what it is made as above
// them once ("bulk", "ZFS pool, RAID-Z1"); the drives in none stand apart, each on a base of its own,
// under "No file system". Each drive's words are under its own drawing, a line each: its device, what it is
// ("M.2 SATA SSD"), its size and its temperature, so the form is never said by shape alone.
//
// Every drive is as tall as the others at its size and as wide as its own device's proportion
// (`DrivePicture`, owner 2026-11-27), the sticks upright. The groups wrap as whole groups where the
// row is too narrow; a group longer than the row wraps its own drives, its base under each row.
//
// The library knows no OMV read: the caller passes the groups (`nasFrontGroups` makes them from the
// caller's runs) and every word. The look is Tailwind on the theme tokens; the first visit's assembly
// and the wipe of a check's result are css-ui-style's `src/nas-front.css`, keyed on `data-slot` and
// `data-part`. The only geometry from data, a drive's place in the assembly, is set through React's
// `style`, which writes the CSSOM and never markup (UI-1).
import { cva } from "class-variance-authority";
import type * as React from "react";
import { cn } from "../../utils";
import { DrivePicture } from "../drive-picture/drive-picture";
import type { NasFrontDrive, NasFrontGroup } from "./nas-front-model";

type NasFrontSize = "large" | "small";
type NasFrontOutline = "solid" | "unknown" | "landing";

const PICTURE = { large: "large", small: "tile" } as const;

const rootVariants = cva("group/nasfront m-0 min-w-0", {
  variants: {
    size: {
      // Its own container: under 32rem it tightens (the narrow drawing). A drive's column and its
      // height are properties, so the density and the container change them in one place.
      large:
        "@container/nasfront w-full [--nf-col:7rem] [--nf-drive-h:7.5rem] compact:[--nf-col:6.25rem] compact:[--nf-drive-h:6.25rem]",
      // As wide as its drives, up to the room it is given: beside the answer it stands at the row's
      // end and wraps under the words.
      small:
        "w-fit max-w-full [--nf-drive-h:4.5rem] max-sm:[--nf-drive-h:3.25rem]",
    },
  },
});

const groupsVariants = cva("m-0 flex list-none flex-wrap items-start p-0", {
  variants: {
    size: {
      large:
        "gap-x-10 gap-y-7 @max-[32rem]/nasfront:gap-x-6 @max-[32rem]/nasfront:gap-y-5 @max-[32rem]/nasfront:[--nf-col:5.5rem] @max-[32rem]/nasfront:[--nf-drive-h:5.25rem]",
      small: "gap-x-3.5 gap-y-2.5",
    },
  },
});

// The drives of a group: side by side with no gap where they share a base (the base runs on from one
// to the next), spaced apart where each stands alone.
const drivesVariants = cva("m-0 flex list-none flex-wrap p-0", {
  variants: {
    look: {
      storage: "",
      loose: "",
    },
    size: {
      large: "",
      small: "",
    },
  },
  compoundVariants: [
    { look: "loose", size: "large", className: "gap-x-3 gap-y-4" },
    { look: "loose", size: "small", className: "gap-x-1.5 gap-y-2" },
    { look: "storage", size: "large", className: "gap-y-4" },
    { look: "storage", size: "small", className: "gap-y-2" },
  ],
});

const driveVariants = cva(
  "group/drive flex min-w-0 flex-col items-center text-center",
  {
    variants: {
      size: {
        large: "w-(--nf-col)",
        // The column fits the drawing, with room either side so neighbours on one base stand apart.
        small: "min-w-6 px-[3px]",
      },
    },
  },
);

// What a drive stands on. Shared: a filled bar that runs on across the group's drives, its ends round
// at the group's first and last drive. Loose: each drive's own outlined bar, under its drawing only.
// Before a health check (the small drawing) every base is dashed in the Unknown stroke; `landing`:
// the result arrived on the page, and the dashed line over the solid one wipes away along it (its
// motion is in css-ui-style).
const baseVariants = cva("relative block shrink-0 border-[1.5px]", {
  variants: {
    size: {
      large: "mt-2 h-2.5 @max-[32rem]/nasfront:h-2",
      small: "mt-1 h-1.5",
    },
    look: {
      storage: cn(
        "w-full border-x-0",
        "group-first/drive:rounded-s-[4px] group-first/drive:border-s-[1.5px]",
        "group-last/drive:rounded-e-[4px] group-last/drive:border-e-[1.5px]",
      ),
      loose: "w-[calc(100%-0.5rem)] max-w-16 rounded-[4px]",
    },
    outline: {
      solid: "border-art-line",
      unknown: "border-dashed border-unknown-stroke",
      landing: cn(
        "border-art-line",
        "after:pointer-events-none after:absolute after:-inset-y-[1.5px] after:inset-x-0 after:rounded-[inherit] after:border-dashed after:border-unknown-stroke after:[border-width:inherit]",
      ),
    },
  },
  compoundVariants: [
    // A shared base is filled: one plinth for one storage. A loose one is an outline only.
    { look: "storage", outline: "solid", className: "bg-art-line" },
    { look: "storage", outline: "landing", className: "bg-art-line" },
    {
      look: "storage",
      outline: "landing",
      className:
        "group-first/drive:after:-start-[1.5px] group-last/drive:after:-end-[1.5px]",
    },
    { look: "loose", outline: "landing", className: "after:-inset-x-[1.5px]" },
  ],
});

const deviceVariants = cva("font-mono text-foreground", {
  variants: {
    size: {
      large: "text-sm font-semibold",
      small: "text-xs font-medium",
    },
  },
});

const factClass = "text-caption leading-[1.3] text-muted-foreground";

function Drive({
  drive,
  index,
  size,
  look,
  outline,
}: {
  drive: NasFrontDrive;
  index: number;
  size: NasFrontSize;
  look: "storage" | "loose";
  outline: NasFrontOutline;
}) {
  return (
    <li
      data-part="drive"
      data-shape={drive.shape}
      className={driveVariants({ size })}
      style={{ "--i": index } as React.CSSProperties}
    >
      <span
        data-part="picture"
        aria-hidden="true"
        className="flex h-(--nf-drive-h) items-end justify-center"
      >
        <DrivePicture
          kind={drive.shape}
          size={PICTURE[size]}
          busy={drive.busy}
          orientation="upright"
          className="h-full w-auto"
          style={{ "--drive-i": index } as React.CSSProperties}
        />
      </span>
      <span
        data-part="base"
        aria-hidden="true"
        className={baseVariants({ size, look, outline })}
      />
      {/* The drive's words under its own drawing (owner, 2026-12-19): its name always; large, its
          form and size and its temperature too. */}
      <span
        data-part="label"
        className={cn(
          "flex w-full min-w-0 flex-col items-center-safe gap-0.5",
          size === "large"
            ? "mt-2 px-0.5 @max-[32rem]/nasfront:mt-1.5"
            : "mt-0.5",
        )}
      >
        <span data-part="device" className={deviceVariants({ size })}>
          {drive.device}
        </span>
        {size === "large" && drive.kindWords ? (
          <span
            data-part="fact"
            data-fact="kind"
            className={cn(factClass, "text-balance")}
          >
            {drive.kindWords}
          </span>
        ) : null}
        {size === "large" && drive.size ? (
          <span data-part="fact" data-fact="size" className={factClass}>
            {drive.size}
          </span>
        ) : null}
        {size === "large" && drive.detail ? (
          <span data-part="fact" className={factClass}>
            {drive.detail}
          </span>
        ) : null}
      </span>
    </li>
  );
}

function Group({
  group,
  first,
  size,
  outline,
}: {
  group: NasFrontGroup;
  /** The index of its first drive among all the drawing's drives, for the assembly's order. */
  first: number;
  size: NasFrontSize;
  outline: NasFrontOutline;
}) {
  const look = group.rank === "loose" ? "loose" : "storage";
  return (
    <li
      data-part="group"
      data-rank={group.rank}
      className="flex min-w-0 flex-col items-start"
    >
      {size === "large" ? (
        // The group's name and what it is made as, once, over its drives. Two lines always (the
        // second empty without a term), so every group's drives stand on one line.
        <span
          data-part="group-head"
          className="mb-3 flex max-w-full flex-col ps-1 @max-[32rem]/nasfront:mb-2"
        >
          <span
            data-part="group-name"
            className={cn(
              "text-body whitespace-nowrap @max-[32rem]/nasfront:text-sm @max-[32rem]/nasfront:whitespace-normal",
              look === "loose"
                ? "font-normal text-muted-foreground"
                : "font-semibold text-foreground",
            )}
          >
            {group.name}
          </span>
          <span
            data-part="group-tech"
            className="min-h-lh text-caption whitespace-nowrap text-muted-foreground @max-[32rem]/nasfront:whitespace-normal"
          >
            {group.tech}
          </span>
        </span>
      ) : null}
      <ol data-part="drives" className={drivesVariants({ look, size })}>
        {group.drives.map((drive, i) => (
          <Drive
            key={drive.id}
            drive={drive}
            index={first + i}
            size={size}
            look={look}
            outline={outline}
          />
        ))}
      </ol>
    </li>
  );
}

interface NasFrontProps extends Omit<
  React.ComponentProps<"figure">,
  "children" | "aria-label" | "role"
> {
  /** The drives in their groups and order, from `nasFrontGroups`. */
  groups: readonly NasFrontGroup[];
  /**
   * `large`: the welcome's drawing, with each group's name and each drive's words. `small`: beside a
   * later answer, the drives, their bases and their device names only, read as one picture.
   */
  size?: NasFrontSize;
  /**
   * The drawing's accessible name. Large: "The disks in nas and their file systems". Small, where
   * the drawing is one image, it says what the bases show: "The disks in nas: not checked since you
   * signed in".
   */
  label: string;
  /** Assemble on this render (a first visit, or Show me around): the drives rise onto their bases. */
  assemble?: boolean;
  /**
   * Whether the disks' health was read: false draws each base dashed in the Unknown stroke, true in
   * the drawing's own line. Left out, no health is drawn (the welcome's large drawing).
   */
  checked?: boolean;
  /** With `checked`: the result arrived while the page was open, so each base joins up once. */
  landed?: boolean;
}

/**
 * The NAS's drives, each drawn as its form, grouped by the storage they make: a shared base and, large,
 * the group's name over it; the drives in no storage apart, each on its own. The large drawing is a
 * figure whose words are lists (the pictures are hidden); the small one is a single image named by
 * `label`.
 */
function NasFront({
  groups,
  size = "large",
  label,
  assemble = false,
  checked,
  landed = false,
  className,
  ...props
}: NasFrontProps) {
  const small = size === "small";
  const outline: NasFrontOutline =
    checked === undefined
      ? "solid"
      : !checked
        ? "unknown"
        : landed
          ? "landing"
          : "solid";
  // Each group's first drive's place among all the drives, so the assembly runs left to right.
  const firsts: number[] = [];
  let count = 0;
  for (const group of groups) {
    firsts.push(count);
    count += group.drives.length;
  }
  return (
    <figure
      data-slot="nas-front"
      data-size={size}
      data-assemble={assemble ? "full" : undefined}
      data-checked={checked === undefined ? undefined : String(checked)}
      data-landed={outline === "landing" || undefined}
      aria-label={label}
      role={small ? "img" : undefined}
      className={cn(rootVariants({ size }), className)}
      {...props}
    >
      <ol
        data-part="groups"
        aria-hidden={small || undefined}
        className={groupsVariants({ size })}
      >
        {groups.map((group, i) => (
          <Group
            key={group.id}
            group={group}
            first={firsts[i] ?? 0}
            size={size}
            outline={outline}
          />
        ))}
      </ol>
    </figure>
  );
}

export { NasFront };
export type { NasFrontProps, NasFrontSize };
