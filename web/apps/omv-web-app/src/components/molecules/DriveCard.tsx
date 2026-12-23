// SPDX-License-Identifier: GPL-3.0-or-later
// The sign-in card with a hard disk's cues (owner, 2026-12-20: "give the component some Hard Disk
// Drive design cues, just to give it some character"; "the original design still holds, just add HDD
// cues without being tacky"): no frame round it, but a screw in each corner, the SATA connector at its
// lower edge (the data and the power plug, each keyed, with their pins), and the activity light beside
// it, which blinks once for each key typed, as a disk's light does when it writes. The cues are small
// and in the picture's faint ink, so the form leads. Decorative: everything but the content is
// `aria-hidden`. The blink is an event (foundation 7.2) and is still under reduced motion.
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
      className={`absolute grid size-2.5 place-items-center rounded-full border border-art-line/70 ${className}`}
    >
      <span className="h-px w-1.5 bg-art-line/70" />
    </span>
  );
}

export function DriveCard({
  activity,
  onInput,
  children,
}: {
  /** Counts the keys typed in the card: each new value blinks the activity light once. */
  activity: number;
  /** Called on each key typed in the card. */
  onInput?: () => void;
  children: ReactNode;
}) {
  return (
    <div
      data-slot="sign-in-card"
      className="relative flex w-full flex-col gap-6 rounded-card border border-border bg-surface px-6 pt-8 pb-12 shadow-raised sm:px-8"
      onInput={onInput}
    >
      <Screw className="start-3 top-3" />
      <Screw className="end-3 top-3" />
      <Screw className="start-3 bottom-3" />
      <Screw className="end-3 bottom-3" />
      <div
        aria-hidden="true"
        className="absolute inset-x-0 bottom-3 flex items-center justify-center gap-2.5 opacity-80"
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
