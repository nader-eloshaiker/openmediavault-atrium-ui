// SPDX-License-Identifier: GPL-3.0-or-later
import * as React from "react";

/**
 * A ref for a dialog's scrolling surface that marks whether there is more to scroll above
 * (`data-edge-top`) and below (`data-edge-bottom`), so the kept title and buttons can show a line
 * only while the body runs under them. Measured on scroll and whenever the surface or its content
 * changes size.
 */
export function useScrollEdges<T extends HTMLElement>(
  forwarded?: React.Ref<T>,
): React.RefCallback<T> {
  return React.useCallback(
    (element: T | null) => {
      if (typeof forwarded === "function") {
        forwarded(element);
      } else if (forwarded) {
        forwarded.current = element;
      }
      if (!element) {
        return undefined;
      }
      const mark = () => {
        const top = element.scrollTop > 0;
        const bottom =
          element.scrollTop + element.clientHeight < element.scrollHeight - 1;
        element.dataset.edgeTop = String(top);
        element.dataset.edgeBottom = String(bottom);
      };
      mark();
      element.addEventListener("scroll", mark, { passive: true });
      const observer =
        typeof ResizeObserver === "undefined"
          ? null
          : new ResizeObserver(() => mark());
      observer?.observe(element);
      for (const child of Array.from(element.children)) {
        observer?.observe(child);
      }
      return () => {
        element.removeEventListener("scroll", mark);
        observer?.disconnect();
        if (typeof forwarded === "function") {
          forwarded(null);
        } else if (forwarded) {
          forwarded.current = null;
        }
      };
    },
    [forwarded],
  );
}
