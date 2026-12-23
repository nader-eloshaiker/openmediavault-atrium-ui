// SPDX-License-Identifier: GPL-3.0-or-later
// The top bar's "Classic" control (slice 10), which opens the page on screen in the classic
// interface. A page test asserts its target here, where the page's own footer link used to be.
import { screen, within } from "@testing-library/react";

export const CLASSIC_THIS_PAGE =
  "Classic interface: open this page (opens in a new tab)";

/** The top bar's link to this page in the classic interface. */
export const classicControl = (): HTMLElement =>
  within(screen.getAllByRole("banner")[0]!).getByRole("link", {
    name: CLASSIC_THIS_PAGE,
  });
