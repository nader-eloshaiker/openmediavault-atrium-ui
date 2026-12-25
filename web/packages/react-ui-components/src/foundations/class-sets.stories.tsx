// SPDX-License-Identifier: GPL-3.0-or-later
// Each file of css-ui-style: what it is for, the hooks its rules select on (classes, `data-slot` and
// `data-part` values, the other attributes, view-transition names), its keyframes, utilities, tokens
// and variables, all read from the file; a link to the stories that show it at work; and, where it
// makes sense, one of those stories live.
import { composeStory, type Meta, type StoryObj } from "@storybook/react-vite";
import * as React from "react";
import * as AreaTileStories from "../components/area-tile/area-tile.stories";
import * as CapacityMeterStories from "../components/capacity-meter/capacity-meter.stories";
import * as CopyPictureStories from "../components/copy-picture/copy-picture.stories";
import * as DrivePictureStories from "../components/drive-picture/drive-picture.stories";
import * as FirewallLanesStories from "../components/firewall-lanes/firewall-lanes.stories";
import * as FlowPictureStories from "../components/flow-picture/flow-picture.stories";
import * as IconStories from "../components/icon/icon.stories";
import * as NasFrontStories from "../components/nas-front/nas-front.stories";
import * as OpenDiskStories from "../components/open-disk-picture/open-disk-picture.stories";
import * as PortsPictureStories from "../components/ports-picture/ports-picture.stories";
import * as RowLinkStories from "../components/row-link/row-link.stories";
import * as RunStepsStories from "../components/run-steps/run-steps.stories";
import * as SegmentedChoiceStories from "../components/segmented-choice/segmented-choice.stories";
import {
  Code,
  Facts,
  FoundationPage,
  FoundationSection,
  Prose,
} from "./foundations-kit";
import { docsId, manifest, SET_ABOUT, type ClassSet } from "./foundations-map";
import { type Fact } from "./foundations-values";

/** One story per file, live, where the file's work can be seen in a small space. */
const LIVE: Readonly<Record<string, React.ComponentType>> = {
  "src/areas.css": composeStory(
    AreaTileStories.Sections,
    AreaTileStories.default,
  ),
  "src/visuals.css": composeStory(
    CapacityMeterStories.Normal,
    // Its meta types its decorators with the meter's own args, which composeStory's wider type
    // does not take; the story is composed as it is.
    CapacityMeterStories.default as unknown as Meta,
  ),
  "src/copy-picture.css": composeStory(
    CopyPictureStories.Running,
    CopyPictureStories.default,
  ),
  "src/drive-motion.css": composeStory(
    DrivePictureStories.HardDisk,
    DrivePictureStories.default,
  ),
  "src/firewall-lanes.css": composeStory(
    FirewallLanesStories.SomeAndBlocked,
    FirewallLanesStories.default,
  ),
  "src/flow-picture.css": composeStory(
    FlowPictureStories.Live,
    FlowPictureStories.default,
  ),
  "src/icons.css": composeStory(IconStories.ActionMotions, IconStories.default),
  "src/nas-front.css": composeStory(
    NasFrontStories.SmallAfterCheck,
    NasFrontStories.default,
  ),
  "src/open-disk.css": composeStory(
    OpenDiskStories.Still,
    OpenDiskStories.default,
  ),
  "src/ports-picture.css": composeStory(
    PortsPictureStories.OnePort,
    PortsPictureStories.default,
  ),
  "src/rows.css": composeStory(RowLinkStories.ListRows, RowLinkStories.default),
  "src/forms.css": composeStory(
    RunStepsStories.Running,
    RunStepsStories.default,
  ),
  "src/segments.css": composeStory(
    SegmentedChoiceStories.Default,
    SegmentedChoiceStories.default,
  ),
};

const list = (values: readonly string[], prefix = "") =>
  values.map((v) => `${prefix}${v}`).join(", ");

/** The hooks of one file, a line per kind; a kind the file has none of is left out. */
function hooks(set: ClassSet): Fact[] {
  const facts: Fact[] = [];
  const add = (label: string, values: readonly string[], prefix = "") => {
    if (values.length > 0) {
      facts.push({ label, value: list(values, prefix) });
    }
  };
  add("Classes", set.classes, ".");
  add("data-slot", set.slots);
  add("data-part", set.parts);
  for (const attribute of set.attributes) {
    facts.push({
      label: attribute.name,
      value: attribute.values.length > 0 ? list(attribute.values) : "present",
    });
  }
  add("View transitions", set.viewTransitions);
  add("Keyframes", set.keyframes);
  add("Utilities", set.utilities);
  if (set.variables.length > 12) {
    // design/tokens.css: each of its variables stands on the row of the token that reads it, or on
    // its own on the page it belongs to.
    facts.push({
      label: "Variables",
      value: `${String(set.variables.length)}, beside their tokens on the other Foundations pages`,
    });
  } else {
    add("Variables", set.variables);
  }
  if (set.tokens.length > 0) {
    facts.push({
      label: "Tokens",
      value:
        set.tokens.length > 12
          ? `${String(set.tokens.length)}, on the other Foundations pages`
          : list(set.tokens),
    });
  }
  return facts;
}

function SetSection({ set }: { set: ClassSet }) {
  const about = SET_ABOUT[set.file];
  const Live = LIVE[set.file];
  return (
    <FoundationSection
      heading={`${about?.name ?? set.file}, ${set.file}`}
      lead={
        <p className="text-muted-foreground">
          <Prose text={about?.about ?? ""} />
        </p>
      }
    >
      <Facts
        facts={[
          ...hooks(set),
          {
            label: "Shown in",
            value: (
              <span className="flex flex-wrap gap-x-4 gap-y-line font-sans">
                {(about?.stories ?? []).map((title) => (
                  <a
                    key={title}
                    href={`./?path=/docs/${docsId(title)}`}
                    target="_top"
                    className="text-link underline underline-offset-2"
                  >
                    {title}
                  </a>
                ))}
              </span>
            ),
          },
        ]}
      />
      {Live ? (
        <div className="flex min-w-0 flex-col gap-pair border-t border-border pt-group">
          <p className="text-sm text-tertiary-foreground">
            {about?.stories[0] ?? ""}, live
          </p>
          <div className="min-w-0 overflow-x-auto">
            <Live />
          </div>
        </div>
      ) : null}
    </FoundationSection>
  );
}

function ClassSetsPage() {
  return (
    <FoundationPage
      title="Class sets"
      intro={
        <p>
          The {manifest.sets.length} files of css-ui-style and the hooks each
          one styles. Components set the hooks (<Code>data-slot</Code>,{" "}
          <Code>data-part</Code>, <Code>data-state</Code>); the stylesheet draws
          them, so nothing is inserted at run time and every motion stays in CSS
          under the Content Security Policy.
        </p>
      }
    >
      {manifest.sets.map((set) => (
        <SetSection key={set.file} set={set} />
      ))}
    </FoundationPage>
  );
}

const meta = {
  title: "Foundations/Class sets",
  parameters: { layout: "fullscreen" },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/** Every file of css-ui-style, its hooks, and the stories that show it. */
export const EveryFile: Story = {
  render: () => <ClassSetsPage />,
};
