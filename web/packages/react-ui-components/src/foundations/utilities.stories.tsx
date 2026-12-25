// SPDX-License-Identifier: GPL-3.0-or-later
// The utilities, variants and theme resets the stylesheet adds to Tailwind: each @utility with what
// it does, its declarations as the stylesheet writes them and a live sample; each @custom-variant;
// and each namespace the theme empties, so a class outside the system generates nothing.
import type { Meta, StoryObj } from "@storybook/react-vite";
import * as React from "react";
import { cn } from "../utils";
import {
  Code,
  Entry,
  EntryList,
  FoundationPage,
  FoundationSection,
  PlayButton,
  Prose,
} from "./foundations-kit";
import {
  manifest,
  RESET_ABOUT,
  UTILITY_ABOUT,
  VARIANT_ABOUT,
} from "./foundations-map";
import { usePlay } from "./foundations-values";

function Box({ cls, children }: { cls: string; children: React.ReactNode }) {
  return (
    <div className={cn("w-fit px-4 py-3 text-sm text-foreground", cls)}>
      {children}
    </div>
  );
}

function Played({
  name,
  children,
}: {
  name: string;
  children: (on: boolean) => React.ReactNode;
}) {
  const { run, play } = usePlay();
  return (
    <div className="flex flex-wrap items-center gap-4">
      <PlayButton name={name} onPress={play} />
      <div key={run} className="min-w-0">
        {children(run > 0)}
      </div>
    </div>
  );
}

/** A live sample per utility. A utility without one shows its declarations only. */
const SAMPLES: Readonly<Record<string, () => React.ReactNode>> = {
  stagger: () => (
    <Played name="stagger">
      {(on) => (
        <ul className="flex flex-col gap-line">
          {["sda", "sdb", "sdc", "sdd"].map((disk, index) => (
            <li
              key={disk}
              // --stagger-index is set through the CSSOM, as the stylesheet asks.
              style={{ "--stagger-index": index } as React.CSSProperties}
              className={cn(
                "w-fit rounded-control bg-muted-strong px-3 py-1 text-sm",
                on && "stagger animate-rise",
              )}
            >
              Disk {disk}
            </li>
          ))}
        </ul>
      )}
    </Played>
  ),
  "rounded-control": () => (
    <Box cls="rounded-control border border-border-control bg-surface">
      Add disk
    </Box>
  ),
  "rounded-control-inner": () => (
    <div className="w-fit rounded-control border border-border-control p-0">
      <div className="rounded-control-inner bg-selected-fill px-4 py-2 text-sm text-selected-fill-foreground">
        Weekly
      </div>
    </div>
  ),
  "rounded-card": () => (
    <Box cls="rounded-card border border-border bg-surface">Data, EXT4</Box>
  ),
  "rounded-e-control": () => (
    <div className="flex w-fit">
      <span className="border border-e-0 border-border-control bg-surface px-3 py-2 font-mono text-sm">
        192.0.2.20
      </span>
      <Box cls="rounded-e-control border border-border-control bg-muted-strong py-2">
        Copy
      </Box>
    </div>
  ),
  "rounded-e-card": () => (
    <Box cls="rounded-e-card border border-border bg-surface">
      Drawer against the start edge
    </Box>
  ),
  "surface-raised": () => (
    <Box cls="surface-raised rounded-card">Data, EXT4, 2.1 TiB free</Box>
  ),
  "surface-floating": () => (
    <Box cls="surface-floating rounded-card">Wipe disk sdb?</Box>
  ),
  "surface-popover": () => (
    <Box cls="surface-popover rounded-card">Edit, Delete</Box>
  ),
  "animate-pending-apply": () => (
    <Played name="animate-pending-apply">
      {(on) => (
        <div className="h-1 w-64 rounded-full bg-pending-wash">
          <div
            className={cn(
              "h-1 origin-left rounded-full bg-pending-stroke",
              on ? "animate-pending-apply" : "scale-x-[0.94]",
            )}
          />
        </div>
      )}
    </Played>
  ),
  "grow-box": () => (
    <Played name="grow-box">
      {(on) => (
        <svg viewBox="0 0 64 32" className="h-8 w-16" aria-hidden="true">
          {[8, 20, 14, 26].map((h, i) => (
            <rect
              key={h}
              x={4 + i * 15}
              y={32 - h}
              width={10}
              height={h}
              className={cn(
                "fill-series-1",
                on && "grow-box origin-bottom animate-grow-y",
              )}
            />
          ))}
        </svg>
      )}
    </Played>
  ),
  "line-draw": () => (
    <Played name="line-draw">
      {(on) => (
        <svg viewBox="0 0 160 24" className="h-6 w-40" aria-hidden="true">
          <path
            d="M2 20 C 40 20, 50 4, 80 4 S 120 20, 158 20"
            pathLength={1}
            className={cn(
              "fill-none stroke-art-path [stroke-width:2.5]",
              on && "line-draw",
            )}
          />
        </svg>
      )}
    </Played>
  ),
  "travel-dash": () => (
    <Played name="travel-dash">
      {(on) => (
        <svg viewBox="0 0 160 16" className="h-4 w-40" aria-hidden="true">
          <path
            d="M4 8h152"
            className="fill-none stroke-art-line [stroke-width:2]"
          />
          {on ? (
            <path
              d="M4 8h152"
              pathLength={70}
              className="travel-dash fill-none stroke-art-path [stroke-width:4]"
            />
          ) : null}
        </svg>
      )}
    </Played>
  ),
};

