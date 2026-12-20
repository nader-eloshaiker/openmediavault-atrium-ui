// SPDX-License-Identifier: GPL-3.0-or-later
// The rain behind the sign-in page (owner, 2026-12-19), after the stock sign-in's easter egg: after 30
// seconds with no pointer or key input, columns of falling characters in Racing blue and the pending gold fill
// the space behind the picture and the card. Any input clears it and starts the wait over. Never under
// reduced motion (the system's or the "Animations" preference). Nothing runs once the page is left.
//
// A <canvas> behind everything in its box: the card and the picture stand on it opaque, so no text is
// drawn over. The inks are read from the theme's tokens when the rain starts; the size is set through
// the canvas API, never a style attribute (UI-1). Decorative: `aria-hidden`.
import { useEffect, useRef } from "react";
import { useIdle } from "../../hooks/useIdle.ts";
import { useReducedMotion } from "../../hooks/useMotionPreference.ts";
import {
  createRain,
  rainCells,
  stepRain,
  type RainState,
} from "../../signIn/rain.ts";

/** How long the page waits with no input before the rain starts. */
export const RAIN_IDLE_MS = 30_000;
/** One row of fall, as in the stock rain. */
const STEP_MS = 75;
/** The strongest a character is drawn, at a column's head. */
const HEAD_ALPHA = 0.85;

export function SignInRain() {
  const reduced = useReducedMotion();
  const raining = useIdle(RAIN_IDLE_MS, !reduced);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = raining ? canvas?.getContext("2d") : null;
    if (!canvas || !context) {
      return undefined;
    }
    const styles = getComputedStyle(canvas);
    const inks = [
      styles.getPropertyValue("--theme-brand").trim(),
      styles.getPropertyValue("--theme-pending-stroke").trim(),
    ] as const;
    const fontSize = Number.parseFloat(styles.fontSize) || 14;
    const font = `${String(fontSize)}px ${styles.fontFamily}`;
    const tile = fontSize + 4;
    let state: RainState = { columns: [], rows: 0 };

    const fit = () => {
      const ratio = window.devicePixelRatio || 1;
      const { clientWidth: width, clientHeight: height } = canvas;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      state = createRain(
        Math.ceil(width / tile),
        Math.ceil(height / tile),
        Math.random,
      );
    };

    const draw = () => {
      state = stepRain(state, Math.random);
      context.clearRect(0, 0, canvas.width, canvas.height);
      context.font = font;
      context.textBaseline = "top";
      for (const cell of rainCells(state)) {
        context.globalAlpha = cell.alpha * HEAD_ALPHA;
        context.fillStyle = inks[cell.tone];
        context.fillText(cell.glyph, cell.column * tile, cell.row * tile);
      }
    };

    fit();
    const timer = window.setInterval(draw, STEP_MS);
    window.addEventListener("resize", fit);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("resize", fit);
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.clearRect(0, 0, canvas.width, canvas.height);
    };
  }, [raining]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-slot="sign-in-rain"
      data-raining={raining ? "" : undefined}
      className="pointer-events-none absolute inset-0 -z-10 size-full font-mono text-sm"
    />
  );
}
