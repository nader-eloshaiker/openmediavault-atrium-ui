// SPDX-License-Identifier: GPL-3.0-or-later
// What the loading screen hears from the running interface (slice 16): the steps of bootSteps.ts,
// each from a real event, never from a clock.
// - session: on load, the probe's answer (bootApp has it before the app renders); after a sign-in,
//   the login's reply (the sign-in page begins the screen with it heard).
// - system: System.getInformation in the query cache (the probe's read, or the shell's own read
//   after a sign-in); its host name is the NAS's name on the card.
// - page: the router has rendered the page the interface opens on, and every read in flight has
//   settled. One animation frame after the render, so the page's own reads have started.
// With no session on load, the sign-in page takes over as soon as the router has drawn it. Once the
// page is drawn the screen waits for its reads for PAGE_WAIT_MS at most: long enough for the reads of
// a real NAS (a disk list with sleeping disks takes seconds), so the screen fades into a page that is
// ready, not into skeleton rows (owner, 2026-12-24); a read slower still then shows in the page's own
// loading state, never behind a screen that does not go. That is the one clock here, and it ticks
// nothing.
import {
  getSystemGetInformationQueryKey,
  type SystemInformation,
} from "@atrium-ui/react-api-omv/generated";
import type { App } from "../app.ts";
import type { BootProgress } from "./bootProgress.ts";

const SIGN_IN = /\/sign-in\/?$/;

/** How long the screen waits, once the page is drawn, for the reads it started. */
export const PAGE_WAIT_MS = 6000;

/**
 * The longest the screen stays up over a signed-in app, from the moment the session is heard, when
 * the router's report that the page is drawn never comes (seen once on an iPhone after a sign-in:
 * the dashboard ran under a screen that did not go). The screen then gives way to whatever is under
 * it; a page still reading shows its own loading state.
 */
export const BOOT_LONGEST_MS = 15000;

export function watchBoot(
  app: App,
  progress: BootProgress,
  nextFrame: (run: () => void) => void = (run) => {
    requestAnimationFrame(() => run());
  },
): () => void {
  const informationKey = getSystemGetInformationQueryKey();
  const booting = () => progress.getState().phase === "booting";
  const onSignIn = () => SIGN_IN.test(app.router.state.location.pathname);
  // The page has rendered (and a frame has passed) since the screen last began.
  let pageDrawn = false;
  let generation = 0;
  let waiting: ReturnType<typeof setTimeout> | undefined;
  let longest: ReturnType<typeof setTimeout> | undefined;

  // Armed once per screen, when the session is signed in: if nothing else has let the screen go by
  // then, it goes. Never over the sign-in page, which takes over by itself.
  const armLongest = () => {
    if (longest !== undefined || !booting()) {
      return;
    }
    if (app.session.getState().status !== "signedIn") {
      return;
    }
    const mine = generation;
    longest = setTimeout(() => {
      longest = undefined;
      if (mine === generation && booting() && !onSignIn()) {
        console.warn(
          "[boot] the page did not report that it was drawn; the loading screen gave way.",
        );
        progress.dispatch({ type: "giveWay" });
      }
    }, BOOT_LONGEST_MS);
  };

  const hearSession = () => {
    if (!booting() || progress.getState().from !== "load") {
      return;
    }
    if (app.session.getState().status === "signedIn") {
      progress.dispatch({ type: "heard", step: "session" });
    }
  };

  const hearSystem = () => {
    if (!booting()) {
      return;
    }
    const data =
      app.queryClient.getQueryData<SystemInformation>(informationKey);
    if (data !== undefined && data !== null) {
      progress.dispatch({ type: "named", name: data.hostname });
      progress.dispatch({ type: "heard", step: "system" });
    }
  };

  const hearPage = () => {
    if (booting() && pageDrawn && app.queryClient.isFetching() === 0) {
      progress.dispatch({ type: "heard", step: "page" });
    }
  };

  const onRendered = () => {
    if (!booting()) {
      return;
    }
    if (app.session.getState().status !== "signedIn") {
      // No session on load: the sign-in page is on screen under the loading screen; it takes over.
      if (progress.getState().from === "load" && onSignIn()) {
        progress.dispatch({ type: "giveWay" });
      }
      return;
    }
    if (onSignIn()) {
      return;
    }
    const mine = generation;
    nextFrame(() => {
      if (mine === generation && !pageDrawn) {
        pageDrawn = true;
        clearTimeout(waiting);
        waiting = setTimeout(() => {
          if (mine === generation) {
            progress.dispatch({ type: "giveWay" });
          }
        }, PAGE_WAIT_MS);
        hearPage();
      }
    });
  };

  const offProgress = progress.subscribe(() => {
    if (!booting()) {
      clearTimeout(longest);
      longest = undefined;
      return;
    }
    // A new screen (after a sign-in) waits for the next page, not the one drawn before it.
    const state = progress.getState();
    if (!state.signals.page && pageDrawn && onSignIn()) {
      pageDrawn = false;
      generation += 1;
      clearTimeout(waiting);
      clearTimeout(longest);
      longest = undefined;
    }
    armLongest();
  });
  const offRouter = app.router.subscribe("onRendered", onRendered);
  const offCache = app.queryClient.getQueryCache().subscribe(() => {
    hearSystem();
    hearPage();
  });
  const offSession = app.session.subscribe(() => {
    hearSession();
    armLongest();
  });

  hearSession();
  hearSystem();
  armLongest();

  return () => {
    generation += 1;
    clearTimeout(waiting);
    clearTimeout(longest);
    offProgress();
    offRouter();
    offCache();
    offSession();
  };
}
