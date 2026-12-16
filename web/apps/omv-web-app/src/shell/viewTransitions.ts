// SPDX-License-Identifier: GPL-3.0-or-later
// The router runs each change of page in a view transition (router.ts) and waits only for its update.
// When the browser skips a transition, because the window was resized during it or the tab was hidden,
// the transition's `ready` (and so `finished`) promise rejects, and nothing waits for those: the page
// would report an uncaught error for an animation that simply did not run. Every transition started
// on this document gets both promises marked handled here; the page itself still changes.

type Start = Document["startViewTransition"];

/** Marks the promises of every view transition as handled. Safe to call more than once. */
export function quietSkippedTransitions(doc: Document = document): void {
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
    return transition;
  }) as Start & { quieted?: true };
  quieted.quieted = true;
  doc.startViewTransition = quieted;
}
