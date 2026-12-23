// SPDX-License-Identifier: GPL-3.0-or-later
import type { Meta, StoryObj } from "@storybook/react-vite";
import { CodeField } from "./code-field";

const COMPOSE = [
  "services:",
  "  web:",
  "    image: docker.io/library/nginx:1.27",
  "    container_name: web",
  "    ports:",
  '      - "8080:80"',
  "    volumes:",
  "      - /srv/dev-disk-by-uuid-00000000-0000-4000-8000-000000000001/web:/usr/share/nginx/html:ro",
  "    restart: unless-stopped",
].join("\n");

const meta = {
  title: "Components/CodeField",
  component: CodeField,
  decorators: [(Story) => <div className="max-w-3xl">{Story()}</div>],
  args: {
    label: "File",
    language: "YAML",
    hint: "The compose file, as docker compose reads it.",
  },
} satisfies Meta<typeof CodeField>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Empty: Story = {};

/** A compose file: indentation kept, the long volume line scrolls sideways instead of wrapping. */
export const Filled: Story = { args: { defaultValue: COMPOSE } };

export const Shell: Story = {
  args: {
    label: "Environment",
    language: "Shell",
    hint: undefined,
    defaultValue: "PUID=1000\nPGID=100\nTZ=Etc/UTC",
  },
};

export const Invalid: Story = {
  args: { defaultValue: "", error: "Enter the file's text." },
};

export const Disabled: Story = {
  args: { defaultValue: COMPOSE, disabled: true },
};

/** Plain text: no language named. Markup stays text. */
export const PlainText: Story = {
  args: {
    label: "Body",
    language: undefined,
    hint: undefined,
    defaultValue: "<b>not bold</b>\nworker_processes auto;",
  },
};
