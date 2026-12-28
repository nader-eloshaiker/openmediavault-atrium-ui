// SPDX-License-Identifier: GPL-3.0-or-later
import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { ExternalLink as ExternalIcon } from "lucide-react";
import * as React from "react";
import { cn } from "../../utils";
import type { Area } from "../area-tile/area-tile";
import { useSegmentThumb } from "../segmented-choice/segment-thumb";
import { NavIcon, type NavIconName } from "./nav-icons";

/*
 * The navigation (design language 6; foundation 10): a rail of the areas beside an index of one
 * area's pages, both inside one `nav`. The rail is the NAS's front panel: a dark graphite strip in
 * both themes (the `dark` class, so every token inside it takes its dark value), each area a tile
 * with its own drawing over its name. The index lists the pages of the area the reader is in, or of
 * the one they opened from the rail, with no folding groups: one press to an area, one to a page.
 * Where the reader is wears a filled thumb with a gap to the edge, and the thumb slides when the
 * place changes, in the rail and in the index (owner, 2026-12-19: selection is filled, inset and
 * moves). The dashboard has no index, so its page takes the width.
 */

type Items = Map<string, HTMLElement>;
const ItemsContext = React.createContext<React.RefObject<Items> | null>(null);

function useRegister(value: string) {
  const items = React.use(ItemsContext);
  return React.useCallback(
    (element: HTMLElement | null) => {
      if (!items) {
        return;
      }
      if (element) {
        items.current.set(value, element);
      } else {
        items.current.delete(value);
      }
    },
    [items, value],
  );
}

/** The thumb under the current item: filled in the area's tint, sliding on the standard curve. */
const thumbClass =
  "pointer-events-none absolute start-0 top-0 rounded-control bg-area-fill " +
  "data-[shown=false]:opacity-0 data-[moved=true]:transition-[inset-inline-start,top,width,height,background-color] data-[moved=true]:duration-base data-[moved=true]:ease-standard";

function useThumbTrack(current: string | null, layout: string) {
  const trackRef = React.useRef<HTMLDivElement>(null);
  const thumbRef = React.useRef<HTMLSpanElement>(null);
  const itemsRef = React.useRef<Items>(new Map());
  useSegmentThumb(trackRef, thumbRef, itemsRef, current, layout);
  return { trackRef, thumbRef, itemsRef };
}

/** The `nav` holding the rail and the index side by side. */
function RailNav({
  className,
  ...props
}: React.ComponentProps<"nav"> & { "aria-label": string }) {
  return (
    <nav
      data-slot="rail-nav"
      className={cn("flex h-full min-h-0 items-stretch", className)}
      {...props}
    />
  );
}

interface NavRailProps {
  /** The value of the item where the reader is: its tile takes the thumb. */
  current: string | null;
  /** That item's area, for the thumb's tint. */
  currentArea?: Area;
  /** Items at the rail's foot (Add-ons), below a gap. */
  foot?: React.ReactNode;
  className?: string;
  /** `NavRailItem`s. */
  children: React.ReactNode;
}

/**
 * The rail: the areas, top to bottom, on the dark front panel. Always dark, in both themes; in dark
 * it stands one step off the page as a raised panel.
 */
function NavRail({
  current,
  currentArea,
  foot,
  className,
  children,
}: NavRailProps) {
  const { trackRef, thumbRef, itemsRef } = useThumbTrack(current, "rail");
  return (
    <ItemsContext value={itemsRef}>
      <div
        data-slot="nav-rail"
        className={cn(
          "dark flex w-21 shrink-0 flex-col overflow-y-auto overscroll-contain rounded-card bg-surface p-1.5 text-foreground shadow-raised",
          className,
        )}
      >
        <div ref={trackRef} className="relative flex flex-1 flex-col">
          <span
            className="pointer-events-none absolute inset-0 z-0"
            aria-hidden="true"
          >
            <span
              ref={thumbRef}
              data-shown="false"
              data-area={currentArea}
              className={thumbClass}
            />
          </span>
          <ul className="relative z-10 flex flex-col gap-1">{children}</ul>
          {foot ? (
            <ul className="relative z-10 mt-auto flex flex-col gap-1 pt-4">
              {foot}
            </ul>
          ) : null}
        </div>
      </div>
    </ItemsContext>
  );
}

