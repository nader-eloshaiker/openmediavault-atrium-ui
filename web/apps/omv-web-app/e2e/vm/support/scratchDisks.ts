// SPDX-License-Identifier: GPL-3.0-or-later
// The scratch disks' cards on a create form (RAID, ZFS). A form can show its first cards, or its other
// parts, before every disk's card has taken its place, so a journey that needs all of them waits a
// moment for them before it decides to skip.
import { expect, type Locator } from "@playwright/test";

/** True once every disk's card is on the form, false when one is still missing after `timeout`. */
export async function everyDiskOffered(
  disks: readonly string[],
  card: (disk: string) => Locator,
  timeout = 30_000,
): Promise<boolean> {
  const missing = async () => {
    const counts = await Promise.all(disks.map((disk) => card(disk).count()));
    return counts.filter((count) => count === 0).length;
  };
  return expect
    .poll(missing, { timeout })
    .toBe(0)
    .then(
      () => true,
      () => false,
    );
}
