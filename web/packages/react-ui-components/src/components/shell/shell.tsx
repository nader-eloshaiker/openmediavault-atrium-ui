// SPDX-License-Identifier: GPL-3.0-or-later
import * as React from "react";
import { cn } from "../../utils";
import type { Area } from "../area-tile/area-tile";

/**
 * Keeps the sidebar inside the window below the sticky top bar, whatever bands stand above it (the
 * unencrypted-connection notice, the pending band): it writes `--shell-nav-below`, how far the
 * sidebar's top still sits below its sticky place, onto the sidebar through the CSSOM (UI-1), and the
 * sidebar's height takes that off, so its foot is on screen at first paint. As the bands scroll away
 * the value falls to 0 and the sidebar takes the full height. Measured on scroll and resize, once a
 * frame, and when the shell's size changes (a band coming or going).
 */
function useNavFitsWindow(
  aside: React.RefObject<HTMLElement | null>,
  shell: React.RefObject<HTMLElement | null>,
) {
  React.useLayoutEffect(() => {
    const element = aside.current;
    if (!element || typeof window === "undefined") {
      return undefined;
    }
    let frame = 0;
    const measure = () => {
      frame = 0;
      const stuckAt = Number.parseFloat(getComputedStyle(element).top) || 0;
      const below = Math.max(
        0,
        Math.round(element.getBoundingClientRect().top - stuckAt),
      );
      element.style.setProperty("--shell-nav-below", `${String(below)}px`);
    };
    const schedule = () => {
      if (frame === 0) {
        frame = requestAnimationFrame(measure);
      }
    };
    measure();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    const observer =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(schedule);
    if (shell.current) {
      observer?.observe(shell.current);
    }
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      observer?.disconnect();
    };
  }, [aside, shell]);
}

interface ShellProps extends Omit<React.ComponentProps<"div">, "children"> {
  /** The skip link: the first thing Tab reaches. */
  skipLink?: React.ReactNode;
  /** The `TopBar`: sticky, on the solid page ground with a hairline under it. */
  topBar: React.ReactNode;
  /** Notices for the whole visit, directly under the top bar: the unencrypted-connection notice (UI-12). */
  notices?: React.ReactNode;
  /** The `PendingBand`: under the notices, sticking under the top bar while it is shown. */
  pending?: React.ReactNode;
  /** The navigation (`RailNav`, or a `SideNav`), shown beside the content from 1024px (the drawer
   * takes its place below). It sizes itself: the rail, and the index when one is shown. */
  sidebar?: React.ReactNode;
  /** The main region's id, the skip link's target. */
  mainId: string;
  /**
   * The area the reader is in: the navigation and the page beside it take its hue (`data-area`),
   * and the top of the content a faint wash of it, fading to the plain page (`area-tint`; owner,
   * 2026-12-29). The dashboard and anything outside an area take the brand.
   */
  area?: Area;
  /** The page. */
  children: React.ReactNode;
  /** Dialogs, the drawer, the palette and the toasts: outside the layout. */
  overlays?: React.ReactNode;
}

/**
 * The application shell (foundation 10): the page ground (no glow, style guide 10), then in order
 * and never side by side the skip link, the top bar, the notices (UI-12) and the pending band, then
 * the sidebar beside the page. The row of the sidebar and the page wears the area's tint at its top
 * (slice 33: "the app does feel a little too gray"), one wash behind both, so no edge stands between
 * the index and the page; the bars above stay on the solid page ground. The top bar, sidebar and band are named for the page-change view
 * transition and stay still while the page in `main` fades and scales up from 0.985 (foundation 7.2;
 * the rules are in css-ui-style). `main` takes focus from the skip link without drawing a ring.
 * The sidebar always fits the window under the top bar, also while a band shows above it, so the
 * rail's foot is never cut off (owner, 2026-12-29).
 */
function Shell({
  skipLink,
  topBar,
  notices,
  pending,
  sidebar,
  mainId,
  area = "brand",
  children,
  overlays,
  className,
  ref,
  ...props
}: ShellProps) {
  const shellRef = React.useRef<HTMLDivElement | null>(null);
  const asideRef = React.useRef<HTMLElement | null>(null);
  useNavFitsWindow(asideRef, shellRef);
  return (
    <div
      ref={(node) => {
        shellRef.current = node;
        if (typeof ref === "function") {
          ref(node);
        } else if (ref) {
          ref.current = node;
        }
      }}
      data-slot="shell"
      className={cn(
        "relative isolate flex min-h-dvh flex-col bg-page text-foreground",
        className,
      )}
      {...props}
    >
      {skipLink}
      {topBar}
      {notices}
      {pending}
      <div
        data-slot="shell-body"
        data-area={area}
        className="area-tint flex flex-1 items-start"
      >
        {sidebar ? (
          <aside
            ref={asideRef}
            data-slot="shell-sidebar"
            className={cn(
              "sticky top-15 hidden h-[calc(100dvh-3.75rem-var(--shell-nav-below,0px))] shrink-0 overflow-hidden py-3 ps-3 lg:block",
              "compact:top-13 compact:h-[calc(100dvh-3.25rem-var(--shell-nav-below,0px))] compact:py-2 compact:ps-2 [view-transition-name:shell-nav]",
            )}
          >
            {sidebar}
          </aside>
        ) : null}
        <main
          id={mainId}
          tabIndex={-1}
          data-slot="shell-main"
          className="min-w-0 flex-1 px-4 pt-6 pb-16 outline-hidden sm:px-6 lg:px-8 lg:pt-8 [view-transition-name:shell-main]"
        >
          <div className="mx-auto w-full max-w-[90rem]">{children}</div>
        </main>
      </div>
      {overlays}
    </div>
  );
}

export { Shell };
export type { ShellProps };