interface NavRailItemProps extends useRender.ComponentProps<"button"> {
  /** The item's key: an area or `dashboard`. */
  value: string;
  /** The area's drawing. */
  icon: NavIconName;
  /** The area's hue, which its icon takes while the reader is there. */
  area: Area;
  /** The reader is in this area: the thumb, the area's ink on the drawing. */
  current?: boolean;
  /**
   * An area whose pages are listed in the index: a button that shows them there, with
   * `aria-expanded` (and `aria-controls` while shown). Left out for a link (the dashboard, a group of
   * one page).
   */
  expanded?: boolean;
  /** The index's id, while it lists this area's pages. */
  controls?: string;
  /** A page that exists only in the classic interface: its name says so for assistive technology. */
  classicOnly?: { label: string };
}

/**
 * One area on the rail: its drawing over its name, a tile with a gap to the rail's edge. A link
 * (pass `render`, `aria-current="page"` when current) or a button that opens the area's pages in the
 * index. Hover is the neutral step; the area that is open in the index but not current keeps it.
 */
function NavRailItem({
  value,
  icon,
  area,
  current = false,
  expanded,
  controls,
  classicOnly,
  render,
  className,
  children,
  ...props
}: NavRailItemProps) {
  const register = useRegister(value);
  const isButton = render === undefined;
  const element = useRender({
    defaultTagName: "button",
    render,
    ref: register,
    props: mergeProps<"button">(
      {
        type: isButton ? "button" : undefined,
        "aria-expanded": isButton ? Boolean(expanded) : undefined,
        "aria-controls": isButton && expanded ? controls : undefined,
        "aria-current": current ? (isButton ? "true" : "page") : undefined,
        className: cn(
          "group/rail-item flex min-h-15 w-full flex-col items-center justify-center gap-1 rounded-control px-0.5 py-2 text-center text-xs font-medium text-muted-foreground no-underline compact:min-h-13 compact:py-1.5",
          "transition-colors duration-fast hover:bg-muted-strong hover:text-foreground",
          "aria-expanded:not-aria-[current=true]:bg-muted-strong aria-expanded:text-foreground",
          "aria-[current=page]:text-foreground aria-[current=true]:text-foreground aria-[current=page]:font-semibold aria-[current=true]:font-semibold",
          className,
        ),
        children: (
          <>
            <span
              data-slot="area-tile-nav"
              data-area={current ? area : "neutral"}
              className="text-area transition-[scale] duration-base ease-settle group-hover/rail-item:scale-110"
            >
              <NavIcon name={icon} />
            </span>
            {/* Breaks only between words, never inside one ("Diagnostic s"): the tile is narrow and the
                current tile's label is bolder, so the letters sit a little closer to fit. */}
            <span className="max-w-full tracking-tight break-normal hyphens-none [overflow-wrap:normal]">
              {children}
              {classicOnly ? (
                <span className="sr-only">, {classicOnly.label}</span>
              ) : null}
            </span>
          </>
        ),
      },
      props,
    ),
  });
  return <li data-slot="nav-rail-item">{element}</li>;
}

/**
 * How long the index plays its arrival, in ms: the last page's drop (290ms late, 360ms long) and the
 * LED (360ms late, 240ms long) end by 650ms; the rest is slack for a busy machine.
 */
const ARRIVAL_MS = 900;

interface NavIndexProps {
  id: string;
  /** The area's name, over its pages. */
  heading: React.ReactNode;
  /** The area, whose hue the current page's row and the heading take. */
  area: Area;
  /** The area's drawing, shown large over its name (the masthead). */
  icon: NavIconName;
  /** The value of the current page's item, or null when the reader is elsewhere. */
  current: string | null;
  className?: string;
  /** `NavIndexItem`s. */
  children: React.ReactNode;
}