const VARIANT_SAMPLES: Readonly<Record<string, () => React.ReactNode>> = {
  dark: () => (
    <p className="text-sm">
      This page is in the <span className="dark:hidden">light</span>
      <span className="hidden dark:inline">dark</span> theme.
    </p>
  ),
  compact: () => (
    <div className="flex flex-col gap-line text-sm">
      {(["comfortable", "compact"] as const).map((density) => (
        <p key={density} data-density={density}>
          In {density}: <span className="compact:hidden">comfortable</span>
          <span className="hidden compact:inline">compact</span> is read.
        </p>
      ))}
    </div>
  ),
  stacked: () => (
    <div data-stacked="" className="text-sm">
      <p className="stacked:font-medium">
        Inside a frame with data-stacked: this line is medium weight.
      </p>
    </div>
  ),
  unstacked: () => (
    <div className="text-sm">
      <p className="unstacked:font-medium">
        Outside one: this line is medium weight.
      </p>
    </div>
  ),
};

function UtilitiesPage() {
  return (
    <FoundationPage
      title="Utilities"
      intro={
        <p>
          The {manifest.utilities.length} utilities, {manifest.variants.length}{" "}
          variants and {manifest.resets.length} theme resets the stylesheet adds
          to Tailwind, read from its files. The token utilities (
          <Code>bg-page</Code>, <Code>p-card</Code>, <Code>text-title</Code>)
          are on the other Foundations pages.
        </p>
      }
    >
      <FoundationSection
        heading="Utilities"
        lead={
          <p className="text-muted-foreground">
            Each with its job, a sample and its declarations.
          </p>
        }
      >
        <EntryList label="Utilities">
          {manifest.utilities.map((u) => (
            <Entry
              key={u.name}
              name={u.name}
              sample={SAMPLES[u.name]?.()}
              facts={[
                {
                  label: "Job",
                  value: (
                    <span className="font-sans">
                      <Prose text={UTILITY_ABOUT[u.name] ?? ""} />
                    </span>
                  ),
                },
                { label: "File", value: u.file },
              ]}
            >
              <pre className="font-mono text-xs whitespace-pre-wrap text-tertiary-foreground">
                {u.body}
              </pre>
            </Entry>
          ))}
        </EntryList>
      </FoundationSection>
      <FoundationSection
        heading="Variants"
        lead={
          <p className="text-muted-foreground">
            Written before a class: <Code>dark:hidden</Code>,{" "}
            <Code>compact:gap-2</Code>. Each has zero specificity.
          </p>
        }
      >
        <EntryList label="Variants">
          {manifest.variants.map((v) => (
            <Entry
              key={v.name}
              name={`${v.name}:`}
              sample={VARIANT_SAMPLES[v.name]?.()}
              facts={[
                {
                  label: "Job",
                  value: (
                    <span className="font-sans">
                      <Prose text={VARIANT_ABOUT[v.name] ?? ""} />
                    </span>
                  ),
                },
                { label: "File", value: v.file },
              ]}
            />
          ))}
        </EntryList>
      </FoundationSection>
      <FoundationSection
        heading="What the theme removes"
        lead={
          <p className="text-muted-foreground">
            Tailwind's own values in these namespaces are emptied before the
            tokens fill them again, so a class outside the system generates
            nothing instead of a value the style guide forbids.
          </p>
        }
      >
        <EntryList label="Theme resets">
          {manifest.resets.map((r) => (
            <Entry
              key={r.name}
              name={r.name}
              facts={[
                {
                  label: "Why",
                  value: (
                    <span className="font-sans">
                      <Prose text={RESET_ABOUT[r.name] ?? ""} />
                    </span>
                  ),
                },
                { label: "File", value: r.file },
              ]}
            />
          ))}
        </EntryList>
      </FoundationSection>
    </FoundationPage>
  );
}

const meta = {
  title: "Foundations/Utilities",
  parameters: { layout: "fullscreen" },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/** Every utility, variant and theme reset the stylesheet adds. */
export const EveryUtility: Story = {
  render: () => <UtilitiesPage />,
};
