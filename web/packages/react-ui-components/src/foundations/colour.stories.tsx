// SPDX-License-Identifier: GPL-3.0-or-later
// Every colour token the stylesheet configures, in the groups of the style guide: the semantic roles
// components read, the shadcn names mapped onto them, then the primitives. The list is css-ui-style's
// generated manifest; each value is read back from a swatch painted with the token's class in each
// theme. Words are drawn in their own ground's pair (a label on its wash, ink on its fill), so a
// swatch never shows a pair the colour audit does not hold.
import type { Meta, StoryObj } from "@storybook/react-vite";
import { cn } from "../utils";
import {
  Code,
  FoundationPage,
  FoundationSection,
  Prose,
  ReadingsProvider,
} from "./foundations-kit";
import {
  groupsOn,
  manifest,
  tokensOf,
  type Token,
  type TokenGroup,
} from "./foundations-map";
import {
  colourValue,
  declaredOf,
  shortValue,
  useReading,
  type Probe,
} from "./foundations-values";

const COLOURS = manifest.tokens.filter((t) => t.namespace === "color");
const KEYS = new Set(COLOURS.map((t) => t.key));

const PROBES: readonly Probe[] = COLOURS.map((token) => ({
  id: token.name,
  className: `bg-${token.key}`,
  read: (style) => colourValue(style.backgroundColor),
}));

/**
 * The ground a word colour is read on, by the families' own names: `ok-foreground` on the `ok` fill,
 * `ok-label` on the `ok-wash`, `selected-label` on the `selected` tint, other words on the page.
 * Null for a colour that is not for words.
 */
function groundOf(key: string): string | null {
  if (key === "foreground" || key === "link" || key === "terminal-muted") {
    return key === "terminal-muted" ? "terminal" : "page";
  }
  const foreground = /^(.*)-foreground$/.exec(key)?.[1];
  if (foreground !== undefined) {
    return KEYS.has(foreground) ? foreground : "page";
  }
  const label = /^(.*)-label$/.exec(key)?.[1];
  if (label !== undefined) {
    return KEYS.has(`${label}-wash`)
      ? `${label}-wash`
      : KEYS.has(label)
        ? label
        : "page";
  }
  if (
    /^area(-(brand|storage|network|users|services|system))?(-title)?$/.test(key)
  ) {
    return "page";
  }
  return null;
}

function Swatch({
  token,
  theme,
  word,
}: {
  token: Token;
  theme: "light" | "dark";
  word: string;
}) {
  const reading = useReading(token.name);
  const ground = groundOf(token.key);
  return (
    <div
      className={cn(
        theme,
        "flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1.5 rounded-control bg-page p-2 ring-1 ring-border",
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "size-7 shrink-0 rounded-sm ring-1 ring-border",
          `bg-${token.key}`,
        )}
      />
      <span className="min-w-0 font-mono text-xs text-muted-foreground tabular-nums">
        {reading ? reading[theme] : "…"}
      </span>
      {ground ? (
        <span
          className={cn(
            "min-w-0 rounded-sm px-1.5 py-0.5 text-sm font-medium",
            `bg-${ground}`,
            `text-${token.key}`,
          )}
        >
          {word}
        </span>
      ) : null}
    </div>
  );
}

function ColourRow({ token, group }: { token: Token; group: TokenGroup }) {
  const declared = declaredOf(token);
  const word = group.word ?? "Shared folder media";
  const prefix = groundOf(token.key) ? "text" : (group.prefix ?? "bg");
  const same = declared.light === declared.dark;
  return (
    <tr className="border-t border-border align-top">
      <th
        scope="row"
        className="py-3 pe-3 text-start font-normal max-sm:col-span-2 max-sm:block max-sm:pb-1"
      >
        <span className="block font-mono text-sm font-medium [overflow-wrap:anywhere] text-foreground">
          {prefix}-{token.key}
        </span>
        <span className="mt-line block font-mono text-xs [overflow-wrap:anywhere] text-tertiary-foreground">
          {declared.chain.join(" → ")}
        </span>
        <span className="mt-line block font-mono text-xs [overflow-wrap:anywhere] text-tertiary-foreground">
          {same
            ? shortValue(declared.light)
            : `${shortValue(declared.light)}, dark ${shortValue(declared.dark)}`}
        </span>
      </th>
      <td className="py-3 pe-1.5 max-sm:block max-sm:pe-0 max-sm:pt-1">
        <Swatch token={token} theme="light" word={word} />
      </td>
      <td className="py-3 ps-1.5 max-sm:block max-sm:ps-0 max-sm:pt-1">
        <Swatch token={token} theme="dark" word={word} />
      </td>
    </tr>
  );
}

function ColourGroup({ group }: { group: TokenGroup }) {
  const tokens = tokensOf(group.id);
  return (
    <FoundationSection
      heading={group.name}
      lead={
        <p className="text-muted-foreground">
          <Prose text={group.about} /> {tokens.length}{" "}
          {tokens.length === 1 ? "token" : "tokens"}.
        </p>
      }
    >
      <table className="w-full table-fixed border-collapse text-start max-sm:block">
        <caption className="sr-only">{group.name}</caption>
        <colgroup>
          <col className="w-[44%]" />
          <col className="w-[28%]" />
          <col className="w-[28%]" />
        </colgroup>
        <thead className="text-sm text-muted-foreground max-sm:sr-only">
          <tr>
            <th scope="col" className="pb-2 text-start font-normal">
              Class and variable
            </th>
            <th scope="col" className="pb-2 text-start font-normal">
              Light
            </th>
            <th scope="col" className="ps-1.5 pb-2 text-start font-normal">
              Dark
            </th>
          </tr>
        </thead>
        <tbody className="max-sm:block [&>tr]:max-sm:grid [&>tr]:max-sm:grid-cols-2 [&>tr]:max-sm:gap-x-2">
          {tokens.map((token) => (
            <ColourRow key={token.name} token={token} group={group} />
          ))}
        </tbody>
      </table>
    </FoundationSection>
  );
}

function ColourPage() {
  return (
    <ReadingsProvider probes={PROBES}>
      <FoundationPage
        title="Colour"
        intro={
          <>
            <p>
              Every colour the stylesheet configures, {COLOURS.length} tokens,
              grouped by the job each does. Components read the semantic roles
              and the shadcn names, never a primitive and never a hex value.
            </p>
            <p>
              Each token is a utility under every colour prefix:{" "}
              <Code>bg-</Code>, <Code>text-</Code>, <Code>border-</Code>,{" "}
              <Code>fill-</Code>, <Code>stroke-</Code>, <Code>ring-</Code>,{" "}
              <Code>outline-</Code> and <Code>decoration-</Code>. The class
              column shows the prefix the role is for. Under it are the
              variables it reads and what they are declared as; the swatches
              print what the browser resolved in each theme. Status fills and
              washes are the same in both themes; their labels and strokes
              change.
            </p>
          </>
        }
      >
        {groupsOn("colour").map((group) => (
          <ColourGroup key={group.id} group={group} />
        ))}
      </FoundationPage>
    </ReadingsProvider>
  );
}

const meta = {
  title: "Foundations/Colour",
  parameters: { layout: "fullscreen" },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/** Every colour token in both themes, read back from the page. */
export const EveryColour: Story = {
  render: () => <ColourPage />,
};