/**
 * The index: one area's pages under its masthead, the area's drawing at full size over its name.
 * The current page's row wears the area's filled thumb, which slides when the page changes.
 *
 * Its arrival plays inside its own column, so nothing is cut off by the rail or the page (owner,
 * 2026-12-20: the old slide "seems to not have time to fully animate"): the masthead's drawing
 * draws its lines, its plane fills, its LED lights; the name and then each page drop into place one
 * after another (`nav.css`). Mounted again for each area, so each switch plays it once.
 *
 * The arrival is keyed on `data-arriving`, which the index wears only for its first moments
 * (ARRIVAL_MS), never for good (owner, 2026-12-23: on a real server the index sometimes stayed a
 * dashed sketch with no pages). A browser starts a CSS animation again whenever its element comes
 * back into rendering (the column hidden under 1024px and shown again, a zoom, a full-page capture),
 * and does not move it on while the page is not drawn; an animation that starts from nothing then
 * showed its first frame: the drawing's lines as dashes and every page still transparent. Once the
 * attribute is gone nothing can play again, so the menu is simply there.
 */
function NavIndex({
  id,
  heading,
  area,
  icon,
  current,
  className,
  children,
}: NavIndexProps) {
  const { trackRef, thumbRef, itemsRef } = useThumbTrack(current, String(area));
  const headingId = `${id}-heading`;
  const [arriving, setArriving] = React.useState(true);
  React.useEffect(() => {
    const timer = setTimeout(() => setArriving(false), ARRIVAL_MS);
    return () => clearTimeout(timer);
  }, []);
  return (
    <ItemsContext value={itemsRef}>
      <div
        id={id}
        data-slot="nav-index"
        data-area={area}
        data-arriving={arriving || undefined}
        role="group"
        aria-labelledby={headingId}
        // 13rem: the rail and the index together stay near the old sidebar's width, so at 1280px a
        // form keeps the 900px its side rail needs (useFormLayoutWide).
        className={cn(
          "flex w-52 shrink-0 flex-col overflow-y-auto overscroll-contain ps-3 pe-2 pt-3 pb-6 compact:w-48",
          className,
        )}
      >
        <div
          data-slot="nav-masthead"
          data-area={area}
          className="flex flex-col items-start gap-1.5 px-2.5 pt-1 pb-3"
        >
          <NavIcon name={icon} size="masthead" className="-ms-1 text-area" />
          <p
            id={headingId}
            className="text-section font-semibold text-area-title"
          >
            {heading}
          </p>
        </div>
        <div ref={trackRef} className="relative">
          <span
            className="pointer-events-none absolute inset-0 z-0"
            aria-hidden="true"
          >
            <span ref={thumbRef} data-shown="false" className={thumbClass} />
          </span>
          <ul className="relative z-10 flex flex-col gap-px">{children}</ul>
        </div>
      </div>
    </ItemsContext>
  );
}

/** Whether an index item stands in the nested list of another one. */
const NestedContext = React.createContext(false);

interface NavIndexItemProps extends useRender.ComponentProps<"a"> {
  value: string;
  /** This item's page is the one shown: the thumb, the area's ink, `aria-current="page"`. */
  current?: boolean;
  /**
   * The pages under this one, as `NavIndexItem`s: listed under it, indented on a thin guide line,
   * while the reader is among them (owner, 2026-12-25). Any entry may hold them: a plugin's own
   * pages under the plugin, or the objects of a built-in page (the pools under "ZFS", the arrays
   * under "RAID"). This item stays a link to its own page.
   */
  subpages?: React.ReactNode;
  /** The nested list's name for assistive technology: "Pages of QNAP". Needed with `subpages`. */
  subpagesLabel?: string;
  /**
   * One of `subpages` is the page shown: this item reads as the place that holds it (the body ink at
   * semibold), with no thumb and no `aria-current`, which belong to the page itself.
   */
  holdsCurrent?: boolean;
  /**
   * The page exists only in the classic interface for now: in the secondary ink, with a short word
   * ("Classic") and the external mark, so the reader knows before following it that it leaves.
   */
  classicOnly?: { label: string };
  /**
   * A short hairline in the neutral rule above this item, with room above it: it starts a second
   * group in the same list (owner, 2026-12-29), so one entry can hold its objects first (the pools,
   * the arrays) and its job pages after them. A picture only; the list stays one list.
   */
  separatorBefore?: boolean;
}

