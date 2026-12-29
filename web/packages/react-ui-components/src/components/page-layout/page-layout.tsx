// SPDX-License-Identifier: GPL-3.0-or-later
import * as React from "react";
import { cn } from "../../utils";
import { AreaTile } from "../area-tile/area-tile";
import { useEntrance } from "../entrance/use-entrance";
import { useFormLayoutWide } from "../form-layout/use-form-layout-wide";
import { HelpContext } from "../help-margin/help-context";
import {
  HelpGroup,
  HelpMargin,
  HelpNote,
  HelpOwner,
  HelpProvider,
  ShowHelpButton,
} from "../help-margin/help-margin";

/*
 * The spacing rule (style guide 4.7) as page structure. Four steps, each one level of the hierarchy:
 * `line` between the lines of one thing, `pair` between a heading or a table and what belongs to it
 * alone, `group` between the things of one section, `section` between the sections of a page. The
 * page's header is its first section. Every step follows the density.
 */

interface PageProps extends React.ComponentProps<"div"> {
  /**
   * Where the page's notes stand (style guide 5.3, owner 2026-12-23: "too many (i)"). "inline" (the
   * default): under their owners, shown while the reader presses "Show help" in the page's header.
   * "auto": in the help margin beside the content where the page is 900px or wider, inline where it
   * is not; for a settings page, whose form keeps a 48rem measure. Give an "auto" page its header in
   * `header`, so the margin stands beside the content and not beside the header.
   */
  help?: "auto" | "inline";
  /** With `help="auto"`: the margin's name for assistive technology, "Help for Date and time". */
  helpLabel?: string;
  /**
   * "Show help" starts pressed, whatever the reader's stored choice: a create form, whose questions
   * the reader answers only once. The choice made there is not stored.
   */
  helpStartShown?: boolean;
  /**
   * The page's header (`PageHeader`), first, across the page. With `help="auto"` give it here, so
   * the children are the content that the margin stands beside. Otherwise it is simply first.
   */
  header?: React.ReactNode;
  /**
   * "blocks" (the default): when the page opens, its header and then each section enter one after
   * another (owner, 2026-12-29; css-ui-style `page-enter.css`), once; a refetch or a re-render never
   * plays it again. "none": the page is simply there.
   */
  entrance?: "blocks" | "none";
  /**
   * What was opened: a new value plays the entrance again. Give the page's path when the same page
   * component stays mounted while the address changes (one pool's page to another's). Left out, it
   * plays when the page mounts.
   */
  opening?: React.Key | null;
}

/**
 * The page: its header, then its sections, a section step apart. A section with no heading straight
 * under the header (a list page's table and its toolbar) sits two group steps under it instead: with
 * no heading of its own to open it, a full section step would cut it off from the page it belongs to.
 *
 * Every page holds its notes (`HelpProvider`). With `help="auto"`, the `header` stands across the
 * page; the children are its content, which keeps a settings form's measure (48rem), with the help
 * margin beside it when there is room.
 */
function Page({
  help = "inline",
  helpLabel,
  helpStartShown,
  header,
  entrance = "blocks",
  opening,
  className,
  children,
  ...props
}: PageProps) {
  const entering = useEntrance(opening) && entrance === "blocks";
  if (help === "auto") {
    return (
      <HelpPage
        label={helpLabel ?? ""}
        startShown={helpStartShown}
        header={header}
        entering={entering}
        className={className}
        {...props}
      >
        {children}
      </HelpPage>
    );
  }
  return (
    <HelpProvider
      home="inline"
      label={helpLabel ?? ""}
      startShown={helpStartShown}
    >
      <div
        data-slot="page"
        data-help-home="inline"
        data-entering={entering ? "" : undefined}
        className={cn(
          "@container/page flex min-w-0 flex-col gap-section",
          "[&>[data-slot=page-header]+[data-headed=false]]:-mt-[calc(var(--space-section)-2*var(--space-group))]",
          className,
        )}
        {...props}
      >
        {header}
        {children}
      </div>
    </HelpProvider>
  );
}

/** The region where the margin fits beside a settings form (proposal 4.2), as the form rail's. */
const MARGIN_MIN_WIDTH = 900;

