// SPDX-License-Identifier: GPL-3.0-or-later
// The loading screen's state for the page's life (slice 16): a small external store round the pure
// reducer in bootSteps.ts, as the session store is. In memory only, never persisted (UI-6, UI-13):
// it holds the steps heard so far and the NAS's host name, nothing else. One instance for the page:
// main.tsx starts it on load, the sign-in page starts it again after a sign-in, and the loading screen
// (components/organisms/BootScreen.tsx, in its own root) shows it until it is done.
import {
  BOOT_DONE,
  bootReducer,
  type BootEvent,
  type BootState,
} from "./bootSteps.ts";

export interface BootProgress {
  getState(): BootState;
  dispatch(event: BootEvent): void;
  subscribe(listener: () => void): () => void;
  /** A loading screen shows this store (main.tsx mounts one); undone by the function returned. */
  attach(): () => void;
  /** Whether a loading screen shows this store: a sign-in begins it only then. */
  isAttached(): boolean;
}

export function createBootProgress(
  initial: BootState = BOOT_DONE,
): BootProgress {
  let state = initial;
  const listeners = new Set<() => void>();
  let screens = 0;
  return {
    getState: () => state,
    dispatch(event) {
      const next = bootReducer(state, event);
      if (next !== state) {
        state = next;
        for (const listener of [...listeners]) {
          listener();
        }
      }
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    attach() {
      screens += 1;
      let attached = true;
      return () => {
        if (attached) {
          attached = false;
          screens -= 1;
        }
      };
    },
    isAttached: () => screens > 0,
  };
}

/** The page's one loading screen. */
export const bootProgress = createBootProgress();
