// SPDX-License-Identifier: GPL-3.0-or-later
// True once `ms` has passed with no pointer, key or text input on the page; any input makes it false again
// and starts the wait over. Off (`enabled` false) it is false and no timer runs. The timer and the
// listeners end when the component that asked leaves the page.
import { useEffect, useState } from "react";

/** The inputs that count as someone at the page; `input` also catches a password manager's fill. */
export const IDLE_INPUTS = [
  "input",
  "pointerdown",
  "pointermove",
  "keydown",
  "wheel",
  "touchstart",
] as const;

export function useIdle(ms: number, enabled: boolean): boolean {
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    if (!enabled) {
      return undefined;
    }
    let timer = window.setTimeout(() => {
      setIdle(true);
    }, ms);
    const wake = () => {
      window.clearTimeout(timer);
      setIdle(false);
      timer = window.setTimeout(() => {
        setIdle(true);
      }, ms);
    };
    for (const name of IDLE_INPUTS) {
      window.addEventListener(name, wake, { capture: true, passive: true });
    }
    return () => {
      window.clearTimeout(timer);
      for (const name of IDLE_INPUTS) {
        window.removeEventListener(name, wake, { capture: true });
      }
      setIdle(false);
    };
  }, [ms, enabled]);
  return enabled && idle;
}
