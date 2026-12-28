// SPDX-License-Identifier: GPL-3.0-or-later
// When a container's blocks enter (owner, 2026-12-29): the `data-entering` that css-ui-style
// `src/page-enter.css` keys the entrance on, set once per opening. Used by `Page` and `Entrance`.
import * as React from "react";
import { useReducedMotion } from "../motion/reduced-motion";

/**
 * How long a container wears `data-entering`, in ms: the last staggered block (7 steps of
 * --motion-stagger late, --duration-enter long) ends by about 600ms; the rest is slack for a busy
 * machine. After it nothing can play again, also when a browser starts animations again for an
 * element that comes back into rendering.
 */
const ENTRANCE_MS = 1000;

/**
 * Whether a container's blocks are entering now: true from the first render (so the first frame is
 * already the entrance's start) until ENTRANCE_MS later, again from a render with a new `opening`,
 * and never under reduced motion.
 */
function useEntrance(opening?: React.Key | null): boolean {
  const reduced = useReducedMotion();
  const [state, setState] = React.useState({ opening, entering: true });
  if (!Object.is(state.opening, opening)) {
    setState({ opening, entering: true });
  }
  const { entering } = state;
  React.useEffect(() => {
    if (!entering) {
      return undefined;
    }
    const timer = setTimeout(() => {
      setState((current) => ({ ...current, entering: false }));
    }, ENTRANCE_MS);
    return () => clearTimeout(timer);
  }, [entering, state.opening]);
  return entering && !reduced;
}

export { ENTRANCE_MS, useEntrance };
