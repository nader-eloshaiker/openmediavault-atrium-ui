// SPDX-License-Identifier: GPL-3.0-or-later
import * as React from "react";
import { cn } from "../../utils";
import {
  animateElement,
  animationSettled,
  curveAt,
  durationAt,
} from "../motion/motion-tokens";
import { reducedMotionAt } from "../motion/reduced-motion";
import { type BoxSize, fitHeightMotion } from "./fit-height-motion";

/** The region's own padding and border across its height, which its height takes as well. */
function edgesOf(element: Element): number {
  const style = getComputedStyle(element);
  return [
    style.paddingTop,
    style.paddingBottom,
    style.borderTopWidth,
    style.borderBottomWidth,
  ].reduce((sum, value) => sum + (Number.parseFloat(value) || 0), 0);
}

type FitHeightProps = React.ComponentProps<"div"> & {
  /** Classes for the content box, which holds the children: its layout (`flex flex-col gap-3`). */
  contentClassName?: string;
  /**
   * What the content is, as a key. When it changes, the children are a different thing: they are
   * rendered anew and fade in while the height glides from the old to the new. Without it only the
   * children that appear fade in; the rest stay where they are.
   */
  contentKey?: string;
};

/**
 * A region whose height follows its content with a glide (foundation 7.2, disclosure): a choice that
 * shows, hides or swaps what is under it changes the height of the page smoothly, not in one jump. A
 * direct child that appears fades in while the height opens; one that goes leaves at once and the
 * height closes over it. Give `contentKey` when one thing replaces another, so the new one fades in
 * as a whole. Nothing moves on the first render: content is there when the page is (style guide 10).
 *
 * The height glides on `--duration-slow` and the soft spring, through the Web Animations API, so no
 * style is written into markup (UI-1). The region clips only while it glides, and then with room for a
 * glow past its edge; at rest it does not clip at all, so
 * the focus ring of a control inside is drawn whole, as on a button. A new width (the window, the
 * column) is followed at once. Reduced motion: the height is taken at once, and what appears fades
 * on `--duration-fast`, which is 0 under the system setting (7.1 rule 5).
 *
 * `className` places and frames the region (a rule above it, its padding); `contentClassName` lays
 * out what is inside. Regions may nest: one that follows a glide inside it follows at once.
 */
function FitHeight({
  className,
  contentClassName,
  contentKey,
  children,
  ref,
  ...props
}: FitHeightProps) {
  const outerRef = React.useRef<HTMLDivElement | null>(null);
  const contentRef = React.useRef<HTMLDivElement | null>(null);
  const setOuterRef = React.useCallback(
    (node: HTMLDivElement | null) => {
      outerRef.current = node;
      if (typeof ref === "function") {
        ref(node);
      } else if (ref) {
        ref.current = node;
      }
    },
    [ref],
  );

  React.useLayoutEffect(() => {
    const outer = outerRef.current;
    const content = contentRef.current;
    if (!outer || !content || typeof ResizeObserver === "undefined") {
      return undefined;
    }
    let size: BoxSize | null = null;
    let glide: Animation | null = null;
    const stop = () => {
      glide?.cancel();
      glide = null;
      delete outer.dataset.fitting;
    };
    const resizes = new ResizeObserver((entries) => {
      const entry = entries[entries.length - 1];
      if (!entry) {
        return;
      }
      const box = entry.borderBoxSize?.[0];
      const next: BoxSize = box
        ? { width: box.inlineSize, height: box.blockSize }
        : {
            width: entry.contentRect.width,
            height: entry.contentRect.height,
          };
      const before = size;
      size = next;
      // A region inside that glides already moves this one with it: follow it at once, or this one
      // would trail behind it.
      const inner = content.querySelector(
        '[data-slot="fit-height"][data-fitting]',
      );
      if (
        before === null ||
        inner !== null ||
        fitHeightMotion(before, next, reducedMotionAt(outer)) === "none"
      ) {
        stop();
        return;
      }
      // Delivered after layout and before paint, so the region is drawn at the old height from the
      // first frame. A glide under way is taken over from where it has got to.
      const edges = edgesOf(outer);
      const from = glide
        ? outer.getBoundingClientRect().height
        : before.height + edges;
      const to = next.height + edges;
      stop();
      const duration = durationAt(outer, "--duration-slow");
      if (duration === 0 || Math.abs(from - to) < 0.5) {
        return;
      }
      outer.dataset.fitting = "";
      const running = animateElement(
        outer,
        [{ height: `${from}px` }, { height: `${to}px` }],
        { duration, easing: curveAt(outer, "--ease-soft") },
      );
      glide = running;
      void animationSettled(running).then(() => {
        if (glide === running) {
          glide = null;
          delete outer.dataset.fitting;
        }
      });
    });
    resizes.observe(content);

    // A direct child added after the first render fades in. Those of the first render do not.
    const additions = new MutationObserver((records) => {
      const reduced = reducedMotionAt(outer);
      const duration = durationAt(
        outer,
        reduced ? "--duration-fast" : "--duration-slow",
      );
      if (duration === 0) {
        return;
      }
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (node instanceof Element && node.parentNode === content) {
            animateElement(node, [{ opacity: 0 }, { opacity: 1 }], {
              duration,
              easing: curveAt(outer, "--ease-standard"),
            });
          }
        }
      }
    });
    additions.observe(content, { childList: true });

    return () => {
      resizes.disconnect();
      additions.disconnect();
      stop();
    };
  }, []);

  return (
    <div
      {...props}
      ref={setOuterRef}
      // Fixed, since a region outside looks for it to know that this one glides.
      data-slot="fit-height"
      // While it glides it clips, with 20px of room past its edge: a chosen selector's glow and a
      // focus ring inside are drawn whole as the height moves, not cut and then shown again.
      className={cn(
        "min-w-0 data-fitting:overflow-clip data-fitting:[overflow-clip-margin:1.25rem]",
        className,
      )}
    >
      {/* `flow-root` keeps a child's margins inside the box, so what is measured is what is shown. */}
      <div
        ref={contentRef}
        data-slot="fit-height-content"
        className={cn("flow-root", contentClassName)}
      >
        {contentKey === undefined ? (
          children
        ) : (
          <React.Fragment key={contentKey}>{children}</React.Fragment>
        )}
      </div>
    </div>
  );
}

export { FitHeight };
export type { FitHeightProps };
