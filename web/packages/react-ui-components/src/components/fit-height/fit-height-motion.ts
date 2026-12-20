// SPDX-License-Identifier: GPL-3.0-or-later
// The one decision of the fitted height (fit-height.tsx) that needs no page: whether a change of the
// content's size glides or is taken at once.

/** A size of the content box, as the resize observer reports it. */
export interface BoxSize {
  width: number;
  height: number;
}

/**
 * Whether a change of the content's size glides or is taken at once. It glides only when the height
 * changed and the width did not: a new width is the window or the column changing, and text that
 * wraps again must follow at once, not trail behind. Never under reduced motion.
 */
export function fitHeightMotion(
  before: BoxSize | null,
  after: BoxSize,
  reduced: boolean,
): "glide" | "none" {
  if (
    before === null ||
    reduced ||
    Math.abs(after.width - before.width) >= 0.5 ||
    Math.abs(after.height - before.height) < 0.5
  ) {
    return "none";
  }
  return "glide";
}
