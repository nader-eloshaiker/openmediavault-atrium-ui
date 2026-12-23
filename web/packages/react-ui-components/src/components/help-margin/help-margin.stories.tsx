// SPDX-License-Identifier: GPL-3.0-or-later
// The help margin (style guide 5.3, owner 2026-12-23: "too many (i)"): a settings page whose explanations are
// notes. From 900px they stand in the margin beside the form, the one in focus marked; narrower, under
// their owners behind "Show help". Rules and errors are always in view. A wide story fills the window
// (the four-panel matrix is narrower than the margin needs); a narrow one shows the matrix.
import type { Meta, StoryObj } from "@storybook/react-vite";
import * as React from "react";
import { Button } from "../button/button";
import {
  Field,
  FieldControl,
  FieldError,
  FieldHint,
  FieldLabel,
  FieldRule,
} from "../field/field";
import { Page, PageHeader, PageSection } from "../page-layout/page-layout";
import { Skeleton } from "../skeleton/skeleton";
import { Switch } from "../switch/switch";
import { HelpProvider, ShowHelpButton } from "./help-margin";

const meta = {
  title: "Components/Form/Help margin",
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const row =
  "grid grid-cols-1 items-start gap-x-6 gap-y-2 border-t border-border py-3.5 first:border-t-0 first:pt-0 sm:grid-cols-[12rem_minmax(0,1fr)]";

/** A settings row: label and note in the first column, the control in the second. */
function Row({
  label,
  note,
  children,
}: {
  label: string;
  note?: string;
  children: React.ReactNode;
}) {
  return (
    <Field className={row}>
      <div className="flex flex-col gap-line">
        <FieldLabel className="flex min-h-control items-center">
          {label}
        </FieldLabel>
        {note ? <FieldHint>{note}</FieldHint> : null}
      </div>
      <div className="flex min-w-0 flex-col items-start gap-1">{children}</div>
    </Field>
  );
}

function TimeForm({
  focusServers = false,
  invalid = false,
}: {
  focusServers?: boolean;
  invalid?: boolean;
}) {
  const [ntp, setNtp] = React.useState(true);
  return (
    <div className="flex max-w-3xl flex-col">
      <Row
        label="Time zone"
        note="Logs and schedules use this zone. Type a place to find it."
      >
        <FieldControl defaultValue="Europe/Berlin" width="wide" />
      </Row>
      <Row
        label="Use time servers"
        note="The NAS sets its clock from these servers over NTP and keeps it right. Without them, set the clock by hand in the classic interface."
      >
        <Switch checked={ntp} onCheckedChange={setNtp} />
      </Row>
      {ntp ? (
        <Row label="Time servers">
          <FieldControl
            defaultValue={
              invalid ? "pool.ntp.org, ;" : "pool.ntp.org, time.example.com"
            }
            className="w-[32ch] max-w-full font-mono"
            autoFocus={focusServers}
          />
          <FieldRule>Names or addresses, separated by commas.</FieldRule>
          {invalid ? (
            <FieldError>
              “;” is not the name or address of a time server.
            </FieldError>
          ) : null}
        </Row>
      ) : null}
      <Row
        label="Gives the time to"
        note="Computers that may ask this NAS for the time over NTP. Empty serves no one."
      >
        <FieldControl
          placeholder="None"
          className="w-[32ch] max-w-full font-mono"
        />
        <FieldRule>
          Addresses, networks such as 192.0.2.0/24, or names, separated by
          commas.
        </FieldRule>
      </Row>
    </div>
  );
}

function TimePage({
  focusServers,
  invalid,
  loading = false,
}: {
  focusServers?: boolean;
  invalid?: boolean;
  loading?: boolean;
}) {
  return (
    <Page
      help="auto"
      helpLabel="Help for Date and time"
      header={
        <PageHeader
          title={
            <h1 className="text-display text-area-title">Date and time</h1>
          }
          about="Logs, schedules and file times use the clock and time zone of the NAS. With time servers, the NAS keeps its clock correct by itself."
        >
          <p className="text-muted-foreground">
            The clock is set from 2 time servers.
          </p>
        </PageHeader>
      }
    >
      <PageSection>
        {loading ? (
          <div aria-busy="true" className="flex max-w-3xl flex-col gap-5">
            <p role="status" className="sr-only">
              Reading the date and time settings…
            </p>
            {[0, 1, 2].map((i) => (
              <div key={i} className="flex items-center justify-between gap-4">
                <Skeleton className="w-32" />
                <Skeleton shape="block" className="h-9 w-56" />
              </div>
            ))}
          </div>
        ) : (
          <TimeForm focusServers={focusServers} invalid={invalid} />
        )}
      </PageSection>
    </Page>
  );
}

/** From 900px: every note in the margin, in page order. Rules stay under their controls. */
export const Margin: Story = {
  parameters: { layout: "fullscreen" },
  render: () => (
    <div className="bg-page p-8 text-body text-foreground">
      <TimePage />
    </div>
  ),
};

/** Focus in "Gives the time to" marks its note: the neutral ground and the full ink. */
export const MarginMarked: Story = {
  parameters: { layout: "fullscreen" },
  render: () => (
    <div className="bg-page p-8 text-body text-foreground">
      <MarkedOnMount />
    </div>
  ),
};

function MarkedOnMount() {
  const ref = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    ref.current
      ?.querySelector<HTMLInputElement>("input[placeholder=None]")
      ?.focus();
  }, []);
  return (
    <div ref={ref}>
      <TimePage />
    </div>
  );
}

