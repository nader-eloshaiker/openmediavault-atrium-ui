// SPDX-License-Identifier: GPL-3.0-or-later
// Shared by Dialog and the confirmations (AlertDialog): the scrim, and the centred modal surface at
// the floating elevation (foundation 6). The dialog rises 8px and grows from 0.97 over a fading scrim
// on the enter curve, and leaves faster on the exit curve (foundation 7.2). It is centred with
// `inset-0 m-auto`, not a translate, so the rise is its own translate. Reduced motion: every duration
// is 0, so it is simply there.
export const backdropClass =
  "fixed inset-0 z-50 bg-scrim transition-opacity duration-slow ease-standard " +
  "data-starting-style:opacity-0 data-ending-style:opacity-0 data-ending-style:duration-base";

//
// The dialog is never the whole screen (owner, 2026-12-16: "the dialog screen of death"): above a
// phone it keeps 4rem of the page above and below it and stops at 48rem, and what does not fit
// scrolls inside it while its title and its buttons stay in place (`dialogHeaderClass`,
// `dialogFooterClass`). A line under the title and over the buttons shows only while there is more to
// scroll that way (`useScrollEdges` sets `data-edge-top` and `data-edge-bottom`).
export const popupClass =
  "fixed inset-0 z-50 m-auto flex h-fit max-h-[calc(100dvh-2rem)] w-[min(32rem,calc(100vw-2rem))] flex-col gap-4 overflow-y-auto overscroll-contain " +
  "sm:max-h-[min(calc(100dvh-8rem),48rem)] " +
  "rounded-card surface-floating p-6 text-popover-foreground outline-hidden " +
  "transition-[opacity,translate,scale] duration-slow ease-enter " +
  "data-starting-style:translate-y-2 data-starting-style:scale-[0.97] data-starting-style:opacity-0 " +
  "data-ending-style:scale-[0.98] data-ending-style:opacity-0 data-ending-style:duration-base data-ending-style:ease-exit";

// A kept block sticks inside the surface's 1.5rem padding, so its offset is minus that padding and
// its own padding draws the space instead: flush with the surface's edge, its background covers the
// body as it scrolls past.

/** The title block, kept in place at the top while the body scrolls under it. */
export const dialogHeaderClass =
  "sticky -top-6 z-10 -mx-6 -mt-6 flex flex-col gap-1.5 border-b border-transparent bg-surface px-6 pt-6 pb-2 " +
  "transition-[border-color] duration-fast ease-standard in-data-[edge-top=true]:border-border";

/** The buttons, kept in place at the bottom while the body scrolls under them. */
export const dialogFooterClass =
  "sticky -bottom-6 z-10 -mx-6 -mb-6 mt-2 border-t border-transparent bg-surface px-6 pt-4 pb-6 " +
  "transition-[border-color] duration-fast ease-standard in-data-[edge-bottom=true]:border-border";
