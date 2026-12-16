// SPDX-License-Identifier: GPL-3.0-or-later
import * as React from "react";

/**
 * Whether the form's own width holds the questions and the outcome rail side by side (rethink 3.1).
 * Measured on the layout, not the window, so the side navigation is taken into account: 900px of
 * layout is about a 1024px window with the navigation beside it. Pass the same ref to `FormLayout`.
 * Wide until measured, which is what a desktop's first frame shows.
 */
function useFormLayoutWide(
  ref: React.RefObject<HTMLElement | null>,
  minWidth = 900,
): boolean {
  // An external store, so React checks it again right after the first commit and on each resize and
  // renders the change before the next paint: a phone, or a narrowed window, never draws a frame of
  // the wide rail overflowing the page.
  const subscribe = React.useCallback(
    (onChange: () => void) => {
      const node = ref.current;
      if (!node || typeof ResizeObserver === "undefined") {
        return () => undefined;
      }
      const observer = new ResizeObserver(onChange);
      observer.observe(node);
      return () => {
        observer.disconnect();
      };
    },
    [ref],
  );
  const measure = () => {
    // Not laid out yet (no node, or a width of 0): wide, as a desktop's first frame shows.
    const width = ref.current?.getBoundingClientRect().width ?? 0;
    return width === 0 || width >= minWidth;
  };
  return React.useSyncExternalStore(subscribe, measure, () => true);
}

export { useFormLayoutWide };
