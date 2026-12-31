// SPDX-License-Identifier: GPL-3.0-or-later
import { Button as BaseButton } from "@base-ui/react/button";
import { cva } from "class-variance-authority";
import * as React from "react";
import { cn } from "../../utils";
import { animateElement, curveAt, durationAt } from "../motion/motion-tokens";
import { reducedMotionAt } from "../motion/reduced-motion";

/**
 * Where the NAS's upkeep stands: updates wait, they install, a restart is needed after them, the NAS
 * restarts. Nothing to do is no stage: the chip is not drawn.
 */
export type UpkeepStage = "updates" | "installing" | "restart" | "restarting";

const chipClass = cva(
  "relative inline-flex h-control-sm shrink-0 items-center gap-1 overflow-hidden rounded-full border px-1.5 text-sm font-semibold select-none " +
    "transition-[background-color,border-color,color] duration-base [&_svg]:shrink-0 md:gap-1.5 md:px-2.5",
  {
    variants: {
      tone: {
        // Something to do (updates, a restart): the warning family, as the Updates and Power pages
        // say it. Its label on its wash clears 4.5:1, its stroke 3:1 (the colour audit's pairs).
        attention:
          "border-warning-stroke bg-warning-wash text-warning-label hover:border-warning-label",
        // Work in progress: a plain chip with the progress track along its foot.
        working:
          "border-border-control bg-transparent text-foreground hover:bg-muted-strong",
      },
    },
    defaultVariants: { tone: "attention" },
  },
);

interface UpkeepChipProps extends Omit<
  React.ComponentProps<typeof BaseButton>,
  "children" | "aria-label"
> {
  /** Where the upkeep stands, or null when there is nothing to do (the chip leaves). */
  stage: UpkeepStage | null;
  /**
   * The accessible name, starting with what the chip shows (WCAG 2.5.3): "3 updates, 1 for
   * security", "Restart needed".
   */
  label: string;
  /** The words beside the mark from 768px: "3 updates · 1 security", "Installing". */
  word: React.ReactNode;
  /** What stands for the words under 768px, if anything: the count of updates. */
  short?: React.ReactNode;
  /** At least one waiting update is a security update: the parcel wears the seal. */
  sealed?: boolean;
  /** How far the install has come, 0 to 1, while the stage is "installing". */
  progress?: number;
  /**
   * A new value plays the parcel's arrival (it drops in, lands, and the seal stamps on); null plays
   * nothing. The caller passes the count when it rises, so a page change never plays it again.
   */
  arrival?: number | null;
}

interface Shown {
  stage: UpkeepStage;
  label: string;
  word: React.ReactNode;
  short?: React.ReactNode;
  sealed: boolean;
  progress: number;
}

/** Plays `frames` on the element unless motion is reduced around it; returns the animation. */
function play(
  root: Element | null,
  part: string,
  frames: Keyframe[],
  options: KeyframeAnimationOptions,
): Animation | null {
  if (!root || reducedMotionAt(root)) {
    return null;
  }
  const element =
    part === "" ? root : root.querySelector(`[data-part="${part}"]`);
  if (!element) {
    return null;
  }
  return animateElement(element, frames, options);
}

/**
 * The top bar's upkeep chip: the NAS's updates and the restart after them, told as a parcel
 * delivery. Each step plays once as it happens and only real work loops (foundation 7.2):
 *
 * - updates arrive: the parcel drops into the chip and lands with a squash, the count pops; a
 *   security update stamps a seal onto it;
 * - installing: the lid opens, the parcel rocks while it is unpacked, and a track along the chip's
 *   foot fills with the install's progress;
 * - done: the parcel folds flat and the chip slides out; there is nothing to dismiss;
 * - restart needed: the power mark draws its arc; restarting: the arc turns until the NAS is back.
 *
 * Native only: the Web Animations API with the motion tokens' durations and curves, so nothing is
 * inserted at run time (UI-1). Under reduced motion nothing moves: each stage changes at once, and
 * the words say it all. It is a button: the app opens the upkeep panel with it.
 */
