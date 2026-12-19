// SPDX-License-Identifier: GPL-3.0-or-later
// The navigation's index lists one area's pages (design language 6): the current page's area, so a
// test opens another area from the rail before following its page's link, as a reader does.
import { fireEvent, screen, within } from "@testing-library/react";

/** The side navigation beside the content (the drawer's copy is not mounted until it opens). */
export const mainNav = (): HTMLElement =>
  screen.getAllByRole("navigation", { name: "Main navigation" })[0]!;

/** Lists an area's pages in the index, from its rail tile ("Storage"); nothing if they are listed. */
export function openNavGroup(name: string, nav: HTMLElement = mainNav()): void {
  const head = within(nav).getByRole("button", { name });
  if (head.getAttribute("aria-expanded") === "false") {
    fireEvent.click(head);
  }
}
