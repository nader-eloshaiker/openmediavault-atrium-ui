// SPDX-License-Identifier: GPL-3.0-or-later
import * as React from "react";
import { cn } from "../../utils";
import { AreaTile } from "../area-tile/area-tile";
import { HelpNote, ShowHelpButton } from "../help-margin/help-margin";

interface FormHeaderProps extends Omit<
  React.ComponentProps<"header">,
  "title" | "about"
> {
  /** The task, as the page's `h1`: "Add storage", "Add a shared folder". Never the parent page. */
  title: React.ReactNode;
  /** One sentence on what it makes, under the title: "Turn a disk into space for shared folders." */
  line?: React.ReactNode;
  /**
   * What the form makes, when it is a one-time explanation: the form's note (style guide 5.3), under
   * the title while "Show help" is pressed, as a page's `about` (PageHeader). Use it instead of `line`.
   */
  about?: React.ReactNode;
  /**
   * The way back, above the title: a `Breadcrumbs` holding the parent page's one `BreadcrumbItem`
   * ("File systems"). A single level needs no trail and no separator glyph.
   */
  parent?: React.ReactNode;
  /**
   * The object's icon (rethink 5) before the title, as a page's icon stands beside its title: in the
   * area's ink with no tile (`AreaTile`, owner 2026-12-07). An `Icon` of the set, with the create
   * mark for a form that makes one. Decorative: the title says what it is.
   */
  icon?: React.ReactNode;
}

/**
 * The top of a form (rethink 3.1): the parent page's link, then the task as the title with the
 * object's icon before it in the area's ink, and one line on what it makes, or that line as the
 * form's note. "Show help" ends the title line while the form has notes. No eyebrow, no step count.
 */
function FormHeader({
  title,
  line,
  about,
  parent,
  icon,
  className,
  ...props
}: FormHeaderProps) {
  const heading = (
    <h1 className="text-title [overflow-wrap:anywhere] text-area-title">
      {title}
    </h1>
  );
  return (
    <header
      data-slot="form-header"
      className={cn("flex min-w-0 flex-col gap-2.5", className)}
      {...props}
    >
      {parent}
      <div className="flex min-w-0 items-center gap-3.5">
        {React.isValidElement(icon) ? <AreaTile>{icon}</AreaTile> : null}
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
            {heading}
            <ShowHelpButton className="ms-auto" />
          </div>
          {line ? <p className="mt-0.5 text-muted-foreground">{line}</p> : null}
          {about ? (
            <HelpNote kind="page" className="mt-0.5 max-w-prose">
              {about}
            </HelpNote>
          ) : null}
        </div>
      </div>
    </header>
  );
}

export { FormHeader };
export type { FormHeaderProps };
