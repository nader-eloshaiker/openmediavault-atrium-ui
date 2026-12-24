// SPDX-License-Identifier: GPL-3.0-or-later
// The router runs each change of page in a view transition (router.ts) and waits only for its update.
// Every transition started on this document goes through the wrapper installed here, for two things:
// - When the browser skips a transition, because the window was resized during it or the tab was
//   hidden, the transition's `ready` (and so `finished`) promise rejects, and nothing waits for those:
//   the page would report an uncaught error for an animation that simply did not run. Both promises
//   are marked handled; the page itself still changes.
// - A transition's pictures paint in the top layer, above any z-index, so one run while the loading
//   screen is up or fading drew the page over the screen's card (owner, 2026-12-24: "for a split
//   second, a table appears and then disappears"). While `covered()` says a screen covers the page,
//   the transition is skipped at once: the update runs, nothing is captured or animated.

type Start = Document["startViewTransition"];

/**
 * Marks the promises of every view transition as handled, and skips each one started while
 * `covered()` is true. Safe to call more than once: the first call's wrapper stays.
 */
export function quietSkippedTransitions(
  doc: Document = document,
  covered: () => boolean = () => false,
): void {
  const original = doc.startViewTransition as Start | undefined;
  if (
    typeof original !== "function" ||
    (original as { quieted?: true }).quieted
  ) {
    return;
  }
  const start = original.bind(doc);
  const quieted = ((...args: Parameters<Start>) => {
    const transition = start(...args);
    transition.ready.catch(() => undefined);
    transition.finished.catch(() => undefined);
    if (covered()) {
      transition.skipTransition();
    }
    return transition;
  }) as Start & { quieted?: true };
  quieted.quieted = true;
  doc.startViewTransition = quieted;
}
