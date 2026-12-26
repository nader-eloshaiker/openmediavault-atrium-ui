// SPDX-License-Identifier: GPL-3.0-or-later
// OMV's entry for the system file system, when it names a file system that is not found
// (`staleSystemEntry`), and how it is put right (`systemEntryFix`). Its mount entry is read only then,
// by the stable path getList reports for it, to see whether the Share root file system plugin made it.
// A read of the configuration only: it touches no disk and changes nothing (UI-4).
import type { ConfiguredFilesystem } from "@atrium-ui/react-api-omv/generated";
import {
  staleSystemEntry,
  systemEntryFix,
  type SystemEntryFix,
} from "../dashboard/dashboard.ts";
import { useMountEntry } from "./useFsReads.ts";

/** How the out-of-date entry for "/" is put right, or undefined when there is none. */
export function useSystemEntry(
  configured: readonly ConfiguredFilesystem[] | undefined,
): SystemEntryFix | undefined {
  const stale =
    configured === undefined ? undefined : staleSystemEntry(configured);
  const fsname =
    stale === undefined
      ? ""
      : stale.devicefile !== ""
        ? stale.devicefile
        : (stale.uuid ?? "");
  const entry = useMountEntry(fsname, stale !== undefined);
  return stale === undefined ? undefined : systemEntryFix(stale, entry.data);
}
