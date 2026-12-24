// SPDX-License-Identifier: GPL-3.0-or-later
import type { Meta, StoryObj } from "@storybook/react-vite";
import * as React from "react";
import { Button } from "../button/button";
import { NumberField } from "../number-field/number-field";
import { Switch } from "../switch/switch";
import {
  SettingDependents,
  SettingGroup,
  SettingLabel,
  SettingReason,
  SettingRow,
} from "./setting-group";
import { useSettingDependents } from "./setting-group-context";

const meta = {
  title: "Components/Setting group",
  component: SettingGroup,
} satisfies Meta<typeof SettingGroup>;

export default meta;
type Story = StoryObj<typeof meta>;

/** One row: its label and line, its switch in the group's control column. */
function SwitchRow({
  label,
  line,
  checked,
  onCheckedChange,
  reason,
  children,
}: {
  label: string;
  line?: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  /** A parent's line while it is off. */
  reason?: string;
  children?: React.ReactNode;
}) {
  const id = React.useId();
  const { disabled } = useSettingDependents();
  const reasonShown = reason !== undefined && !checked;
  return (
    <SettingRow
      control={
        <Switch
          id={id}
          checked={checked}
          disabled={disabled}
          aria-describedby={
            [line ? `${id}-line` : null, reasonShown ? `${id}-reason` : null]
              .filter(Boolean)
              .join(" ") || undefined
          }
          onCheckedChange={onCheckedChange}
        />
      }
    >
      <SettingLabel htmlFor={id}>{label}</SettingLabel>
      {line ? (
        <p id={`${id}-line`} className="text-sm text-muted-foreground">
          {line}
        </p>
      ) : null}
      {reasonShown ? (
        <SettingReason id={`${id}-reason`}>{reason}</SettingReason>
      ) : null}
      {children}
    </SettingRow>
  );
}

function ShareStory({ initiallyOn }: { initiallyOn: boolean }) {
  const [shared, setShared] = React.useState(initiallyOn);
  const [browseable, setBrowseable] = React.useState(true);
  const [readonly, setReadonly] = React.useState(false);
  const [guest, setGuest] = React.useState(false);
  const [recycle, setRecycle] = React.useState(false);
  const [days, setDays] = React.useState("30");
  return (
    <SettingGroup measure="wide">
      <SwitchRow
        label="Share over SMB"
        line="Saving turns on SMB for the NAS."
        reason="Turn on Share over SMB to change these."
        checked={shared}
        onCheckedChange={setShared}
      />
      <SettingDependents disabled={!shared}>
        <SwitchRow
          label="Show it in the network list"
          checked={browseable}
          onCheckedChange={setBrowseable}
        />
        <SwitchRow
          label="Read-only for everyone"
          checked={readonly}
          onCheckedChange={setReadonly}
        />
        <SwitchRow
          label="Let in anyone on your network without a password"
          checked={guest}
          onCheckedChange={setGuest}
        />
        <SwitchRow
          label="Keep deleted files in a recycle bin"
          reason={
            shared ? "Turn on the recycle bin to change the days." : undefined
          }
          checked={recycle}
          onCheckedChange={setRecycle}
        >
          <NumberField
            className="mt-2"
            label="Delete files from it after"
            unit="days"
            hint="0 keeps them until the bin of Holiday Photos 2026 is emptied."
            hintKind="rule"
            disabled={!shared || !recycle}
            value={days}
            onValueChange={setDays}
          />
        </SwitchRow>
        <SettingRow>
          <div className="flex flex-col items-start gap-1">
            <Button variant="neutral" disabled={!shared}>
              Empty the recycle bin…
            </Button>
          </div>
        </SettingRow>
      </SettingDependents>
    </SettingGroup>
  );
}

/** The parent on: every dependent can be changed, on the same edge and between the same rules. */
export const ParentOn: Story = {
  render: () => <ShareStory initiallyOn />,
};

/**
 * The parent off: the dependents stay in view and are disabled, with one line under the parent.
 * Turning it on changes no row's place or height.
 */
export const ParentOff: Story = {
  render: () => <ShareStory initiallyOn={false} />,
};

/** The compact measure (the default) for a short list of switches. */
export const Compact: Story = {
  render: function CompactStory() {
    const [ssh, setSsh] = React.useState(true);
    const [sftp, setSftp] = React.useState(false);
    return (
      <SettingGroup>
        <SwitchRow
          label="Can sign in over SSH"
          line="This also allows SFTP."
          checked={ssh}
          onCheckedChange={setSsh}
        />
        <SwitchRow
          label="Can copy files over SFTP only, with no shell"
          checked={sftp}
          onCheckedChange={setSftp}
        />
      </SettingGroup>
    );
  },
};

/** Long words wrap in their column; the switch keeps its edge. Markup in a name stays text. */
export const LongContent: Story = {
  render: function LongStory() {
    const [on, setOn] = React.useState(true);
    return (
      <SettingGroup measure="wide">
        <SwitchRow
          label="Share over SMB: Family photos and videos from 2009 to 2026 (scanned, edited, and the raw camera files)"
          line="<b>Holiday Photos</b> is shared as \\NAS_HOST\Family-photos-and-videos-2009-2026."
          checked={on}
          onCheckedChange={setOn}
        />
        <SettingRow>
          <span className="font-medium text-foreground">
            Set in the classic interface
          </span>
          <span className="text-sm text-muted-foreground">
            Other options of this share were set in the classic interface and
            stay as they are.
          </span>
        </SettingRow>
      </SettingGroup>
    );
  },
};
