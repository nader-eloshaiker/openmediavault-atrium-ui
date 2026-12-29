// SPDX-License-Identifier: GPL-3.0-or-later
import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import * as React from "react";
import { cn } from "../../utils";
import {
  placeThumb,
  type ThumbBox,
  thumbBoxOf,
} from "../segmented-choice/segment-thumb";

/**
 * Where each bar's thumb last stood, by the bar's name, and when. Each page of a section draws its
 * bar again, so the new bar starts its thumb where the old one left it and slides to the new page.
 * Kept in memory for a moment only (never stored): a bar opened later from elsewhere just shows.
 */
const lastPlaced = new Map<string, { box: ThumbBox; at: number }>();
const SLIDE_WINDOW_MS = 1000;

/** The current item's link: the page itself, or the page of the bar that holds it. */
const CURRENT = '[data-slot="section-nav-item"] > [aria-current]';

/**
 * The pages of one section (a plugin's own pages), as a row of links under the page's title (owner,
 * 2026-12-25: "the average person is going to miss the link up the top"). Navigation, not tabs:
 * each page is an address of its own, so the current one says so with `aria-current="page"`, and a
 * page under one of them (an edit page) marks it with `aria-current="true"`.
 *
 * Drawn as the index column draws its pages, turned on its side: no track, the current page on the
 * selection's filled thumb (`selected-fill`, as in the navigation's index) in the title ink, the
 * thumb sliding to the new page on the standard curve (at once under reduced motion). The section's home comes first with the section's icon, set apart
 * by a rule. At every width, pages that do not fit on one line go on to the next, so none is hidden
 * past the edge (owner, 2026-12-29: on a phone the row that scrolled sideways hid half the pages).
 * Under 40rem of page width the items are tighter, so six of them fit in two rows on a 390px phone.
 */
function SectionNav({
  className,
  children,
  ...props
}: React.ComponentProps<"nav"> & { "aria-label": string }) {
  const name = props["aria-label"];
  const trackRef = React.useRef<HTMLUListElement>(null);
  const thumbRef = React.useRef<HTMLSpanElement>(null);
  const currentRef = React.useRef<HTMLElement | null>(null);

  const place = React.useCallback(
    (from?: ThumbBox) => {
      const fill = thumbRef.current;
      const track = trackRef.current;
      if (!fill || !track) {
        return;
      }
      const item = track.querySelector<HTMLElement>(CURRENT);
      placeThumb(fill, item, from);
      if (item) {
        lastPlaced.set(name, { box: thumbBoxOf(item), at: Date.now() });
      }
      currentRef.current = item;
    },
    [name],
  );

  // On the first drawing, slide from where this bar's thumb stood a moment ago, if it did.
  React.useLayoutEffect(() => {
    const last = lastPlaced.get(name);
    place(
      last !== undefined && Date.now() - last.at < SLIDE_WINDOW_MS
        ? last.box
        : undefined,
    );
    return () => {
      const item = currentRef.current;
      if (item?.isConnected) {
        lastPlaced.set(name, { box: thumbBoxOf(item), at: Date.now() });
      } else {
        const kept = lastPlaced.get(name);
        if (kept) {
          lastPlaced.set(name, { ...kept, at: Date.now() });
        }
      }
    };
  }, [name, place]);

  // Every drawing after: the current page may have changed.
  React.useLayoutEffect(() => {
    place();
  });

  React.useLayoutEffect(() => {
    const track = trackRef.current;
    if (typeof ResizeObserver === "undefined" || !track) {
      return undefined;
    }
    const observer = new ResizeObserver(() => place());
    observer.observe(track);
    return () => observer.disconnect();
  }, [place]);

  return (
    <nav
      data-slot="section-nav"
      className={cn("flex min-w-0", className)}
      {...props}
    >
      <ul
        ref={trackRef}
        className="relative isolate flex min-w-0 flex-wrap gap-1"
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0"
        >
          <span
            ref={thumbRef}
            data-slot="section-nav-thumb"
            data-shown="false"
            className="absolute start-0 top-0 rounded-control bg-selected-fill data-[moved=true]:transition-[inset-inline-start,top,width,height] data-[moved=true]:duration-base data-[moved=true]:ease-standard data-[shown=false]:opacity-0"
          />
        </span>
        {children}
      </ul>
    </nav>
  );
}

interface SectionNavItemProps extends useRender.ComponentProps<"a"> {
  /**
   * `true` (or `"page"`): this item's page is the one shown (`aria-current="page"`). `"section"`: the
   * page shown is under this one, such as its edit page (`aria-current="true"`). Either way it takes
   * the thumb, the title ink and semibold.
   */
  current?: boolean | "page" | "section";
  /** The section's own page, first in the bar: set apart from the pages after it by a rule. */
  home?: boolean;
  /** A small drawing before the words (the page's icon), hidden from assistive technology. */
  icon?: React.ReactNode;
}

// Hover is the neutral step; the current page keeps its thumb. The focus ring is drawn outside the
// link, as on a button. Under 40rem of page width (a phone) the padding and the words are a step
// tighter, so a plugin's six pages fit in two rows. A page goes to the next row whole; only a name
// wider than the row itself breaks, so the bar never makes the page scroll sideways.
const itemClass =
  "relative z-[1] flex min-h-9 min-w-0 items-center gap-2 rounded-control px-3 py-1 text-base font-medium text-muted-foreground [overflow-wrap:anywhere] no-underline compact:min-h-7 compact:px-2.5 compact:py-0.5 focus-visible:z-10 " +
  "@max-[40rem]/page:gap-1.5 @max-[40rem]/page:px-2 @max-[40rem]/page:text-sm " +
  "transition-colors duration-fast hover:bg-muted-strong hover:text-foreground " +
  "aria-[current]:font-semibold aria-[current]:text-area-title aria-[current]:hover:bg-transparent aria-[current]:hover:text-area-title " +
  "[&_svg]:size-4 [&_svg]:shrink-0";

/** One page of the section. Renders an `<a>`; pass `render` to use the router's link. */
function SectionNavItem({
  current = false,
  home = false,
  icon,
  render,
  className,
  children,
  ...props
}: SectionNavItemProps) {
  const element = useRender({
    defaultTagName: "a",
    render,
    props: mergeProps<"a">(
      {
        "aria-current":
          current === "section" ? "true" : current ? "page" : undefined,
        className: cn(itemClass, className),
        children: (
          <>
            {icon ? (
              <span aria-hidden="true" className="flex shrink-0">
                {icon}
              </span>
            ) : null}
            {/* The words twice in one cell: the semibold copy, hidden, holds the width, so the
                current page never shifts its neighbours. */}
            <span className="inline-grid">
              <span
                aria-hidden="true"
                className="invisible col-start-1 row-start-1 font-semibold"
              >
                {children}
              </span>
              <span className="col-start-1 row-start-1">{children}</span>
            </span>
          </>
        ),
      },
      props,
    ),
  });
  return (
    <li
      data-slot="section-nav-item"
      data-home={home || undefined}
      className={cn(
        "flex max-w-full",
        // The rule after the home sets it apart from the pages after it.
        home &&
          "relative pe-2.5 after:pointer-events-none after:absolute after:inset-y-2 after:end-0.5 after:w-px after:bg-border",
      )}
    >
      {element}
    </li>
  );
}

export { SectionNav, SectionNavItem };
export type { SectionNavItemProps };
