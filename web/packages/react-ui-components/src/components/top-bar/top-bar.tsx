// SPDX-License-Identifier: GPL-3.0-or-later
import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { cva, type VariantProps } from "class-variance-authority";
import { ExternalLink as ExternalMark } from "lucide-react";
import type * as React from "react";
import { cn } from "../../utils";
import { buttonClass } from "../button/button-class";
import { Tooltip } from "../tooltip/tooltip";

const topBarVariants = cva(
  "sticky top-0 z-40 flex h-15 items-center gap-2 border-b border-border px-2 text-foreground sm:gap-3 sm:px-4 lg:px-5 compact:h-13",
  {
    variants: {
      /**
       * `start`: the shell's bar, the brand at the start and the controls at the end, on the page
       * ground. `center`: the brand alone in the middle on the raised ground, for a page with no
       * controls (sign-in, after the stock sign-in's bar); the other slots are not drawn.
       */
      align: { start: "bg-page", center: "justify-center bg-surface" },
    },
    defaultVariants: { align: "start" },
  },
);

interface TopBarProps
  extends
    Omit<React.ComponentProps<"header">, "children">,
    VariantProps<typeof topBarVariants> {
  /** The product mark, name and host: a `TopBarBrand`. */
  brand: React.ReactNode;
  /** The control that opens the navigation drawer under 1024px. Hidden from 1024px. */
  navToggle?: React.ReactNode;
  /** "Go to or do…": the command palette's trigger (`CommandPaletteTrigger`). */
  search?: React.ReactNode;
  /** The density switch (`DensityToggle`). */
  density?: React.ReactNode;
  /** The upkeep chip (`UpkeepChip`), for administrators: updates and the restart after them. */
  upkeep?: React.ReactNode;
  /** The pending pill (`PendingPill`), for administrators. */
  pending?: React.ReactNode;
  /** The tasks menu: running and recently ended tasks. */
  tasks?: React.ReactNode;
  /**
   * The way to the classic interface, beside the account menu: `TopBarClassicLink`. Shown from
   * 640px; under that the bar has no room, and the caller offers it in the account menu instead.
   */
  classic?: React.ReactNode;
  /** The account menu. */
  user?: React.ReactNode;
}

/**
 * The top bar (foundation 10): on the solid page ground with a hairline under it, never painted in a
 * brand colour (3.2) and never frosted or blurred (style guide 10). It sticks to the top of the
 * window, and the solid ground keeps it legible over any content scrolling under it. Racing blue is only
 * its accent: the mark and the focus ring. Its controls are `variant="plain"`: ink with no fill, the
 * ordinary focus ring. It is named for the page-change view transition, so it stays still while the
 * page changes.
 */
function TopBar({
  align,
  brand,
  navToggle,
  search,
  density,
  upkeep,
  pending,
  tasks,
  classic,
  user,
  className,
  ...props
}: TopBarProps) {
  return (
    <header
      data-slot="top-bar"
      data-align={align ?? "start"}
      className={cn(
        topBarVariants({ align }),
        "[view-transition-name:shell-top]",
        className,
      )}
      {...props}
    >
      {align === "center" ? (
        brand
      ) : (
        <>
          {navToggle ? <div className="flex lg:hidden">{navToggle}</div> : null}
          {brand}
          <span className="flex-1" />
          <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
            {search}
            {density}
            {upkeep}
            {pending}
            {tasks}
            {classic ? <div className="hidden sm:flex">{classic}</div> : null}
            {user}
          </div>
        </>
      )}
    </header>
  );
}

const brandNameClass = cva("shrink-0 text-section whitespace-nowrap", {
  variants: {
    /**
     * `bar`: in the top bar, where under 640px the mark stands for the name (it stays the link's
     * name for assistive technology). `panel`: the drawer's head, which has room for it.
     */
    layout: { bar: "sr-only sm:not-sr-only", panel: "" },
  },
  defaultVariants: { layout: "bar" },
});

interface TopBarBrandProps
  extends useRender.ComponentProps<"a">, VariantProps<typeof brandNameClass> {
  /** The product name, as text. */
  productName: React.ReactNode;
  /** The NAS's host name, from the backend, in the mono face and the secondary ink. Hidden under
   * 768px; truncates first. Plain text beside the name, not a chip. */
  hostName?: string;
}

/**
 * The product mark, name and host. Renders an `<a>` (to the dashboard); pass `render` to use the
 * router's link. The mark is a drawing of two drive caddies with their handles, in Racing blue on a tile
 * of the rail's dark graphite, so it stands at the head of the front panel: generic, not the project's logo artwork (this is an unofficial community plugin).
 */
function TopBarBrand({
  productName,
  hostName,
  layout,
  render,
  className,
  ...props
}: TopBarBrandProps) {
  return useRender({
    defaultTagName: "a",
    render,
    props: mergeProps<"a">(
      {
        className: cn(
          "flex min-w-0 items-center gap-2.5 rounded-control py-1 pe-2 text-foreground no-underline",
          className,
        ),
        children: (
          <>
            <ProductMark />
            <span className={brandNameClass({ layout })}>{productName}</span>
            {hostName ? (
              <span className="hidden min-w-0 truncate font-mono text-sm text-muted-foreground md:inline">
                {hostName}
              </span>
            ) : null}
          </>
        ),
      },
      props,
    ),
  });
}

interface TopBarClassicLinkProps extends Omit<
  React.ComponentProps<"a">,
  "target" | "rel" | "children" | "aria-label"
> {
  /** A fixed address of this server written in the app's code, never one from the URL (UI-3). */
  href: string;
  /** The short word shown from 1024px: "Classic". */
  word: string;
  /** The accessible name, which starts with the word and says where it goes and that it opens a
   * new tab: "Classic interface: open this page (opens in a new tab)". */
  label: string;
  /** The tooltip: "Open this page in the classic interface". */
  hint: string;
}

/**
 * The top bar's way out to the stock interface, always in the same place beside the account menu.
 * A plain control like its neighbours, the same height, never an accent: the word and the external
 * mark from 1024px, the mark alone under that (the tooltip and the name still say it all). It opens
 * a new tab with `rel="noopener noreferrer"`.
 */
function TopBarClassicLink({
  href,
  word,
  label,
  hint,
  className,
  ...props
}: TopBarClassicLinkProps) {
  return (
    <Tooltip content={hint} side="bottom">
      <a
        data-slot="top-bar-classic"
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={label}
        className={cn(
          buttonClass({ variant: "plain", size: "icon" }),
          "no-underline lg:w-auto lg:gap-1.5 lg:px-2.5 lg:text-sm",
          className,
        )}
        {...props}
      >
        <span aria-hidden="true" className="hidden lg:inline">
          {word}
        </span>
        <ExternalMark aria-hidden="true" />
      </a>
    </Tooltip>
  );
}

/** The mark: decorative, the name beside it says what it is. */
function ProductMark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      data-slot="product-mark"
      className={cn(
        "dark grid size-8 shrink-0 place-items-center rounded-control border border-border-control bg-muted-strong text-brand shadow-raised",
        className,
      )}
    >
      <svg
        width="20"
        height="20"
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="square"
        strokeLinejoin="miter"
      >
        <rect x="2" y="3" width="16" height="5" rx="1.6" />
        <rect x="2" y="12" width="16" height="5" rx="1.6" />
        <path d="M5.5 5.5h3M5.5 14.5h3" />
      </svg>
    </span>
  );
}

export { ProductMark, TopBar, TopBarBrand, TopBarClassicLink };
export type { TopBarBrandProps, TopBarClassicLinkProps, TopBarProps };