function UpkeepChip({
  stage,
  label,
  word,
  short,
  sealed = false,
  progress = 0,
  arrival = null,
  className,
  ref,
  ...props
}: UpkeepChipProps) {
  const rootRef = React.useRef<HTMLElement | null>(null);
  const current: Shown | null =
    stage === null
      ? null
      : { stage, label, word, short, sealed, progress: clamp(progress) };
  // While the chip leaves, it keeps showing what it last showed: kept from the last render with a
  // stage, updated as the render goes (React's "adjust state while rendering").
  const [kept, setKept] = React.useState<Shown | null>(current);
  if (
    current !== null &&
    (kept === null ||
      kept.stage !== current.stage ||
      kept.label !== current.label ||
      kept.sealed !== current.sealed ||
      kept.progress !== current.progress)
  ) {
    setKept(current);
  }
  const shown = current ?? kept;
  const leavingRef = React.useRef<Animation | null>(null);
  const hasKept = kept !== null;

  React.useEffect(() => {
    if (stage !== null) {
      leavingRef.current?.cancel();
      leavingRef.current = null;
      return;
    }
    if (!hasKept) {
      return;
    }
    const root = rootRef.current;
    const glide = durationAt(root, "--duration-glide");
    // The empty box folds flat, then the chip slides out to the end of the bar.
    play(
      root,
      "parcel",
      [
        { transform: "scaleY(1)" },
        { transform: "scaleY(0.12) scaleX(1.2)", offset: 0.55 },
        { transform: "scaleY(0.12) scaleX(1.2)" },
      ],
      {
        duration: glide,
        easing: curveAt(root, "--ease-standard"),
        fill: "forwards",
      },
    );
    const out = play(
      root,
      "",
      [
        { transform: "translateX(0)", opacity: 1 },
        { transform: "translateX(0)", opacity: 1, offset: 0.45 },
        { transform: "translateX(14px) scale(0.92)", opacity: 0 },
      ],
      {
        duration: glide,
        easing: curveAt(root, "--ease-exit"),
        fill: "forwards",
      },
    );
    leavingRef.current = out;
    let live = true;
    // With no motion (reduced, or no Web Animations API) it is gone at once.
    void (out === null ? Promise.resolve() : out.finished)
      .then(() => {
        if (live) {
          setKept(null);
        }
      })
      .catch(() => {
        // Cancelled: a new stage came in while it left.
      });
    return () => {
      live = false;
    };
  }, [stage, hasKept]);

  // The parcel's arrival, when the caller says it arrived. Right after the chip mounts (sign-in, a
  // reload) the page is still coming in, so the arrival waits for it to settle and is seen.
  const lastArrivalRef = React.useRef<number | null>(null);
  const mountedAtRef = React.useRef<number | null>(null);
  React.useEffect(() => {
    mountedAtRef.current = performance.now();
  }, []);
  React.useEffect(() => {
    if (arrival === null || arrival === lastArrivalRef.current) {
      return;
    }
    lastArrivalRef.current = arrival;
    const root = rootRef.current;
    const spring = durationAt(root, "--duration-spring");
    const drop = Math.round(spring * 1.6);
    const settle = durationAt(root, "--duration-slow") * 2;
    const delay =
      mountedAtRef.current !== null &&
      performance.now() - mountedAtRef.current < settle
        ? settle
        : 0;
    play(
      root,
      "",
      [
        { transform: "scale(0.9)", opacity: 0 },
        { transform: "scale(1)", opacity: 1 },
      ],
      {
        duration: durationAt(root, "--duration-base"),
        delay,
        easing: curveAt(root, "--ease-enter"),
        fill: "backwards",
      },
    );
    play(
      root,
      "parcel",
      [
        { transform: "translateY(-15px) scale(0.85)", opacity: 0 },
        { transform: "translateY(0) scale(0.85)", opacity: 1, offset: 0.48 },
        { transform: "translateY(1px) scale(1.14, 0.8)", offset: 0.62 },
        { transform: "translateY(-2px) scale(0.96, 1.05)", offset: 0.8 },
        { transform: "translateY(0) scale(1)" },
      ],
      {
        duration: drop,
        delay,
        easing: curveAt(root, "--ease-standard"),
        fill: "backwards",
      },
    );
    play(
      root,
      "count",
      [
        { transform: "translateY(5px)", opacity: 0 },
        { transform: "translateY(5px)", opacity: 0, offset: 0.45 },
        { transform: "translateY(0)", opacity: 1 },
      ],
      {
        duration: drop,
        delay,
        easing: curveAt(root, "--ease-enter"),
        fill: "backwards",
      },
    );
    // The seal stamps on once the parcel has landed: in large and turned, down with a thunk.
    play(
      root,
      "seal",
      [
        { transform: "scale(2.2) rotate(-24deg)", opacity: 0 },
        { transform: "scale(2.2) rotate(-24deg)", opacity: 0, offset: 0.7 },
        { transform: "scale(0.86) rotate(0deg)", opacity: 1, offset: 0.88 },
        { transform: "scale(1) rotate(0deg)", opacity: 1 },
      ],
      {
        duration: drop + durationAt(root, "--duration-base"),
        delay,
        easing: curveAt(root, "--ease-standard"),
        fill: "backwards",
      },
    );
  }, [arrival]);

  // A change of stage: the lid opens and the parcel rocks while installing; the power mark draws its
  // arc when a restart is needed, and turns it while the NAS restarts.
  const shownStage = shown?.stage ?? null;
  const previousStageRef = React.useRef<UpkeepStage | null>(shownStage);
  React.useEffect(() => {
    const root = rootRef.current;
    const loops: (Animation | null)[] = [];
    const before = previousStageRef.current;
    previousStageRef.current = shownStage;
    if (shownStage === "installing") {
      play(
        root,
        "lid",
        [
          { transform: "translate(0, 0) rotate(0deg)" },
          { transform: "translate(-1px, -2.5px) rotate(-26deg)" },
        ],
        {
          duration: durationAt(root, "--duration-slow"),
          easing: curveAt(root, "--ease-settle"),
          fill: "forwards",
        },
      );
      loops.push(
        play(
          root,
          "parcel",
          [
            { transform: "rotate(0deg)" },
            { transform: "rotate(-6deg)", offset: 0.25 },
            { transform: "rotate(0deg)", offset: 0.5 },
            { transform: "rotate(6deg)", offset: 0.75 },
            { transform: "rotate(0deg)" },
          ],
          {
            duration: 1400,
            delay: durationAt(root, "--duration-slow"),
            iterations: Number.POSITIVE_INFINITY,
            easing: "ease-in-out",
          },
        ),
      );
    } else if (shownStage === "restart" || shownStage === "restarting") {
      const glide = durationAt(root, "--duration-glide");
      // Straight after the install, the unpacked box first lies folded flat, then the power mark
      // rises out of it: the stem stands up and the arc draws round it.
      const unfold = before === "installing" ? Math.round(glide * 0.5) : 0;
      if (unfold > 0) {
        play(
          root,
          "flat",
          [
            { transform: "scaleX(1)", opacity: 1 },
            { transform: "scaleX(1)", opacity: 1, offset: 0.45 },
            { transform: "scaleX(0.15)", opacity: 0 },
          ],
          {
            duration: unfold * 2,
            easing: curveAt(root, "--ease-standard"),
          },
        );
      }
      play(root, "arc", [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], {
        duration: glide,
        delay: unfold,
        easing: curveAt(root, "--ease-enter"),
        fill: "backwards",
      });
      play(
        root,
        "stem",
        [
          {
            transform: unfold > 0 ? "translateY(6px)" : "translateY(-4px)",
            opacity: 0,
          },
          { transform: "translateY(0)", opacity: 1 },
        ],
        {
          duration: durationAt(root, "--duration-slow"),
          delay: unfold > 0 ? unfold : durationAt(root, "--duration-base"),
          easing: curveAt(root, "--ease-settle"),
          fill: "backwards",
        },
      );
      if (shownStage === "restarting") {
        loops.push(
          play(
            root,
            "power",
            [{ transform: "rotate(0deg)" }, { transform: "rotate(360deg)" }],
            {
              duration: 1600,
              iterations: Number.POSITIVE_INFINITY,
              easing: "linear",
            },
          ),
        );
      }
    }
    return () => {
      for (const loop of loops) {
        loop?.cancel();
      }
    };
  }, [shownStage]);

  const setRef = React.useCallback(
    (element: HTMLElement | null) => {
      rootRef.current = element;
      if (typeof ref === "function") {
        ref(element);
      } else if (ref) {
        ref.current = element;
      }
    },
    [ref],
  );

  if (shown === null) {
    return null;
  }
  const working = shown.stage === "installing" || shown.stage === "restarting";
  return (
    <BaseButton
      ref={setRef}
      data-slot="upkeep-chip"
      data-stage={shown.stage}
      aria-label={shown.label}
      className={cn(
        chipClass({ tone: working ? "working" : "attention" }),
        className,
      )}
      {...props}
    >
      {shown.stage === "restart" || shown.stage === "restarting" ? (
        <PowerMark />
      ) : (
        <ParcelMark sealed={shown.sealed} />
      )}
      {/* The spaces are not drawn (the chip is a flex row); they keep the parts apart in its text,
          so its accessible name starts with what it shows (WCAG 2.5.3). */}
      {shown.short === undefined ? null : (
        <span
          aria-hidden="true"
          data-part="count"
          className="tabular-nums md:hidden"
        >
          {shown.short}
        </span>
      )}{" "}
      <span
        aria-hidden="true"
        data-part={shown.short === undefined ? "count" : undefined}
        className="hidden tabular-nums md:inline"
      >
        {shown.word}
      </span>
      {shown.stage === "installing" ? (
        <span
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-0.75 bg-usage-empty"
        >
          <span
            data-slot="upkeep-progress"
            className="block h-full origin-left bg-usage transition-transform duration-glide ease-standard"
            style={{ transform: `scaleX(${shown.progress.toFixed(3)})` }}
          />
        </span>
      ) : null}
    </BaseButton>
  );
}

