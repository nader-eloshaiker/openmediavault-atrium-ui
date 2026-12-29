// SPDX-License-Identifier: GPL-3.0-or-later
import * as React from "react";
import { cn } from "../../utils";
import { durationAt } from "../motion/motion-tokens";
import { reducedMotionAt, useReducedMotion } from "../motion/reduced-motion";

/*
 * A big figure counting up to its value when it is first shown (owner, 2026-12-29; visual foundation
 * 7.2, "Count-up"): from `from` (0) to the value over --duration-glide on an ease-out, each frame
 * formatted with the caller's formatter, so units and the locale's digits stay as they will end.
 * An event, so it plays once, on the first show: a later value (a poll, a refetch) is shown at once,
 * and a live figure never keeps rolling. Nothing is written into markup (UI-1): React state and
 * requestAnimationFrame only.
 *
 * Assistive technology reads the final value only: the counting text is hidden from it, the final
 * value stands beside it in visually hidden text, and nothing is a live region. A copy of the final
 * text, invisible, holds the figure's width, so the words beside it do not move while it counts.
 * Under reduced motion (the system's, the "Animations" preference or a reduced scope) the value is
 * shown at once.
 */

interface CountUpProps extends Omit<React.ComponentProps<"span">, "children"> {
  /** The figure's value. */
  value: number;
  /**
   * Formats a number for display: the value's unit and the locale's digits ("1.4 TiB", "135").
   * Called for every frame with the number reached so far, and for the final value. By default, the
   * locale's digits with as many decimals as `value` has (at most three).
   */
  format?: (value: number) => string;
  /** Where the count starts, on the first show. 0 by default. */
  from?: number;
}

function decimalsOf(value: number): number {
  const text = String(value);
  const point = text.indexOf(".");
  return point < 0 || text.includes("e")
    ? 0
    : Math.min(3, text.length - point - 1);
}

function defaultFormatFor(value: number): (n: number) => string {
  const digits = decimalsOf(value);
  const formatter = new Intl.NumberFormat(undefined, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
  return (n) => formatter.format(n);
}

/** Ease-out: fast at first, slowing into the value. */
const easeOut = (k: number) => 1 - (1 - k) ** 3;

/**
 * A figure that counts up to `value` the first time it is shown, then follows it without moving.
 * Give it the figure's type step and colour with `className`; it renders a `span`.
 */
function CountUp({
  value,
  format,
  from = 0,
  className,
  ref,
  ...props
}: CountUpProps) {
  const reduced = useReducedMotion();
  const ownRef = React.useRef<HTMLSpanElement | null>(null);
  const [shown, setShown] = React.useState(() => (reduced ? value : from));
  // The value the first show counts to, and whether it is over: once it is, every value is shown
  // at once.
  const targetRef = React.useRef<number | null>(null);
  const settledRef = React.useRef(false);
  const fromRef = React.useRef(from);

  React.useEffect(() => {
    const element = ownRef.current;
    const later =
      settledRef.current ||
      (targetRef.current !== null && targetRef.current !== value);
    const ms =
      reduced || reducedMotionAt(element)
        ? 0
        : durationAt(element, "--duration-glide");
    if (later || ms === 0 || fromRef.current === value) {
      settledRef.current = true;
      setShown(value);
      return undefined;
    }
    // The first show. Set again when an effect runs twice (React's strict mode), so it starts over
    // rather than being taken for a later value.
    targetRef.current = value;
    const start = fromRef.current;
    let began: number | null = null;
    let frame = 0;
    const step = (now: number) => {
      began ??= now;
      const k = Math.min(1, (now - began) / ms);
      if (k >= 1) {
        settledRef.current = true;
        setShown(value);
        return;
      }
      setShown(start + (value - start) * easeOut(k));
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [value, reduced]);

  const text = format ?? defaultFormatFor(value);
  const finalText = text(value);
  // Under reduced motion the value is shown in the same render, not one effect later.
  const shownText = reduced ? finalText : text(shown);
  return (
    <span
      ref={(node) => {
        ownRef.current = node;
        if (typeof ref === "function") {
          ref(node);
        } else if (ref) {
          ref.current = node;
        }
      }}
      data-slot="count-up"
      className={cn("inline-grid tabular-nums", className)}
      {...props}
    >
      <span aria-hidden="true" className="invisible col-start-1 row-start-1">
        {finalText}
      </span>
      <span
        aria-hidden="true"
        data-slot="count-up-shown"
        className="col-start-1 row-start-1"
      >
        {shownText}
      </span>
      <span className="sr-only">{finalText}</span>
    </span>
  );
}

export { CountUp };
export type { CountUpProps };
