// SPDX-License-Identifier: GPL-3.0-or-later
import type { Meta, StoryObj } from "@storybook/react-vite";
import { HelpDisclosure } from "./help";

const meta = {
  title: "Guidance/Help",
  component: HelpDisclosure,
  parameters: { layout: "padded" },
  args: {
    question: "Which should I choose?",
    children: (
      <>
        <p>
          Choose Windows and Mac unless a device asks for NFS. Windows, Mac,
          phones and most TV boxes open it.
        </p>
        <p>
          Linux and media players suits Linux computers and players such as Kodi
          set up for NFS. You can turn on both later on the folder&apos;s page.
        </p>
      </>
    ),
  },
} satisfies Meta<typeof HelpDisclosure>;
export default meta;
type Story = StoryObj<typeof meta>;

/** "Which should I choose?" under a choice: it opens its answer in place, only when pressed. */
export const WhichShouldIChoose: Story = {};

/** Words from a caller render as text, never as markup. */
export const MarkupStaysText: Story = {
  args: { children: "<b>not bold</b> stays as typed." },
};
