// SPDX-License-Identifier: GPL-3.0-or-later
import { mergeProps } from "@base-ui/react/merge-props";
import { Tooltip as BaseTooltip } from "@base-ui/react/tooltip";
import { useRender } from "@base-ui/react/use-render";
import { ExternalLink as ExternalIcon } from "lucide-react";
import * as React from "react";
import { cn } from "../../utils";
import type { Area } from "../area-tile/area-tile";
import { useSegmentThumb } from "../segmented-choice/segment-thumb";
import { NavIcon, type NavIconName } from "./nav-icons";

/*
 * The navigation (design language 6; foundation 10): a rail of the areas beside an index of one
 * area's pages, both inside one `nav`. The rail is a floating pill (owner, 2026-12-29): dark graphite
 * in both themes (the `dark` class, so every token inside it takes its dark value), set in from the
 * window's edges, with fully round ends, on the brand's navy gradient in every area (slice 33). Each
 * area is its drawing alone; its name is the control's accessible name and shows in a label beside
 * the pill on hover and keyboard focus. Every area takes the one theme palette (owner, 2026-12-29):
 * no hue per area. The index lists
 * the pages of the area the reader is in, or of the one they opened from the rail, with no folding
 * groups: one press to an area, one to a page. Where the reader is wears a filled thumb that moves
 * when the place changes (owner, 2026-12-19: selection is filled, inset and moves): on the rail a
 * light, shaded disc with a notch on the pill's edge pointing at the index, gliding on the spring,
 * the same circle as an item's hover veil; in the index the selection's fill under the row. The dashboard has no index, so its page takes the width.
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

/**
 * The thumb under the current page in the index: the selection's fill (`selected-fill`, as the
 * chosen segment of a segmented choice), the same in every area, sliding on the standard curve.
 */
const thumbClass =
  "pointer-events-none absolute start-0 top-0 rounded-control bg-selected-fill " +
  "data-[shown=false]:opacity-0 data-[moved=true]:transition-[inset-inline-start,top,width,height] data-[moved=true]:duration-base data-[moved=true]:ease-standard";

/**
 * The disc under the current area on the rail, and the notch: a small half-disc in the rail's ground
 * on the pill's edge toward the index, at the disc's centre, so the pill points at where the reader
 * is. The disc is shaded, not tinted (owner, 2026-12-29): a light, near-white solid (`rail-current`)
 * with the drawing in the brand's near-black on it, the same in every area; it is the item's own
 * circle, the one its hover veil fills. The notch is the disc's `::after`, so the two always move
 * together. They glide on the spring (a 7% overshoot that settles in --duration-spring); under
 * reduced motion the duration is 0 and the disc lands at once. The notch starts 1px inside the
 * pill, so no seam shows between them, and takes the pill's ground.
 */
const discClass =
  "pointer-events-none absolute start-0 top-0 rounded-full bg-rail-current shadow-[var(--theme-shadow-rail-current)] " +
  "after:absolute after:start-[calc(100%+var(--rail-inset)-1px)] after:top-1/2 after:h-3.5 after:w-2 after:-translate-y-1/2 after:rounded-e-full " +
  "after:bg-surface after:bg-(image:--rail-ground) after:[background-size:100%_var(--rail-length,100%)] after:[background-position:0_calc(0.4375rem-var(--rail-inset)-var(--rail-disc-mid))] " +
  "data-[shown=false]:opacity-0 " +
  "data-[moved=true]:[transition:top_var(--duration-spring)_var(--ease-spring),inset-inline-start_var(--duration-spring)_var(--ease-spring),--rail-disc-mid_var(--duration-spring)_var(--ease-spring)]";

/**
 * Keeps the notch's ground the pill's at the notch's height (slice 33): the pill is a vertical
 * gradient, so the notch paints the same gradient, sized to the pill and moved up by where it
 * stands. Writes `--rail-disc-mid` (the disc's middle, from the top of the rail's track) and
 * `--rail-length` (the pill's height) onto the disc through the CSSOM (UI-1), whenever the disc is
 * placed (its `top`) and whenever the pill changes size. `--rail-disc-mid` is a registered length
 * that rides the disc's spring (nav.css), so the two move as one.
 */
function useNotchGround(
  pill: React.RefObject<HTMLDivElement | null>,
  disc: React.RefObject<HTMLSpanElement | null>,
) {
  React.useLayoutEffect(() => {
    const pillElement = pill.current;
    const discElement = disc.current;
    if (!pillElement || !discElement) {
      return undefined;
    }
    let written = "";
    const sync = () => {
      const top = Number.parseFloat(discElement.style.top) || 0;
      const height = Number.parseFloat(discElement.style.height) || 0;
      const mid = `${String(top + height / 2)}px`;
      const length = `${String(pillElement.offsetHeight)}px`;
      if (`${mid} ${length}` === written) {
        return;
      }
      written = `${mid} ${length}`;
      discElement.style.setProperty("--rail-disc-mid", mid);
      discElement.style.setProperty("--rail-length", length);
    };
    sync();
    const placed =
      typeof MutationObserver === "undefined"
        ? null
        : new MutationObserver(sync);
    placed?.observe(discElement, {
      attributes: true,
      attributeFilter: ["style"],
    });
    const resized =
      typeof ResizeObserver === "undefined" ? null : new ResizeObserver(sync);
    resized?.observe(pillElement);
    return () => {
      placed?.disconnect();
      resized?.disconnect();
    };
  }, [pill, disc]);
}

