// SPDX-License-Identifier: GPL-3.0-or-later
// The sign-in card with a hard disk's cues (owner, 2026-12-20: "give the component some Hard Disk
// Drive design cues, just to give it some character"; "the original design still holds, just add HDD
// cues without being tacky"): no frame round it, but a screw in each corner, the SATA connector at its
// lower edge (the data and the power plug, each keyed, with their pins), and the activity light beside
// it, which blinks once for each key typed, as a disk's light does when it writes. The cues are small
// and in the picture's faint ink, so the form leads. Decorative: everything but the content is
// `aria-hidden`. The blink is an event (foundation 7.2) and is still under reduced motion.
//
// While the interface loads (slice 16, the loading screen on the same stage), the card is `busy`: the
// light blinks on and off as a disk's does while it reads, for as long as the loading lasts (a state,
// so it loops), and stops when the screen goes. Under reduced motion it is lit, steady.
import { cn } from "@atrium-ui/react-ui-components";
import type { CSSProperties, ReactNode, Ref } from "react";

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
  busy = false,
  onInput,
  className,
  style,
  ref,
  children,
}: {
  /** Counts the keys typed in the card: each new value blinks the activity light once. */
  activity: number;
  /** The interface is loading: the light blinks in a loop (lit and still under reduced motion). */
  busy?: boolean;
  /** Called on each key typed in the card. */
  onInput?: () => void;
  /** For the card's own size: the loading screen keeps the sign-in card's height. */
  className?: string;
  /** Geometry only, through the CSSOM (UI-1): the card's height carried over from sign-in. */
  style?: CSSProperties;
  ref?: Ref<HTMLDivElement>;
  children: ReactNode;
}) {
  return (
    <div
      data-slot="sign-in-card"
      className={cn(
        "relative flex w-full flex-col gap-6 rounded-card border border-border bg-surface px-6 pt-8 pb-12 shadow-raised sm:px-8",
        className,
      )}
      ref={ref}
      style={style}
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
          data-busy={busy ? "" : undefined}
          className={cn(
            "size-2 rounded-full border border-art-line bg-art-metal-shade",
            busy && "motion-reduce:bg-brand in-data-[motion=reduced]:bg-brand",
          )}
        />
      </div>
      {children}
    </div>
  );
}
