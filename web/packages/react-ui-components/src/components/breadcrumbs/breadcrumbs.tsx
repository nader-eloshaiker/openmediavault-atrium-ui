// SPDX-License-Identifier: GPL-3.0-or-later
import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { ChevronRight } from "lucide-react";
import * as React from "react";
import { cn } from "../../utils";

interface BreadcrumbItemProps extends useRender.ComponentProps<"a"> {
  /**
   * @deprecated The current page has no crumb: the page title says where you are, so an item
   * marked `current` renders nothing. Leave it out and pass only the pages above this one.
   */
  current?: boolean;
}

/** The ancestors among the children, in order: every element child not marked `current`. */
function ancestors(children: React.ReactNode) {
  return React.Children.toArray(children).filter(
    (child): child is React.ReactElement<BreadcrumbItemProps> =>
      React.isValidElement<BreadcrumbItemProps>(child) &&
      child.props.current !== true,
  );
}

/**
 * The way back up from a page below the second level of the menu (style guide 5.1, owner
 * 2026-12-29): the whole trail of pages above this one, from the top ("ZFS", then "tank"), above the
 * page title, a small chevron between them. There is no current-page crumb; the title below says
 * where you are. It is a `nav` named by the caller's translated "Breadcrumb", holding an ordered
 * list.
 *
 * Pass the pages above this one as `BreadcrumbItem`s, top first. An item marked `current`
 * (deprecated) is not rendered. On a narrow screen the trail wraps onto more lines; it never
 * truncates a name. Nothing is rendered when there is no page above to link to.
 */
function Breadcrumbs({
  className,
  children,
  ...props
}: React.ComponentProps<"nav"> & { "aria-label": string }) {
  const items = ancestors(children);
  if (items.length === 0) {
    return null;
  }
  return (
    <nav
      data-slot="breadcrumbs"
      className={cn("min-w-0 text-sm", className)}
      {...props}
    >
      {/* A wrapped line keeps the coarse pointer's taller targets apart. */}
      <ol className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1 pointer-coarse:gap-y-4">
        {items.map((item, index) => (
          <li key={item.key} className="flex min-w-0 items-center gap-1.5">
            {index > 0 ? (
              <ChevronRight
                aria-hidden="true"
                data-slot="breadcrumb-separator"
                className="size-3.5 shrink-0 text-tertiary-foreground rtl:-scale-x-100"
              />
            ) : null}
            {item}
          </li>
        ))}
      </ol>
    </nav>
  );
}

// The words stay where they would stand: the padding that makes the target 24px tall (about 36px
// on a touch screen) is taken back by an equal negative margin, so the header does not grow.
const linkClass =
  "-mx-1 -my-0.5 min-w-0 rounded-sm px-1 py-0.5 font-medium text-link no-underline underline-offset-2 [overflow-wrap:anywhere] " +
  "hover:underline focus-visible:underline pointer-coarse:-my-2 pointer-coarse:py-2";

/**
 * One page above this one in the trail. Renders an `<a>`; pass `render` to use the router's link. An
 * item marked `current` (deprecated) renders nothing.
 */
function BreadcrumbItem({
  current = false,
  render,
  className,
  children,
  ...props
}: BreadcrumbItemProps) {
  const element = useRender({
    defaultTagName: "a",
    render,
    props: mergeProps<"a">(
      {
        "data-slot": "breadcrumb-item",
        className: cn(linkClass, className),
        children,
      } as React.ComponentProps<"a">,
      props,
    ),
    enabled: !current,
  });
  return current ? null : element;
}

export { BreadcrumbItem, Breadcrumbs };
export type { BreadcrumbItemProps };
