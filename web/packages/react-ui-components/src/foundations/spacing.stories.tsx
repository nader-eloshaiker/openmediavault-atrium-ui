// SPDX-License-Identifier: GPL-3.0-or-later
// Every spacing token: the 4px base and its steps, the spacing rule, the density values and the
// control heights, each drawn as a bar in comfortable and compact density and read back.
import type { Meta, StoryObj } from "@storybook/react-vite";
import { cn } from "../utils";
import {
  Entry,
  EntryList,
  FoundationPage,
  FoundationSection,
  Prose,
  ReadingsProvider,
} from "./foundations-kit";
import { groupsOn, manifest, tokensOf, type Token } from "./foundations-map";
import {
  declaredOf,
  readingFacts,
  useReading,
  type Probe,
} from "./foundations-values";

const SPACING = manifest.tokens.filter((t) => t.namespace === "spacing");

/** The steps of the base the style guide allows (4.2), as literal classes. */
const STEPS = [
  { cls: "w-1", n: 1 },
  { cls: "w-2", n: 2 },
  { cls: "w-3", n: 3 },
  { cls: "w-4", n: 4 },
  { cls: "w-6", n: 6 },
  { cls: "w-8", n: 8 },
  { cls: "w-12", n: 12 },
] as const;

const widthClass = (token: Token) =>
  token.classes.find((c) => c.startsWith("w-")) ?? "w-1";

const PROBES: readonly Probe[] = SPACING.map((token) => ({
  id: token.name,
  className: token.key ? widthClass(token) : "w-1",
  read: (style) => style.width,
}));

function Bar({ cls, label }: { cls: string; label: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="w-24 shrink-0 text-sm text-tertiary-foreground">
        {label}
      </span>
      <span
        aria-hidden="true"
        className={cn("h-3 rounded-sm bg-selected-mark", cls)}
      />
    </div>
  );
}

function SpacingEntry({ token }: { token: Token }) {
  const reading = useReading(token.name);
  const declared = declaredOf(token);
  if (!token.key) {
    return (
      <Entry
        name="p-<n>, m-<n>, gap-<n>, w-<n>, h-<n>"
        facts={[
          { label: "Variable", value: token.name },
          { label: "Declared", value: token.value },
          ...readingFacts(reading),
        ]}
        sample={
          <div className="flex flex-col gap-line">
            {STEPS.map((step) => (
              <Bar
                key={step.cls}
                cls={step.cls}
                label={`${step.cls}, ${String(step.n * 4)}px`}
              />
            ))}
          </div>
        }
      />
    );
  }
  const cls = widthClass(token);
  return (
    <Entry
      name={token.classes.join(", ")}
      facts={[
        { label: "Variable", value: declared.chain.join(" → ") },
        { label: "Declared", value: declared.light },
        ...(declared.compact !== declared.light
          ? [{ label: "Declared, compact", value: declared.compact }]
          : []),
        ...readingFacts(reading),
      ]}
      sample={
        <div className="flex flex-col gap-line">
          <div data-density="comfortable">
            <Bar cls={cls} label="Comfortable" />
          </div>
          <div data-density="compact">
            <Bar cls={cls} label="Compact" />
          </div>
        </div>
      }
    />
  );
}

function SpacingPage() {
  return (
    <ReadingsProvider probes={PROBES}>
      <FoundationPage
        title="Spacing"
        intro={
          <p>
            Every spacing token, {SPACING.length} of them. Each named one is a
            utility under every spacing prefix (padding, margin, gap, width,
            height, size and inset) and follows the density: a page never writes
            a fixed value for card padding, a table cell or a control.
          </p>
        }
      >
        {groupsOn("spacing").map((group) => (
          <FoundationSection
            key={group.id}
            heading={group.name}
            lead={
              <p className="text-muted-foreground">
                <Prose text={group.about} />
              </p>
            }
          >
            <EntryList label={group.name}>
              {tokensOf(group.id).map((token) => (
                <SpacingEntry key={token.name} token={token} />
              ))}
            </EntryList>
          </FoundationSection>
        ))}
      </FoundationPage>
    </ReadingsProvider>
  );
}

const meta = {
  title: "Foundations/Spacing",
  parameters: { layout: "fullscreen" },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/** Every spacing token in both densities, read back from the page. */
export const EverySpacing: Story = {
  render: () => <SpacingPage />,
};
