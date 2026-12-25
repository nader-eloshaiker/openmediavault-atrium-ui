// SPDX-License-Identifier: GPL-3.0-or-later
// Every type token: the named and plain steps with what each carries, the families, the weights,
// the line heights and the font features, and tabular figures beside proportional ones. Sizes are
// read back from an element with the class in each density.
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
  VARIABLE_HOMES,
  type Token,
} from "./foundations-map";
import {
  declaredOf,
  readingFacts,
  useReading,
  variableProbe,
  type Fact,
  type Probe,
} from "./foundations-values";

const TYPE = manifest.tokens.filter((t) =>
  ["text", "font", "font-weight", "leading"].includes(t.namespace),
);
const HOMES = VARIABLE_HOMES.filter((h) => h.page === "type");
const VARIABLES = manifest.variables.filter((v) =>
  HOMES.some((h) => h.match.test(v.name)),
);

const READ: Readonly<Record<string, (s: CSSStyleDeclaration) => string>> = {
  text: (s) =>
    `${s.fontSize}, line height ${s.lineHeight}, tracking ${s.letterSpacing === "normal" ? "none" : s.letterSpacing}, weight ${s.fontWeight}`,
  font: (s) => s.fontFamily,
  "font-weight": (s) => s.fontWeight,
  leading: (s) => s.lineHeight,
};

const PROBES: readonly Probe[] = [
  ...TYPE.map((token) => ({
    id: token.name,
    className: cn(
      token.classes[0],
      token.namespace === "leading" && "text-body",
    ),
    read: READ[token.namespace] ?? (() => ""),
  })),
  ...VARIABLES.map((v) => variableProbe(v.name)),
];

const SAMPLE: Readonly<Record<string, string>> = {
  hero: "Your NAS is healthy",
  display: "2 disks need you",
  figure: "3.6 TiB",
  title: "Shared folders",
  section: "Windows file sharing (SMB)",
  body: "The shared folder media lives on the file system data, on disk sdb.",
  caption: "Last checked 4 minutes ago",
};

function TypeEntry({ token }: { token: Token }) {
  const reading = useReading(token.name);
  const declared = declaredOf(token);
  const cls = token.classes[0] ?? "";
  const parts = Object.entries(token.parts).map(([part, value]) => ({
    label: part.replace(/-/g, " ").replace(/^./, (c) => c.toUpperCase()),
    value,
  }));
  const facts: Fact[] = [
    { label: "Variable", value: declared.chain.join(" → ") },
    { label: "Declared", value: declared.light },
    ...(declared.compact !== declared.light
      ? [{ label: "Declared, compact", value: declared.compact }]
      : []),
    ...parts,
    ...readingFacts(reading),
  ];
  const text =
    token.namespace === "text"
      ? (SAMPLE[token.key] ?? "Disk sdb, 3.6 TiB, 34 °C")
      : token.namespace === "font"
        ? token.key === "mono"
          ? "/dev/disk/by-uuid/0a1b2c3d, sda1 sdl Il1 0O"
          : "Wipe disk sdb? Il1 0O"
        : "The file system data holds 2.1 TiB of 3.6 TiB.";
  return (
    <Entry
      name={cls}
      facts={facts}
      sample={
        <p
          className={cn(
            "max-w-full [overflow-wrap:anywhere] text-foreground",
            cls,
            token.namespace === "leading" && "max-w-80",
          )}
        >
          {text}
        </p>
      }
    />
  );
}

function VariableEntry({ name }: { name: string }) {
  const reading = useReading(name);
  return (
    <Entry
      name={name}
      facts={[
        {
          label: "Declared",
          value:
            manifest.variables.find((v) => v.name === name)?.declared[0]
              ?.value ?? "",
        },
        ...readingFacts(reading),
      ]}
    />
  );
}

function Figures() {
  return (
    <FoundationSection
      heading="Tabular figures"
      lead={
        <p className="text-muted-foreground">
          <Code>tabular-nums</Code> where numbers align in a column or update in
          place, so a live value does not jitter. It is never global.
        </p>
      }
    >
      <div className="grid gap-group sm:grid-cols-2">
        {(
          [
            ["Proportional", ""],
            ["tabular-nums", "tabular-nums"],
          ] as const
        ).map(([label, cls]) => (
          <div key={label} className="flex flex-col gap-line">
            <p className="text-sm text-tertiary-foreground">{label}</p>
            <ul className={cn("flex flex-col text-end font-readout", cls)}>
              <li>1,111.1 GiB</li>
              <li>888.8 GiB</li>
              <li>10.4 MB/s</li>
            </ul>
          </div>
        ))}
      </div>
    </FoundationSection>
  );
}

function TypePage() {
  return (
    <ReadingsProvider probes={PROBES}>
      <FoundationPage
        title="Type"
        intro={
          <p>
            IBM Plex Sans and IBM Plex Mono, bundled with the interface. Every
            text step, family, weight and line height the stylesheet configures,{" "}
            {TYPE.length} tokens, with what each declares and what the browser
            resolved in comfortable and compact density. Table headers and
            labels are sentence case at regular weight: no uppercase, no
            letter-spacing, no italics.
          </p>
        }
      >
        {groupsOn("type").map((group) => (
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
                <TypeEntry key={token.name} token={token} />
              ))}
            </EntryList>
          </FoundationSection>
        ))}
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
        <Figures />
      </FoundationPage>
    </ReadingsProvider>
  );
}

const meta = {
  title: "Foundations/Type",
  parameters: { layout: "fullscreen" },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/** Every type token, with its sample, what it declares and what the browser resolved. */
export const EveryStep: Story = {
  render: () => <TypePage />,
};
