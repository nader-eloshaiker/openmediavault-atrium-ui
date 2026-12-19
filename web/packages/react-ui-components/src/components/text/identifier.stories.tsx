// SPDX-License-Identifier: GPL-3.0-or-later
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Identifier } from "./identifier";
import { ServerMessage } from "./server-message";

const meta = {
  title: "Foundations/Writing",
  parameters: {
    docs: {
      description: {
        component:
          "Identifiers sit inside translated sentences through the app's <Trans> component, so each language keeps its word order: " +
          't("disks.wipe.title", ...) with the catalogue entry "Wipe disk <id>{{device}}</id>?" rendered as ' +
          '<Trans i18nKey="disks.wipe.title" values={{ device }} components={{ id: <Identifier /> }} />. ' +
          "A sentence never starts with a lowercase identifier: put the kind of thing first.",
      },
    },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const IdentifiersInSentences: Story = {
  render: () => (
    <div className="flex max-w-prose flex-col gap-2">
      <p>
        Wipe disk <Identifier>/dev/sdb</Identifier>, serial{" "}
        <Identifier>WD-EXAMPLE0001</Identifier>, 3.6{" "}TiB?
      </p>
      <p>
        The shared folder <Identifier>media</Identifier> is shared over SMB.
      </p>
      <p>
        Open the NAS at <Identifier>192.0.2.20</Identifier> after the address
        changes.
      </p>
    </div>
  ),
};

/** In a narrow column (a phone): each identifier keeps together where it fits a line, and a long one
 * breaks between its parts, after a colon or a slash, never at a hyphen of a serial. */
export const LongIdentifiersInANarrowColumn: Story = {
  render: () => (
    <div className="flex w-64 flex-col gap-2">
      <p>
        Serial number <Identifier>EXAMPLE-SERIAL-0003</Identifier>
      </p>
      <p>
        IPv6 <Identifier>fe80::200:5eff:fe00:5301/64</Identifier> (link-local)
      </p>
      <p>
        Mounted at{" "}
        <Identifier>
          /srv/dev-disk-by-uuid-7d0c3a1e-5b2f-4c8e-9a61-0f3b2d4e5c6a
        </Identifier>
        .
      </p>
    </div>
  ),
};

export const MessageFromTheServer: Story = {
  render: () => (
    <div className="flex max-w-prose flex-col gap-2">
      <p>The share could not be created. Nothing was changed.</p>
      <ServerMessage label="Message from the server">
        {"Failed to execute command 'net conf addshare media': exit code 255"}
      </ServerMessage>
    </div>
  ),
};