function HelpPage({
  label,
  startShown,
  header,
  entering,
  className,
  children,
  ref,
  ...props
}: Omit<
  PageProps,
  "help" | "helpLabel" | "helpStartShown" | "entrance" | "opening"
> & {
  label: string;
  startShown: boolean | undefined;
  entering: boolean;
}) {
  const ownRef = React.useRef<HTMLDivElement | null>(null);
  const wide = useFormLayoutWide(ownRef, MARGIN_MIN_WIDTH);
  const home = wide ? "margin" : "inline";
  return (
    <HelpProvider home={home} label={label} startShown={startShown}>
      <div
        ref={(node) => {
          ownRef.current = node;
          if (typeof ref === "function") {
            ref(node);
          } else if (ref) {
            ref.current = node;
          }
        }}
        data-slot="page"
        data-help-home={home}
        data-entering={entering ? "" : undefined}
        className={cn(
          "@container/page flex min-w-0 flex-col gap-section",
          className,
        )}
        {...props}
      >
        {header}
        <HelpBody>{children}</HelpBody>
      </div>
    </HelpProvider>
  );
}

/** The content and, when it has notes and room, the margin. The same nodes in both homes. */
function HelpBody({ children }: { children: React.ReactNode }) {
  const help = React.use(HelpContext);
  const margin = help?.home === "margin" && help.hasNotes;
  return (
    <div
      data-slot="page-body"
      className={cn(
        "grid min-w-0 grid-cols-[minmax(0,1fr)] items-start",
        // A first section with no heading sits two group steps under the header (as in `Page`); the
        // margin beside it starts on the same line.
        "has-[>[data-slot=page-content]>[data-headed=false]:first-child]:-mt-[calc(var(--space-section)-2*var(--space-group))]",
        margin && "grid-cols-[minmax(0,48rem)_minmax(15rem,20rem)] gap-x-10",
      )}
    >
      <div
        data-slot="page-content"
        className="flex min-w-0 flex-col gap-section"
      >
        {children}
      </div>
      <HelpMargin />
    </div>
  );
}

interface PageHeaderProps extends Omit<
  React.ComponentProps<"header">,
  "title" | "about"
> {
  /** The page's one title: the app's `PageTitle`, which also names the tab and takes focus. */
  title: React.ReactNode;
  /** Above the title, a pair step apart: the trail of pages above this one (`Breadcrumbs`). */
  before?: React.ReactNode;
  /** Beside the title on its line: a pending mark. */
  besideTitle?: React.ReactNode;
  /**
   * The page's note: what the page is for, in a sentence or two, when its picture and its title do
   * not say it. First in the help margin, or under the subtitle while "Show help" is pressed.
   */
  about?: React.ReactNode;
  /** Under the title, a pair step apart, in secondary text: "EXT4, 7.8 GiB". */
  subtitle?: React.ReactNode;
  /**
   * What the page says first, a group step under the title and a group step apart: the intro, the
   * status line, the page's own actions.
   */
  children?: React.ReactNode;
  /**
   * Beside the words on a wide page, under them on a narrow one: the thing drawn (a disk, an
   * array), with the few figures read off it. Aligned to the top of the title.
   */
  aside?: React.ReactNode;
}

/**
 * The top of a page: the trail of pages above it, the title and its subtitle close together, then
 * the intro. The page's note goes first in the margin, or under the subtitle while "Show help" is pressed; the
 * button ends the title line while the page's notes stand under their owners.
 */
function PageHeader({
  title,
  before,
  besideTitle,
  about,
  subtitle,
  aside,
  className,
  children,
  ...props
}: PageHeaderProps) {
  const hasAbout = about !== undefined && about !== null && about !== false;
  return (
    <HeaderFrame aside={aside} className={className} {...props}>
      <div className="flex min-w-0 flex-col gap-pair">
        {before}
        {/* "Show help" ends the title's first line; on a narrow page a long title takes the
            width and the button goes under it. */}
        <div className="flex min-w-0 flex-wrap items-start gap-x-3 gap-y-2 @min-[40rem]/page:flex-nowrap">
          <div className="flex min-w-0 flex-[1_1_auto] flex-wrap items-center gap-x-3 gap-y-2">
            {title}
            {besideTitle}
          </div>
          <ShowHelpButton className="mt-1 shrink-0" />
        </div>
        {subtitle ? (
          <div className="text-body text-muted-foreground">{subtitle}</div>
        ) : null}
        {hasAbout ? (
          <HelpNote kind="page" className="max-w-prose">
            {about}
          </HelpNote>
        ) : null}
      </div>
      {children}
    </HeaderFrame>
  );
}