/**
 * The thumb on the current item. On the rail `corners` is off: the items and the disc are circles
 * at the top and the foot of the pill too, never the squircle corners a group selector's end items
 * take (owner, 2026-12-29: the current disc on the dashboard read as a rounded square beside the
 * round hover).
 */
function useThumbTrack(current: string | null, layout: string, corners = true) {
  const trackRef = React.useRef<HTMLDivElement>(null);
  const thumbRef = React.useRef<HTMLSpanElement>(null);
  const itemsRef = React.useRef<Items>(new Map());
  useSegmentThumb(trackRef, thumbRef, itemsRef, current, layout, { corners });
  return { trackRef, thumbRef, itemsRef };
}

/**
 * The `nav` holding the rail and the index side by side. It also reads the rail's ground, hover step
 * and elevation in the page's theme (`--theme-rail-ground`, `--theme-rail-hover`,
 * `--theme-shadow-rail`) into `--rail-*` before the rail's `dark` class applies: the brand's navy
 * gradient, deep on a light page and a step lighter with a navy hairline edge on a dark page, so it
 * reads as an object on both (owner, 2026-12-29; slice 33).
 */
function RailNav({
  className,
  ...props
}: React.ComponentProps<"nav"> & { "aria-label": string }) {
  return (
    <nav
      data-slot="rail-nav"
      className={cn(
        "flex h-full min-h-0 items-stretch",
        "[--rail-ground:var(--theme-rail-ground)] [--rail-hover:var(--theme-rail-hover)] [--rail-shadow:var(--theme-shadow-rail)]",
        className,
      )}
      {...props}
    />
  );
}

interface NavRailProps {
  /** The value of the item where the reader is: its drawing takes the disc. */
  current: string | null;
  /** That item's area. Every area takes the same disc (owner, 2026-12-29); kept as `data-area`. */
  currentArea?: Area;
  /** Items at the rail's foot (Add-ons), below a gap. */
  foot?: React.ReactNode;
  className?: string;
  /** `NavRailItem`s. */
  children: React.ReactNode;
}

/**
 * The rail: the areas, top to bottom, on a floating pill. Always dark, in both themes, on the
 * brand's navy gradient (lighter at the top, deeper at the foot); in dark it stands off the page as
 * a raised panel. 3.75rem wide (3.5 in compact), each drawing on a
 * 2.5rem disc (2.25) set in by the same 0.625rem on every side, so the round ends follow the discs.
 * It does not clip, so the notch can stand on its edge; on a window too short for every area it
 * scrolls, and the notch is cut off there.
 */
function NavRail({
  current,
  currentArea,
  foot,
  className,
  children,
}: NavRailProps) {
  const { trackRef, thumbRef, itemsRef } = useThumbTrack(
    current,
    "rail",
    false,
  );
  const pillRef = React.useRef<HTMLDivElement>(null);
  useNotchGround(pillRef, thumbRef);
  return (
    <ItemsContext value={itemsRef}>
      <div
        ref={pillRef}
        data-slot="nav-rail"
        className={cn(
          "dark flex max-h-full w-15 shrink-0 flex-col rounded-full p-(--rail-inset) text-foreground [--rail-inset:0.625rem] compact:w-14",
          "bg-surface bg-(image:--rail-ground) shadow-[var(--rail-shadow,var(--theme-shadow-raised))]",
          "[@media(max-height:34rem)]:overflow-y-auto [@media(max-height:34rem)]:overscroll-contain",
          className,
        )}
      >
        <div ref={trackRef} className="relative flex flex-1 flex-col">
          {/* No height of its own, so the disc is placed in px from the top: when the column's height
              changes (a band scrolling away above it), the disc stays put instead of springing to a
              new share of the height. */}
          <span
            className="pointer-events-none absolute inset-x-0 top-0 z-0 h-0"
            aria-hidden="true"
          >
            <span
              ref={thumbRef}
              data-slot="nav-rail-disc"
              data-shown="false"
              data-area={currentArea}
              className={discClass}
            />
          </span>
          <ul className="relative z-10 flex flex-col items-center gap-2 compact:gap-1.5">
            {children}
          </ul>
          {foot ? (
            <ul className="relative z-10 mt-auto flex flex-col items-center gap-2 pt-6 compact:gap-1.5">
              {foot}
            </ul>
          ) : null}
        </div>
      </div>
    </ItemsContext>
  );
}

