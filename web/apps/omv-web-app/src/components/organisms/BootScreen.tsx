// SPDX-License-Identifier: GPL-3.0-or-later
// The loading screen (slice 16): shown while the interface starts on load, and again after a sign-in,
// until the page it opens on is on screen. It stands on the sign-in page's stage (SignInTemplate):
// the same ground, picture, mark and card in the same places, so going from one to the other never
// jumps. Where the form sits, the card says what it is doing, names the NAS once it has answered, and
// ticks each step as the interface hears back (boot/watchBoot.ts); the card's light blinks while it
// reads and the disk's head seeks one track for each step done. When all is done it fades once into
// the page under it; under reduced motion it goes at once and nothing moves but the ticks.
//
// main.tsx mounts it in a root of its own, over the app's, so it stays the same element from the
// first frame to the dashboard. While it is up the app under it is inert, so neither the pointer nor
// the keyboard nor assistive technology reaches a page still hidden behind it.
import {
  animateElement,
  animationSettled,
  curveAt,
  durationAt,
} from "@atrium-ui/react-ui-components";
import { useEffect, useRef, useSyncExternalStore } from "react";
import type { App } from "../../app.ts";
import type { BootProgress } from "../../boot/bootProgress.ts";
import { doneCount } from "../../boot/bootSteps.ts";
import { watchBoot } from "../../boot/watchBoot.ts";
import { reducedMotionAt } from "../../hooks/useMotionPreference.ts";
import { BootSteps } from "../molecules/BootSteps.tsx";
import { SignInTemplate } from "../templates/SignInTemplate.tsx";
import { HttpNotice } from "./HttpNotice.tsx";

/** How long past the fade's own time the screen waits for the browser to say the fade is done. */
const FADE_GRACE_MS = 1000;

/** The sign-in card's usual height (the form with no notice), as index.html's first frame has it. */
const SIGN_IN_CARD = "min-h-[27rem]";

export function BootScreen({
  progress,
  app,
  cover,
}: {
  progress: BootProgress;
  /** The running interface, once bootApp has built it; until then only the session is awaited. */
  app: App | null;
  /** What stands under the screen (the app's root): inert while the screen is up. */
  cover?: HTMLElement | null;
}) {
  const state = useSyncExternalStore(progress.subscribe, progress.getState);
  const screenRef = useRef<HTMLDivElement>(null);
  const up = state.phase !== "done";
  // While it fades, the screen is already gone for the reader: the page under it takes the pointer,
  // the keyboard and assistive technology, so one page title is announced, never two.
  const leaving = state.phase === "leaving";

  useEffect(() => progress.attach(), [progress]);
  useEffect(
    () => (app === null ? undefined : watchBoot(app, progress)),
    [app, progress],
  );
  useEffect(() => {
    if (cover) {
      cover.inert = up && !leaving;
    }
  }, [cover, up, leaving]);

  // The fade into the page: an event, so it plays once; under reduced motion the screen goes at once.
  useEffect(() => {
    const screen = screenRef.current;
    if (state.phase !== "leaving" || screen === null) {
      return undefined;
    }
    if (reducedMotionAt(screen)) {
      progress.dispatch({ type: "faded" });
      return undefined;
    }
    const duration = durationAt(screen, "--duration-slow");
    const fade = animateElement(screen, [{ opacity: 1 }, { opacity: 0 }], {
      duration,
      easing: curveAt(screen, "--ease-standard"),
      fill: "forwards",
    });
    let live = true;
    const done = () => {
      if (live) {
        live = false;
        progress.dispatch({ type: "faded" });
      }
    };
    void animationSettled(fade).then(done);
    // A browser that never settles the animation (Safari on an iPhone has been seen to hold the
    // screen up) still loses the screen: the fade's own time and a second more, then it goes.
    const late = setTimeout(done, duration + FADE_GRACE_MS);
    return () => {
      live = false;
      clearTimeout(late);
    };
  }, [state.phase, progress]);

  if (!up) {
    return null;
  }
  return (
    <div
      ref={screenRef}
      data-slot="boot-screen"
      data-phase={state.phase}
      inert={leaving}
      aria-hidden={leaving ? true : undefined}
      // Above every layer of the app (dialogs and drawers at z-50, the pending flight at z-[100]):
      // #boot comes before #root, so at an equal z-index the app's layers would paint over it.
      className="fixed inset-0 z-[200] overflow-y-auto bg-page data-[phase=leaving]:pointer-events-none"
    >
      <SignInTemplate
        notices={<HttpNotice role={null} />}
        busy={state.phase === "booting"}
        settled={state.from === "signIn"}
        seek={state.seek + doneCount(state.signals)}
        // The sign-in card's height: measured when the form gave way, else its usual height, so
        // the mark and the card's edges stay where sign-in has them.
        cardStyle={
          state.cardHeight === null
            ? undefined
            : { minHeight: `${String(state.cardHeight)}px` }
        }
        cardClassName={state.cardHeight === null ? SIGN_IN_CARD : undefined}
      >
        <BootSteps
          signals={state.signals}
          nasName={state.nasName}
          landing={state.landing}
        />
      </SignInTemplate>
    </div>
  );
}