function HeaderFrame({
  aside,
  className,
  children,
  ...props
}: React.ComponentProps<"header"> & { aside?: React.ReactNode }) {
  return (
    <header
      data-slot="page-header"
      className={cn(
        aside
          ? "grid min-w-0 grid-cols-1 items-start gap-section @min-[48rem]/page:grid-cols-[minmax(0,1fr)_auto] @min-[48rem]/page:gap-x-12"
          : "flex min-w-0 flex-col gap-group",
        className,
      )}
      {...props}
    >
      {aside ? (
        <>
          <div className="flex min-w-0 flex-col gap-group">{children}</div>
          <div data-slot="page-header-aside" className="min-w-0">
            {aside}
          </div>
        </>
      ) : (
        children
      )}
    </header>
  );
}

interface PageSectionProps extends Omit<
  React.ComponentProps<"section">,
  "title"
> {
  /** The section's heading, at the section step. Without one the section is a plain group. */
  heading?: React.ReactNode;
  /**
   * The heading's level: 2 under the page title; 3 for a part of another section, which sits two
   * group steps under what comes before it in that section, so it reads as a part and not as one
   * more paragraph.
   */
  headingLevel?: 2 | 3;
  /** Beside the heading on its line: a count, when it was read, a pending mark. */
  besideHeading?: React.ReactNode;
  /**
   * One or two sentences on what the section is for: the section's note, in the help margin under
   * the section's name, or under the heading while "Show help" is pressed. Without a heading, or with
   * `leadVisible`, always in view under the heading, a pair step apart.
   */
  lead?: React.ReactNode;
  /** Keep the lead in view under the heading ("must see"): it says something that changes, or must be read. */
  leadVisible?: boolean;
  /** An icon before the heading, in the area's colour: what the section is about, at a glance. */
  icon?: React.ReactElement;
  /**
   * A hairline above the section, setting it apart from what comes before: the section that wipes,
   * unmounts or deletes the page's object. The rule is as wide as the section, so give the section
   * the width of the content column above it (`max-w-3xl`, ...), never the full page.
   */
  ruled?: boolean;
}

/**
 * A section of a page on the page ground: its heading and lead close together, then its content a
 * group step under them, the things inside a group step apart. Sections are a section step apart
 * (`Page`). Named by its heading. A bare `h3` among its children (a part with no wrapper of its
 * own) also sits two group steps under what comes before it.
 */
function PageSection({
  heading,
  headingLevel = 2,
  besideHeading,
  lead,
  leadVisible = false,
  icon,
  ruled = false,
  className,
  children,
  ...props
}: PageSectionProps) {
  const headingId = React.useId();
  const Heading = headingLevel === 2 ? "h2" : "h3";
  const headed = heading !== undefined && heading !== null;
  const hasLead = lead !== undefined && lead !== null && lead !== false;
  // A lead that is not "must see" is the section's note.
  const noted = headed && hasLead && !leadVisible;
  const shownLead =
    hasLead && !noted ? (
      <div className="max-w-prose text-body">{lead}</div>
    ) : null;
  return (
    <section
      data-slot="page-section"
      data-headed={headed}
      data-ruled={ruled || undefined}
      aria-labelledby={headed ? headingId : undefined}
      className={cn(
        "flex min-w-0 flex-col gap-group [&>h3:not(:first-child)]:mt-group",
        headingLevel === 3 && "not-first:mt-group",
        ruled && "border-t border-border pt-6 compact:pt-5",
        className,
      )}
      {...props}
    >
      {headed ? (
        <HelpGroup name={heading}>
          <HelpOwner className="flex min-w-0 flex-col gap-pair">
            <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1">
              <div className="flex min-w-0 items-center gap-2">
                {icon ? <AreaTile size="section">{icon}</AreaTile> : null}
                <Heading
                  id={headingId}
                  className={
                    headingLevel === 2
                      ? "text-section text-foreground"
                      : "text-body font-semibold text-foreground"
                  }
                >
                  {heading}
                </Heading>
              </div>
              {besideHeading}
            </div>
            {noted ? (
              <HelpNote
                kind="section"
                heading={heading}
                className="max-w-prose"
              >
                {lead}
              </HelpNote>
            ) : (
              shownLead
            )}
          </HelpOwner>
          {children}
        </HelpGroup>
      ) : (
        <>
          {shownLead}
          {children}
        </>
      )}
    </section>
  );
}

/**
 * A thing and what belongs to it alone, a pair step apart: a table with its toolbar above and its
 * note below, a field with its help.
 */
function PairStack({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="pair-stack"
      className={cn("flex min-w-0 flex-col gap-pair", className)}
      {...props}
    />
  );
}

export { Page, PageHeader, PageSection, PairStack };
export type { PageHeaderProps, PageProps, PageSectionProps };
