// SPDX-License-Identifier: GPL-3.0-or-later
import * as React from "react";
import { cn } from "../../utils";
import { AreaTile } from "../area-tile/area-tile";
import { Explain, ExplainText } from "../explain/explain";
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
import { useUiWords } from "../ui-provider/ui-words";

/*
 * The spacing rule (style guide 4.7) as page structure. Four steps, each one level of the hierarchy:
 * `line` between the lines of one thing, `pair` between a heading or a table and what belongs to it
 * alone, `group` between the things of one section, `section` between the sections of a page. The
 * page's header is its first section. Every step follows the density.
 */

interface PageProps extends React.ComponentProps<"div"> {
  /**
   * The page's explanations are notes (the help margin pilot): "auto" puts them in a margin beside
   * the content where the page is 900px or wider, and under their owners, behind "Show help", where it
   * is not; "inline" always under their owners. Left out, the page keeps the (i).
   */
  help?: "auto" | "inline";
  /** With `help`: the margin's name for assistive technology, "Help for Date and time". */
  helpLabel?: string;
  /** With `help`: "Show help" starts pressed (a create form). */
  helpStartShown?: boolean;
  /**
   * The page's header (`PageHeader`), first, across the page. With `help` give it here, so the
   * children are the content that the margin stands beside. Without `help` it is simply first.
   */
  header?: React.ReactNode;
}

/**
 * The page: its header, then its sections, a section step apart. A section with no heading straight
 * under the header (a list page's table and its toolbar) sits two group steps under it instead: with
 * no heading of its own to open it, a full section step would cut it off from the page it belongs to.
 *
 * With `help`, the `header` stands across the page; the children are its content, which keeps a
 * settings form's measure (48rem), with the help margin beside it when there is room.
 */
function Page({
  help,
  helpLabel,
  helpStartShown,
  header,
  className,
  children,
  ...props
}: PageProps) {
  if (help !== undefined) {
    return (
      <HelpPage
        help={help}
        label={helpLabel ?? ""}
        startShown={helpStartShown}
        header={header}
        className={className}
        {...props}
      >
        {children}
      </HelpPage>
    );
  }
  return (
    <div
      data-slot="page"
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
  );
}

/** The region where the margin fits beside a settings form (proposal 4.2), as the form rail's. */
const MARGIN_MIN_WIDTH = 900;

function HelpPage({
  help,
  label,
  startShown,
  header,
  className,
  children,
  ref,
  ...props
}: Omit<PageProps, "help" | "helpLabel" | "helpStartShown"> & {
  help: "auto" | "inline";
  label: string;
  startShown: boolean | undefined;
}) {
  const ownRef = React.useRef<HTMLDivElement | null>(null);
  const wide = useFormLayoutWide(ownRef, MARGIN_MIN_WIDTH);
  const home = help === "auto" && wide ? "margin" : "inline";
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
  /** Above the title, a pair step apart: the parent page's link (`Breadcrumbs`). */
  before?: React.ReactNode;
  /** Beside the title on its line: a pending mark. */
  besideTitle?: React.ReactNode;
  /**
   * What the page is for, in a sentence or two: behind an (i) beside the title (owner, 2026-12-07),
   * and in the page for assistive technology. The page's picture and its title say it first.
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

/** The top of a page: the parent's link, the title and its subtitle close together, then the intro. */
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
  const uiWords = useUiWords();
  const help = React.use(HelpContext);
  if (help !== null) {
    return (
      <HelpPageHeader
        title={title}
        before={before}
        besideTitle={besideTitle}
        about={about}
        subtitle={subtitle}
        aside={aside}
        className={className}
        {...props}
      >
        {children}
      </HelpPageHeader>
    );
  }
  const words = (
    <>
      <div className="flex min-w-0 flex-col gap-pair">
        {before}
        {besideTitle || about ? (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {about ? (
              <div className="flex min-w-0 items-center gap-1.5">
                {title}
                <Explain
                  label={uiWords.explainPage}
                  className="size-7 [&_svg]:size-5"
                >
                  {about}
                </Explain>
              </div>
            ) : (
              title
            )}
            {besideTitle}
          </div>
        ) : (
          title
        )}
        {about ? <ExplainText>{about}</ExplainText> : null}
        {subtitle ? (
          <div className="text-body text-muted-foreground">{subtitle}</div>
        ) : null}
      </div>
      {children}
    </>
  );
  return (
    <HeaderFrame aside={aside} className={className} {...props}>
      {words}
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

/**
 * The header of a page with notes: no (i). The page's note goes first in the margin, or under the
 * subtitle while "Show help" is pressed; the button ends the title line while the notes stand inline.
 */
function HelpPageHeader({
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
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          {title}
          {besideTitle}
          <ShowHelpButton className="ms-auto" />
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
   * One or two sentences on what the section is for: behind an (i) beside the heading (owner,
   * 2026-12-07), and in the page for assistive technology. Without a heading, or with `leadVisible`,
   * under the heading a pair step apart.
   */
  lead?: React.ReactNode;
  /** Keep the lead in view under the heading: it says something that changes, or must be read. */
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
  const helped = React.use(HelpContext) !== null;
  const tucked =
    !helped && headed && lead !== undefined && lead !== null && !leadVisible;
  // With notes, a lead that is not "must see" is the section's note.
  const noted =
    helped && headed && lead !== undefined && lead !== null && !leadVisible;
  if (noted || (helped && headed)) {
    return (
      <section
        data-slot="page-section"
        data-headed={headed}
        data-ruled={ruled || undefined}
        aria-labelledby={headingId}
        className={cn(
          "flex min-w-0 flex-col gap-group [&>h3:not(:first-child)]:mt-group",
          headingLevel === 3 && "not-first:mt-group",
          ruled && "border-t border-border pt-6 compact:pt-5",
          className,
        )}
        {...props}
      >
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
            ) : lead ? (
              <div className="max-w-prose text-body">{lead}</div>
            ) : null}
          </HelpOwner>
          {children}
        </HelpGroup>
      </section>
    );
  }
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
      {headed || lead ? (
        <div className="flex min-w-0 flex-col gap-pair">
          {headed ? (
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
                {tucked ? <Explain nameId={headingId}>{lead}</Explain> : null}
              </div>
              {besideHeading}
            </div>
          ) : null}
          {tucked ? (
            <ExplainText>{lead}</ExplainText>
          ) : lead ? (
            <div className="max-w-prose text-body">{lead}</div>
          ) : null}
        </div>
      ) : null}
      {children}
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