/**
 * One page in the index. Renders an `<a>`; pass `render` to use the router's link. With `subpages`,
 * the pages under it follow it in a nested, labelled list; an item in that list is a step smaller.
 */
function NavIndexItem({
  value,
  current = false,
  classicOnly,
  subpages,
  subpagesLabel,
  holdsCurrent = false,
  separatorBefore = false,
  render,
  className,
  children,
  ...props
}: NavIndexItemProps) {
  const register = useRegister(value);
  const nested = React.use(NestedContext);
  const element = useRender({
    defaultTagName: "a",
    render,
    ref: register,
    props: mergeProps<"a">(
      {
        "aria-current": current ? "page" : undefined,
        ...(holdsCurrent && !current
          ? ({ "data-holds-current": "" } as React.ComponentProps<"a">)
          : {}),
        className: cn(
          "flex items-center gap-2 rounded-control px-2.5 font-medium text-muted-foreground no-underline",
          nested
            ? "min-h-8 py-0.5 text-sm compact:min-h-7"
            : "min-h-9 py-1 compact:min-h-7 compact:py-0.5",
          "transition-colors duration-fast hover:bg-muted-strong hover:text-foreground",
          "data-holds-current:font-semibold data-holds-current:text-foreground",
          "aria-[current=page]:font-semibold aria-[current=page]:text-area-title aria-[current=page]:hover:bg-transparent",
          "[&>svg]:size-4 [&>svg]:shrink-0",
          classicOnly && "text-tertiary-foreground",
          className,
        ),
        children: (
          <>
            <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
              {children}
            </span>
            {classicOnly ? (
              // On the current row the mark takes the row's area ink: the tertiary grey does not
              // clear 4.5:1 on the area's fill.
              <span
                className={cn(
                  "flex shrink-0 items-center gap-1 text-xs font-medium",
                  current ? "text-current" : "text-tertiary-foreground",
                )}
              >
                {classicOnly.label}
                <ExternalIcon aria-hidden="true" className="size-4" />
              </span>
            ) : null}
          </>
        ),
      },
      props,
    ),
  });
  const hasSubpages =
    subpages !== undefined && subpages !== null && subpages !== false;
  return (
    <li data-slot={nested ? "nav-index-subitem" : "nav-index-item"}>
      {separatorBefore ? (
        // In the guide line's neutral rule, set in to the words' start so it never meets the guide
        // line (a joint there would read as a tree's connector).
        <span
          aria-hidden="true"
          data-slot="nav-index-separator"
          className="mx-2.5 mt-2 mb-1.5 block h-px w-6 bg-border"
        />
      ) : null}
      {element}
      {hasSubpages ? (
        // Indented under its page, on a thin guide line in the neutral rule: colour stays where the
        // reader is, on the thumb (design language 6.2), and a coloured line down the start edge
        // would read as the banned coloured left border (2.2).
        <ul
          aria-label={subpagesLabel}
          data-slot="nav-index-subpages"
          className="relative ms-3.5 mt-px flex flex-col gap-px ps-2 before:pointer-events-none before:absolute before:inset-y-1 before:start-0 before:w-px before:bg-border"
        >
          <NestedContext value>{subpages}</NestedContext>
        </ul>
      ) : null}
    </li>
  );
}

export { NavIndex, NavIndexItem, NavRail, NavRailItem, RailNav };
export type {
  NavIndexItemProps,
  NavIndexProps,
  NavRailItemProps,
  NavRailProps,
};
