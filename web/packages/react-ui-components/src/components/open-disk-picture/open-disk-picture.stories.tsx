// SPDX-License-Identifier: GPL-3.0-or-later
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Phone } from "../../fixtures/story-frames";
import { MotionScope } from "../motion/motion-scope";
import { OpenDiskPicture } from "./open-disk-picture";

const meta = {
  title: "Drawings/Open disk",
  component: OpenDiskPicture,
  decorators: [(Story) => <div className="max-w-xl">{Story()}</div>],
} satisfies Meta<typeof OpenDiskPicture>;
export default meta;
type Story = StoryObj<typeof meta>;

/** As on the sign-in page: the arm swings in from the ramp once, on arrival. */
export const Arriving: Story = {};

/** Reduced motion: the arm is on its track from the start. */
export const Still: Story = {
  decorators: [(Story) => <MotionScope reduced>{Story()}</MotionScope>],
};

/** The short band above the sign-in form on a phone. */
export const AtPhoneWidth: Story = {
  decorators: [(Story) => <Phone>{Story()}</Phone>],
  args: { className: "mx-auto h-36 w-auto" },
};