/** Under 900px: the notes wait under their owners; "Show help" ends the title line. */
export const Inline: Story = {
  render: () => <TimePage />,
};

/** "Show help" pressed: each note under its owner, the page's under its title. */
export const InlineShown: Story = {
  render: () => (
    <Page
      help="inline"
      helpLabel="Help for Date and time"
      helpStartShown
      header={
        <PageHeader
          title={
            <h1 className="text-display text-area-title">Date and time</h1>
          }
          about="Logs, schedules and file times use the clock and time zone of the NAS."
        />
      }
    >
      <PageSection>
        <TimeForm invalid />
      </PageSection>
    </Page>
  ),
};

/** While the settings are read, the margin holds the page's note at once; the skeleton stays left. */
export const Loading: Story = {
  parameters: { layout: "fullscreen" },
  render: () => (
    <div className="bg-page p-8 text-body text-foreground">
      <TimePage loading />
    </div>
  ),
};

/** A page with no notes: no margin and no button; the content keeps its measure. */
export const NoNotes: Story = {
  render: () => (
    <Page
      help="auto"
      helpLabel="Help for tank"
      header={
        <PageHeader
          title={<h1 className="text-display text-area-title">tank</h1>}
          subtitle="Mirror, 2 disks, about 7.3 GiB for files"
        />
      }
    >
      <PageSection heading="Scrub this pool">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <Button variant="neutral">Scrub now…</Button>
          <p className="max-w-prose min-w-0 flex-[1_1_16rem] text-sm text-muted-foreground">
            A scrub reads every disk for hours. You can use the pool meanwhile,
            but it is a little slower.
          </p>
        </div>
      </PageSection>
    </Page>
  ),
};

const PLUGIN_FIELDS: readonly {
  section: string;
  label: string;
  note: string;
}[] = [
  {
    section: "Compose Files",
    label: "Shared folder",
    note: "Location of compose files",
  },
  {
    section: "Data",
    label: "Shared folder",
    note: "Optional - Location of persistent container data\n\nOnly used to substitute CHANGE_TO_COMPOSE_DATA_PATH in compose and env files with this shared folder path.",
  },
  { section: "Backup", label: "Shared folder", note: "Location of backups" },
  {
    section: "Backup",
    label: "Max Size",
    note: "Units in GB. Backup will skip volumes larger than this size.\n\nSet to 0 for unlimited.",
  },
  {
    section: "Docker config",
    label: "Docker storage",
    note: "Leave blank to use a custom /etc/docker/daemon.json",
  },
  {
    section: "Docker config",
    label: "Log file max size",
    note: "Maximum size of each container log file in MB. <b>Markup in a plugin's words stays text.</b>",
  },
  {
    section: "Overrides",
    label: "URL hostname",
    note: "Hostname used in the links to a container's ports.",
  },
  {
    section: "Overrides",
    label: "Show commands",
    note: "Show the commands that run in the task output.",
  },
  {
    section: "Cache times for tabs",
    label: "Files",
    note: "Seconds before the files tab reads again.",
  },
  {
    section: "Cache times for tabs",
    label: "Services",
    note: "Seconds before the services tab reads again.",
  },
  {
    section: "Cache times for tabs",
    label: "Images",
    note: "Seconds before the images tab reads again.",
  },
  {
    section: "Cache times for tabs",
    label: "Containers",
    note: "Seconds before the containers tab reads again.",
  },
];

/** A plugin's long settings page: the margin scrolls inside itself; focus brings its note into view. */
export const LongPluginPage: Story = {
  parameters: { layout: "fullscreen" },
  render: () => {
    const sections = [...new Set(PLUGIN_FIELDS.map((f) => f.section))];
    return (
      <div className="bg-page p-8 text-body text-foreground">
        <Page
          help="auto"
          helpLabel="Help for Settings"
          header={
            <PageHeader
              title={<h1 className="text-display text-area-title">Settings</h1>}
            />
          }
        >
          {sections.map((section) => (
            <PageSection key={section} heading={section}>
              <div className="flex max-w-3xl flex-col">
                {PLUGIN_FIELDS.filter((f) => f.section === section).map((f) => (
                  <Row key={f.label} label={f.label} note={f.note}>
                    <FieldControl width="number" />
                  </Row>
                ))}
              </div>
            </PageSection>
          ))}
        </Page>
      </div>
    );
  },
};

/** A dialog or a create form: the notes stand inline and start shown, with the button in its header. */
export const CreateForm: Story = {
  render: () => (
    <HelpProvider home="inline" label="Help for Add a time server" startShown>
      <div className="flex max-w-md flex-col gap-group">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-section">Add a time server</h2>
          <ShowHelpButton className="ms-auto" />
        </div>
        <Field>
          <FieldLabel>Name or address</FieldLabel>
          <FieldControl width="wide" />
          <FieldHint>The NAS asks this server for the time over NTP.</FieldHint>
          <FieldRule>A name such as time.example.com, or an address.</FieldRule>
        </Field>
      </div>
    </HelpProvider>
  ),
};
