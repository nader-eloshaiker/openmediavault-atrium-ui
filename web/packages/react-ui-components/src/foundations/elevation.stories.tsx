// SPDX-License-Identifier: GPL-3.0-or-later
// Elevation by meaning: every shadow token and the three surface utilities, each on the page ground
// of both themes, with its shadow read back.
import type { Meta, StoryObj } from "@storybook/react-vite";
import { cn } from "../utils";
import {
  Entry,
  EntryList,
  FoundationPage,
  FoundationSection,
  Prose,
  ReadingsProvider,
  ThemeGround,
} from "./foundations-kit";
import {
  groupsOn,
  manifest,
  tokensOf,
  UTILITY_ABOUT,
  type Token,
} from "./foundations-map";
import {
  colourValue,
  declaredOf,
  readingFacts,
  shortValue,
  useReading,
  type Probe,
} from "./foundations-values";

const SHADOWS = manifest.tokens.filter((t) => t.namespace === "shadow");
const SURFACES = manifest.utilities.filter((u) =>
  u.name.startsWith("surface-"),
);

/** The layers of a computed shadow, top-level commas only. */
function layers(value: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let current = "";
  for (const ch of value) {
    depth += ch === "(" ? 1 : ch === ")" ? -1 : 0;
    if (ch === "," && depth === 0) {
      out.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  out.push(current.trim());
  return out;
}

/**
 * A computed shadow as the layers that paint: Tailwind's empty ring and inset layers (transparent)
 * are left out, and each colour is written as hex with its alpha.
 */
function shadowValue(s: CSSStyleDeclaration): string {
  if (s.boxShadow === "none") {
    return "none";
  }
  const painted = layers(s.boxShadow)
    .map((layer) => {
      const colour = /^(rgba?\([^)]*\)|color\([^)]*\))\s*(.*)$/.exec(layer);
      return colour?.[1]
        ? { colour: colourValue(colour[1]), rest: colour[2] ?? "" }
        : { colour: "", rest: layer };
    })
    .filter((layer) => layer.colour !== "transparent")
    .map((layer) => `${layer.rest} ${layer.colour}`.trim());
  return painted.length > 0 ? painted.join(", ") : "none";
}

const PROBES: readonly Probe[] = [
  ...SHADOWS.map((t) => ({
    id: t.name,
    className: t.classes[0] ?? "",
    read: shadowValue,
  })),
  ...SURFACES.map((u) => ({
    id: u.name,
    className: u.name,
    read: (s: CSSStyleDeclaration) =>
      `${shadowValue(s)}${s.borderTopWidth !== "0px" ? `; edge ${s.borderTopWidth} ${colourValue(s.borderTopColor)}` : ""}`,
  })),
];

function Lifted({ cls, words }: { cls: string; words: string }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      {(["light", "dark"] as const).map((theme) => (
        <ThemeGround key={theme} theme={theme} className="p-5">
          <div
            className={cn(
              "rounded-card bg-surface px-3 py-4 text-sm text-foreground",
              cls,
            )}
          >
            {words}
          </div>
        </ThemeGround>
      ))}
    </div>
  );
}

const WORDS: Readonly<Record<string, string>> = {
  control: "Add disk",
  raised: "Data, EXT4",
  floating: "Wipe disk sdb?",
  selected: "Weekly",
  "selected-mark": "On",
  "surface-raised": "Data, EXT4",
  "surface-floating": "Wipe disk sdb?",
  "surface-popover": "Edit, Delete",
};

function ShadowEntry({ token }: { token: Token }) {
  const reading = useReading(token.name);
  const declared = declaredOf(token);
  const cls = token.classes[0] ?? "";
  return (
    <Entry
      name={cls}
      sample={<Lifted cls={cls} words={WORDS[token.key] ?? "Data"} />}
      facts={[
        { label: "Variable", value: declared.chain.join(" → ") },
        ...(declared.light === declared.dark
          ? [{ label: "Declared", value: shortValue(declared.light) }]
          : [
              { label: "Declared, light", value: shortValue(declared.light) },
              { label: "Declared, dark", value: shortValue(declared.dark) },
            ]),
        ...readingFacts(reading),
      ]}
    />
  );
}

function SurfaceEntry({ name, body }: { name: string; body: string }) {
  const reading = useReading(name);
  return (
    <Entry
      name={name}
      sample={<Lifted cls={name} words={WORDS[name] ?? "Data"} />}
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

function ElevationPage() {
  return (
    <ReadingsProvider probes={PROBES}>
      <FoundationPage
        title="Elevation"
        intro={
          <p>
            Three levels by meaning: the flat page ground, raised (cards,
            panels, tables) and floating (dialogs over the scrim, and popovers,
            menus and toasts with no scrim). No glow, blur or texture; the
            selected light is the one exception, tight and in the fill's own
            hue.
          </p>
        }
      >
        {groupsOn("elevation").map((group) => (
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
                <ShadowEntry key={t.name} token={t} />
              ))}
            </EntryList>
          </FoundationSection>
        ))}
        <FoundationSection
          heading="Surfaces"
          lead={
            <p className="text-muted-foreground">
              A ground and its shadow together, for what a component writes.
            </p>
          }
        >
          <EntryList label="Surfaces">
            {SURFACES.map((u) => (
              <SurfaceEntry key={u.name} name={u.name} body={u.body} />
            ))}
          </EntryList>
        </FoundationSection>
      </FoundationPage>
    </ReadingsProvider>
  );
}

const meta = {
  title: "Foundations/Elevation",
  parameters: { layout: "fullscreen" },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/** Every shadow and surface in both themes, read back from the page. */
export const EveryLevel: Story = {
  render: () => <ElevationPage />,
};
