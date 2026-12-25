// SPDX-License-Identifier: GPL-3.0-or-later
// Story frames for the Foundations pages: the page, its sections, the readings and the two layouts
// (a table of colours, a list of entries with a sample and its facts). Every value a page prints is
// either the declared value from css-ui-style's manifest or read back with getComputedStyle from an
// element that carries the class, under each theme and density, so a page cannot drift from what the
// stylesheet paints.
import * as React from "react";
import { Button } from "../components/button/button";
import {
  Page,
  PageHeader,
  PageSection,
} from "../components/page-layout/page-layout";
import { cn } from "../utils";
import {
  CONTEXTS,
  ReadingsContext,
  type ContextId,
  type Fact,
  type Probe,
  type Readings,
} from "./foundations-values";

// ─── The page ─────────────────────────────────────────────────────────────────────────────────────

export function FoundationPage({
  title,
  intro,
  children,
}: {
  title: string;
  intro: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-page px-4 py-8 text-body text-foreground sm:px-8 sm:py-10">
      <Page className="mx-auto max-w-6xl">
        <PageHeader title={<h1 className="text-title">{title}</h1>}>
          <div className="flex max-w-prose flex-col gap-group text-muted-foreground">
            {intro}
          </div>
        </PageHeader>
        {children}
      </Page>
    </div>
  );
}

export function FoundationSection({
  heading,
  lead,
  children,
}: {
  heading: string;
  lead: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <PageSection heading={heading} lead={lead} leadVisible>
      {children}
    </PageSection>
  );
}

/** Code in running text and in the facts: a class, a variable, a value. */
export function Code({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <code
      className={cn(
        "font-mono text-[0.92em] [overflow-wrap:anywhere] text-foreground",
        className,
      )}
    >
      {children}
    </code>
  );
}

/** A sentence from the map with `code` in backticks, drawn as text: never markup from a string. */
export function Prose({ text }: { text: string }) {
  // Keyed by where each part starts in the sentence, which is fixed.
  let at = 0;
  const parts = text.split(/(`[^`]+`)/g).map((part) => {
    const start = at;
    at += part.length;
    return { part, start };
  });
  return (
    <>
      {parts.map(({ part, start }) =>
        part.startsWith("`") && part.endsWith("`") ? (
          <Code key={start}>{part.slice(1, -1)}</Code>
        ) : (
          <React.Fragment key={start}>{part}</React.Fragment>
        ),
      )}
    </>
  );
}

// ─── Readings: what the browser resolved, under each theme and density ────────────────────────────

/**
 * Reads every probe once in each context: an element with the probe's class inside a `.light` or
 * `.dark` subtree at an explicit density, so neither the toolbar's theme nor its density decides
 * what a page prints. The elements are laid out but invisible and hidden from assistive technology.
 */
export function ReadingsProvider({
  probes,
  children,
}: {
  probes: readonly Probe[];
  children: React.ReactNode;
}) {
  const hostRef = React.useRef<HTMLDivElement>(null);
  const [readings, setReadings] = React.useState<Readings>(() => new Map());
  React.useLayoutEffect(() => {
    const host = hostRef.current;
    if (!host) {
      return;
    }
    const next = new Map<string, Record<ContextId, string>>();
    for (const context of CONTEXTS) {
      const frame = host.querySelector(`[data-context="${context.id}"]`);
      probes.forEach((probe, index) => {
        const element = frame?.children[index];
        if (!element) {
          return;
        }
        const entry = next.get(probe.id) ?? {
          light: "",
          dark: "",
          compact: "",
        };
        entry[context.id] = probe.read(getComputedStyle(element));
        next.set(probe.id, entry);
      });
    }
    setReadings(next);
  }, [probes]);
  return (
    <ReadingsContext value={readings}>
      <div
        ref={hostRef}
        aria-hidden="true"
        className="pointer-events-none invisible absolute size-0 overflow-hidden"
      >
        {CONTEXTS.map((context) => (
          <div
            key={context.id}
            data-context={context.id}
            data-density={context.density}
            className={cn(context.theme, "w-96")}
          >
            {probes.map((probe) => (
              <span key={probe.id} className={cn("block", probe.className)} />
            ))}
          </div>
        ))}
      </div>
      {children}
    </ReadingsContext>
  );
}

// ─── Facts: a label column and its values ─────────────────────────────────────────────────────────

export function Facts({ facts }: { facts: readonly Fact[] }) {
  return (
    <dl className="grid grid-cols-[7.5rem_minmax(0,1fr)] gap-x-4 gap-y-line text-sm">
      {facts.map((fact) => (
        <React.Fragment key={fact.label}>
          <dt className="text-tertiary-foreground">{fact.label}</dt>
          <dd className="min-w-0 font-mono [overflow-wrap:anywhere] text-foreground">
            {fact.value}
          </dd>
        </React.Fragment>
      ))}
    </dl>
  );
}

// ─── The list of entries ──────────────────────────────────────────────────────────────────────────

export function EntryList({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <ul aria-label={label} className="flex flex-col">
      {children}
    </ul>
  );
}

/** One entry: its name, a live sample, then its facts beside or under it. */
export function Entry({
  name,
  sample,
  facts,
  children,
}: {
  name: string;
  sample?: React.ReactNode;
  facts: readonly Fact[];
  children?: React.ReactNode;
}) {
  return (
    <li className="grid gap-x-8 gap-y-group border-t border-border py-group md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <div className="flex min-w-0 flex-col gap-pair">
        <p className="font-mono text-sm font-medium [overflow-wrap:anywhere] text-foreground">
          {name}
        </p>
        {sample}
      </div>
      <div className="flex min-w-0 flex-col gap-pair">
        <Facts facts={facts} />
        {children}
      </div>
    </li>
  );
}

/** A sample in one theme, on that theme's page ground, as a page shows it. */
export function ThemeGround({
  theme,
  className,
  children,
}: {
  theme: "light" | "dark";
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        theme,
        "min-w-0 rounded-control bg-page p-3 text-foreground ring-1 ring-border",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function PlayButton({
  name,
  onPress,
}: {
  name: string;
  onPress: () => void;
}) {
  return (
    <Button
      variant="neutral"
      size="sm"
      aria-label={`Play ${name}`}
      onClick={onPress}
      className="self-start"
    >
      Play
    </Button>
  );
}