function clamp(n: number): number {
  return Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0;
}

/**
 * The parcel: a box with its lid and tape, and the security seal (a shield) on its corner when one of
 * the updates is a security update. Decorative: the chip's words say it. Its parts are named for the
 * motion (`parcel`, `lid`, `seal`).
 */
function ParcelMark({ sealed }: { sealed: boolean }) {
  return (
    <svg
      aria-hidden="true"
      width="18"
      height="18"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinejoin="round"
      className="overflow-visible"
    >
      <g data-part="parcel" className="origin-bottom [transform-box:fill-box]">
        <path d="M3.5 8.5h13v8a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1z" />
        <path d="M10 8.5v9" strokeDasharray="1.6 1.4" />
        <g
          data-part="lid"
          className="origin-bottom-left [transform-box:fill-box]"
        >
          <path d="M2.5 5.5a1 1 0 0 1 1-1h13a1 1 0 0 1 1 1v3h-15z" />
          <path d="M10 4.5v4" />
        </g>
      </g>
      {sealed ? (
        <g data-part="seal" className="origin-center [transform-box:fill-box]">
          <path
            d="M15.5 11.2l3 1.1v2.4c0 1.9-1.3 3-3 3.6-1.7-.6-3-1.7-3-3.6v-2.4z"
            className="fill-current"
          />
          <path
            d="M14.2 14.6l1 1 1.7-1.9"
            className="stroke-page"
            strokeWidth="1.2"
          />
        </g>
      ) : null}
    </svg>
  );
}

/** The power mark: its arc drawn on a path of length 1 so the motion can draw it in. */
function PowerMark() {
  return (
    <svg
      aria-hidden="true"
      width="18"
      height="18"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
    >
      {/* It turns round the circle's own centre (10, 11), not its box's: the gap at the top makes
          the box sit lower than the circle. */}
      <g
        data-part="power"
        className="origin-[10px_11px] [transform-box:view-box]"
      >
        <path
          data-part="arc"
          d="M6.2 6.36a6 6 0 1 0 7.6 0"
          pathLength={1}
          strokeDasharray="1"
        />
      </g>
      <path data-part="stem" d="M10 3.5v6" />
      {/* The folded box, seen only as the mark takes over from the parcel after an install. */}
      <rect
        data-part="flat"
        x="3"
        y="15"
        width="14"
        height="2.2"
        rx="1"
        fill="currentColor"
        stroke="none"
        opacity="0"
        className="origin-center [transform-box:fill-box]"
      />
    </svg>
  );
}

export { UpkeepChip };
export type { UpkeepChipProps };