/**
 * How far the name's label stands from the drawing's disc, in px: past the pill's inset (10) and
 * the notch (7), with a few px of room, so it never covers the pill.
 */
const TOOLTIP_OFFSET = 20;

/**
 * The area's name beside the pill, on pointer hover (after 120ms) and keyboard focus; never on a
 * touch screen (Base UI's hover is mouse-only, and a tap does not show focus). A small dark label,
 * fading in as it slides 4px away from the pill. Hidden from assistive technology: the name is
 * already the control's accessible name.
 */
function RailTooltip({
  label,
  children,
}: {
  label: React.ReactNode;
  children: React.ReactElement;
}) {
  return (
    <BaseTooltip.Root>
      <BaseTooltip.Trigger delay={120} closeDelay={0} render={children} />
      <BaseTooltip.Portal>
        <BaseTooltip.Positioner
          side="inline-end"
          sideOffset={TOOLTIP_OFFSET}
          className="z-50"
        >
          <BaseTooltip.Popup
            data-slot="nav-rail-tooltip"
            aria-hidden="true"
            className={cn(
              "dark rounded-control px-2.5 py-1 text-[0.8125rem] leading-5 font-medium whitespace-nowrap text-foreground surface-popover",
              "transition-[opacity,translate] duration-fast ease-standard",
              "data-starting-style:-translate-x-1 data-starting-style:opacity-0 rtl:data-starting-style:translate-x-1",
              "data-ending-style:opacity-0 data-ending-style:duration-press",
            )}
          >
            {label}
          </BaseTooltip.Popup>
        </BaseTooltip.Positioner>
      </BaseTooltip.Portal>
    </BaseTooltip.Root>
  );
}

interface NavRailItemProps extends useRender.ComponentProps<"button"> {
  /** The item's key: an area or `dashboard`. */
  value: string;
  /** The area's drawing. */
  icon: NavIconName;
  /** The item's area (`data-area`). Every area takes the one palette (owner, 2026-12-29). */
  area: Area;
  /** The reader is in this area: the light disc, the near-black drawing on it. */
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
  /** The area's name: the control's accessible name, and the label beside the pill. */
  children: React.ReactNode;
}

/**
 * One area on the rail: its drawing on a disc, the name not drawn but read out, and shown beside the
 * pill on hover and focus. A link (pass `render`, `aria-current="page"` when current) or a button
 * that opens the area's pages in the index. The item is a circle the size of the disc: hover fills
 * it with a faint light veil (`--rail-hover`), the current area with the light disc, and the focus
 * ring follows the same circle; the area that is open in the index but not current keeps the veil.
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
          // The drawings in the main ink, not the muted one: they clear 3:1 over their plane at the
          // rail's lighter top (owner, 2026-12-30), and the hover tells itself by its disc.
          "group/rail-item flex size-10 shrink-0 items-center justify-center rounded-full text-foreground no-underline compact:size-9",
          "transition-[background-color,color,box-shadow] duration-fast hover:bg-[var(--rail-hover,var(--theme-muted-strong))] hover:shadow-[var(--theme-shadow-rail-hover)] hover:text-foreground",
          "aria-expanded:not-aria-[current=true]:bg-[var(--rail-hover,var(--theme-muted-strong))] aria-expanded:not-aria-[current=true]:shadow-[var(--theme-shadow-rail-hover)] aria-expanded:text-foreground",
          "aria-[current=page]:text-foreground aria-[current=true]:text-foreground aria-[current=page]:hover:bg-transparent aria-[current=true]:hover:bg-transparent aria-[current=page]:hover:shadow-none aria-[current=true]:hover:shadow-none",
          className,
        ),
        children: (
          <>
            <span
              data-slot="area-tile-nav"
              data-area={current ? area : "neutral"}
              className={cn(
                "transition-[scale,color] duration-base ease-settle group-hover/rail-item:scale-110",
                current ? "text-rail-current-foreground" : "text-area",
              )}
            >
              <NavIcon name={icon} className="size-6" />
            </span>
            <span className="sr-only">
              {children}
              {classicOnly ? <>, {classicOnly.label}</> : null}
            </span>
          </>
        ),
      },
      props,
    ),
  });
  return (
    <li data-slot="nav-rail-item" className="flex">
      <RailTooltip label={children}>{element}</RailTooltip>
    </li>
  );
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
  /** The area (`data-area`). Every area takes the one palette (owner, 2026-12-29). */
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
 * The current page's row wears the selection's filled thumb, which slides when the page changes.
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
  /** This item's page is the one shown: the thumb, the title ink, `aria-current="page"`. */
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
              // On the current row the mark takes the row's title ink: the tertiary grey does not
              // clear 4.5:1 on the selection's fill.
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
