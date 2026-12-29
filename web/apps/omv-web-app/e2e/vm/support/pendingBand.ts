// SPDX-License-Identifier: GPL-3.0-or-later
// The band of pending changes on the VM: press Apply or Undo and confirm it. The confirmation is found
// by its words, with any count: on a real backend the count can grow while the band and its
// confirmation are open (a second module turns dirty a moment after the first), and both then name the
// new count ("Apply 2 changes?").
import { expect, type Locator, type Page } from "@playwright/test";
import copy from "../../../src/locales/en/common.json" with { type: "json" };
import { revealPendingBand } from "../../support/shell.ts";

export type BandAction = "Apply" | "Undo";

/** The band of pending changes. */
export const pendingBand = (page: Page): Locator =>
  page.getByRole("region", { name: copy.pending.label });

/**
 * Press the band's Apply or Undo (revealed from the top bar's pill when it has shrunk), and return its
 * confirmation with the button that confirms it.
 */
export async function openBandConfirmation(
  page: Page,
  action: BandAction,
  timeout = 60_000,
): Promise<{ dialog: Locator; confirm: Locator }> {
  await revealPendingBand(page, timeout);
  await pendingBand(page)
    .getByRole("button", { name: new RegExp(`^${action} \\d+ changes?$`) })
    .click({ timeout });
  const dialog = page.getByRole("alertdialog", {
    name: new RegExp(`^${action} \\d+ changes?\\?$`),
  });
  await expect(dialog).toBeVisible({ timeout });
  const confirm = dialog.getByRole("button", {
    name: new RegExp(`^${action} \\d+ changes?$`),
  });
  return { dialog, confirm };
}

/** Apply what is pending through the band's confirmation, and wait until the band has gone. */
export async function applyFromBand(
  page: Page,
  timeout = 180_000,
): Promise<void> {
  const { confirm } = await openBandConfirmation(page, "Apply");
  // A confirm that stays disabled fails here rather than at the test's own timeout.
  await expect(confirm).toBeEnabled({ timeout: 60_000 });
  await confirm.click();
  await expect(pendingBand(page)).toHaveCount(0, { timeout });
}
