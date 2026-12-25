// SPDX-License-Identifier: GPL-3.0-or-later
// Every corner: the radius tokens, the corner utilities interface chrome takes, and the squircle
// radii they switch to where the browser supports `corner-shape`. Each corner is read back.
import type { Meta, StoryObj } from "@storybook/react-vite";
import { cn } from "../utils";
import {
  Code,
  Entry,
  EntryList,
  FoundationPage,
  FoundationSection,
  Prose,
  ReadingsProvider,
} from "./foundations-kit";
import {
  groupsOn,
  manifest,
  tokensOf,
  UTILITY_ABOUT,
  VARIABLE_HOMES,
} from "./foundations-map";
import {
  readingFacts,
  useReading,
  variableProbe,
  type Probe,
} from "./foundations-values";

const RADII = manifest.tokens.filter((t) => t.namespace === "radius");
const CORNERS = manifest.utilities.filter((u) => u.name.startsWith("rounded-"));
const HOMES = VARIABLE_HOMES.filter((h) => h.page === "radius");
const VARIABLES = manifest.variables.filter((v) =>
  HOMES.some((h) => h.match.test(v.name)),
);

/** The four corners, one value where they agree; and the corner shape where there is one. */
function corners(style: CSSStyleDeclaration): string {
  const all = [
    style.borderStartStartRadius,
    style.borderStartEndRadius,
    style.borderEndEndRadius,
    style.borderEndStartRadius,
  ];
  const radius = all.every((c) => c === all[0])
    ? (all[0] ?? "")
    : `start ${all[0] ?? ""}, end ${all[1] ?? ""}`;
  // Chromium reports the keywords as superellipse(): 1 is round, 2 is the squircle.
  const shape = style
    .getPropertyValue("corner-shape")
    .trim()
    .replace("superellipse(2)", "squircle")
    .replace("superellipse(1)", "round");
  return shape && shape !== "round" ? `${radius}, ${shape}` : radius;
}

const PROBES: readonly Probe[] = [
  ...RADII.map((t) => ({
    id: t.name,
    className: t.classes[0] ?? "",
    read: corners,
  })),
  ...CORNERS.map((u) => ({ id: u.name, className: u.name, read: corners })),
  ...VARIABLES.map((v) => variableProbe(v.name)),
];

function Corner({ cls }: { cls: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "border-2 border-border-control bg-muted",
        cls === "rounded-full" ? "size-14" : "h-14 w-24",
        cls,
      )}
    />
  );
}

function TokenEntry({
  name,
  cls,
  declared,
}: {
  name: string;
  cls: string;
  declared: string;
}) {
  const reading = useReading(name);
  return (
    <Entry
      name={cls}
      sample={<Corner cls={cls} />}
      facts={[
        { label: "Variable", value: name },
        { label: "Declared", value: declared },
        ...readingFacts(reading),
      ]}
    />
  );
}

function UtilityEntry({ name, body }: { name: string; body: string }) {
  const reading = useReading(name);
  return (
    <Entry
      name={name}
      sample={<Corner cls={name} />}
      facts={[
        {
          label: "Job",
          value: (
            <span className="font-sans">
              <Prose text={UTILITY_ABOUT[name] ?? ""} />
            </span>
          ),
        },
        ...readingFacts(reading),
      ]}
    >
      <pre className="font-mono text-xs whitespace-pre-wrap text-tertiary-foreground">
        {body}
      </pre>
    </Entry>
  );
}

function VariableEntry({ name }: { name: string }) {
  const reading = useReading(name);
  return (
    <Entry
      name={name}
      facts={[
        {
          label: "Read by",
          value:
            manifest.variables
              .find((v) => v.name === name)
              ?.readBy.join(", ") ?? "",
        },
        ...readingFacts(reading),
      ]}
    />
  );
}

function RadiusPage() {
  return (
    <ReadingsProvider probes={PROBES}>
      <FoundationPage
        title="Radius"
        intro={
          <p>
            One radius per kind of thing, subtle since the owner's choice of
            2026-12-23. Controls take <Code>rounded-control</Code> and cards{" "}
            <Code>rounded-card</Code>; no <Code>rounded-md</Code>,{" "}
            <Code>rounded-lg</Code> or arbitrary radius on interface chrome. A
            nested corner is the outer one less the padding. A status is never a
            pill.
          </p>
        }
      >
        {groupsOn("radius").map((group) => (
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
              {tokensOf(group.id).map((t) => (
                <TokenEntry
                  key={t.name}
                  name={t.name}
                  cls={t.classes[0] ?? ""}
                  declared={t.value}
                />
              ))}
            </EntryList>
          </FoundationSection>
        ))}
        <FoundationSection
          heading="Corner utilities"
          lead={
            <p className="text-muted-foreground">
              What interface chrome writes. Native CSS only, so borders, shadows
              and the focus outline follow the squircle; where the browser has
              no <Code>corner-shape</Code> the corner is round and nothing
              depends on the difference.
            </p>
          }
        >
          <EntryList label="Corner utilities">
            {CORNERS.map((u) => (
              <UtilityEntry key={u.name} name={u.name} body={u.body} />
            ))}
          </EntryList>
        </FoundationSection>
        {HOMES.map((home) => (
          <FoundationSection
            key={home.name}
            heading={home.name}
            lead={
              <p className="text-muted-foreground">
                <Prose text={home.about} />
              </p>
            }
          >
            <EntryList label={home.name}>
              {VARIABLES.filter((v) => home.match.test(v.name)).map((v) => (
                <VariableEntry key={v.name} name={v.name} />
              ))}
            </EntryList>
          </FoundationSection>
        ))}
      </FoundationPage>
    </ReadingsProvider>
  );
}

const meta = {
  title: "Foundations/Radius",
  parameters: { layout: "fullscreen" },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/** Every radius token and corner utility, read back from the page. */
export const EveryCorner: Story = {
  render: () => <RadiusPage />,
};
