// SPDX-License-Identifier: GPL-3.0-or-later
// The disks' kinds for the forms that offer disks and draw them (the RAID and ZFS forms,
// redesign-raid.md 4, 5): an NVMe disk by its name, any other from the drive-kind store Add storage
// and the dashboard fill (useStoredDriveKinds). With `read`, a disk the list reports awake and the
// store does not know is read once for its kind, by the rule of useDriveKinds, as Add storage does
// once it has looked for disks: so every form that offers disks draws each one as the same kind. A
// sleeping disk is never woken for a picture; one the store does not know is drawn as a plain disk.
import type { DiskDevice } from "@atrium-ui/react-api-omv/generated";
import type { DrivePictureKind } from "@atrium-ui/react-ui-components";
import { useDriveKinds } from "./useDriveKinds.ts";

export function useKeptDriveKinds(
  disks: readonly DiskDevice[] | undefined,
  { read = false }: { read?: boolean } = {},
): ReadonlyMap<string, DrivePictureKind | null> {
  return useDriveKinds(disks, true, { read });
}
