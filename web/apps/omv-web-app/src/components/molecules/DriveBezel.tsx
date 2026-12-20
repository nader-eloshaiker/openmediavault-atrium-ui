// SPDX-License-Identifier: GPL-3.0-or-later
// The sign-in card's frame, drawn as a hard disk's casing (owner, 2026-12-20: "give the component some
// Hard Disk Drive design cues, just to give it some character"): brushed metal round the card, a screw
// at each corner, the SATA connector on its lower edge (the data and the power plug, each keyed, with
// their pins), and the activity light beside it, which blinks once for each key typed, as a disk's
// light does when it writes. Decorative: everything but the card is `aria-hidden`. The blink is an
// event (foundation 7.2) and is still under reduced motion (open-disk.css).
import type { ReactNode } from "react";

/** The pins of one plug, as ticks along it. */
function Pins({ x, count }: { x: number; count: number }) {
  return Array.from({ length: count }, (_, i) => (
    <rect
      key={i}
      x={x + 3 + i * 3}
      y={4.5}
      width={1.2}
      height={3}
      rx={0.4}
      className="fill-art-line"
    />
  ));
}

/** The SATA connector: the 7-pin data plug and the 15-pin power plug, each with its L-shaped key. */
function SataConnector() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 80 12"
      className="h-3 w-20"
      fill="none"
      strokeWidth={1}
    >
      <path
        d="M1 2.5 h26 v7 h-23 v-2.5 h-3 Z"
        className="fill-art-metal-shade stroke-art-line"
      />
      <Pins x={2} count={7} />
      <path
        d="M31 2.5 h48 v7 h-45 v-2.5 h-3 Z"
        className="fill-art-metal-shade stroke-art-line"
      />
      <Pins x={32} count={15} />
    </svg>
  );
}

function Screw({ className }: { className: string }) {
  return (
    <span
      aria-hidden="true"
      className={`absolute grid size-2 place-items-center rounded-full border border-art-line bg-art-metal-shade ${className}`}
    >
      <span className="h-px w-1 bg-art-line" />
    </span>
  );
}

export function DriveBezel({
  activity,
  children,
}: {
  /** Counts the keys typed in the card: each new value blinks the activity light once. */
  activity: number;
  children: ReactNode;
}) {
  return (
    <div
      data-slot="sign-in-bezel"
      className="relative w-full rounded-[var(--radius-squircle-lg)] border border-art-line/40 bg-art-metal px-2.5 pt-2.5 pb-7 shadow-raised"
    >
      <Screw className="start-8 top-[0.0625rem]" />
      <Screw className="end-8 top-[0.0625rem]" />
      <Screw className="start-5 bottom-2.5" />
      <Screw className="end-5 bottom-2.5" />
      <div
        aria-hidden="true"
        className="absolute inset-x-0 bottom-1.5 flex items-center justify-center gap-3"
      >
        <SataConnector />
        {/* Remounted with each key, so its blink plays once per key. */}
        <span
          key={activity}
          data-slot="drive-led"
          data-active={activity > 0 ? "" : undefined}
          className="size-2 rounded-full border border-art-line bg-art-metal-shade"
        />
      </div>
      {children}
    </div>
  );
}
