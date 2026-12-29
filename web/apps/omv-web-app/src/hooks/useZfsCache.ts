// SPDX-License-Identifier: GPL-3.0-or-later
// The ARC readings this tab took for the dashboard's memory chart (dashboard/zfsCache.ts): the ZFS
// plugin's ARC report every 10 seconds while the dashboard's live region is shown, a background read
// (UI-14) that TanStack Query stops in a hidden tab. Only for an administrator, and only when the
// plugin index lists the ZFS plugin's ARC report: the call is the plugin's, by its id and the index's
// call key (plugin contracts, section 8), the same call its own ARC Stats page makes. The report
// reads the kernel's counters only and wakes no disk.
import {
  usePluginIndex,
  usePluginRead,
} from "@atrium-ui/react-api-omv/plugins";
import { LIVE_WINDOW_MS } from "@atrium-ui/react-ui-components";
import { useState } from "react";
import {
  ZFS_CACHE_POLL_MS,
  zfsCacheSize,
  type ZfsCacheReading,
} from "../dashboard/zfsCache.ts";

/** The ZFS plugin's id in the plugin index, and its call for the ARC report. */
const ZFS_PLUGIN = "zfs";
const ARC_CALL = "zfs.getArcStats";
const NO_PARAMS = {};

export function useZfsCacheReadings(admin: boolean): ZfsCacheReading[] {
  const index = usePluginIndex(admin);
  const listed =
    admin &&
    (index.data?.plugins.some(
      (p) => p.id === ZFS_PLUGIN && Object.hasOwn(p.calls, ARC_CALL),
    ) ??
      false);
  const report = usePluginRead(
    ZFS_PLUGIN,
    listed ? ARC_CALL : undefined,
    NO_PARAMS,
    {
      refetchInterval: ZFS_CACHE_POLL_MS,
      focus: false,
    },
  );
  const [readings, setReadings] = useState<ZfsCacheReading[]>([]);
  const [takenAt, setTakenAt] = useState(0);
  const text = report.data;
  const at = report.dataUpdatedAt;
  // A new reply is a new reading, taken while rendering (React's "adjust state on a change").
  if (typeof text === "string" && at !== takenAt) {
    setTakenAt(at);
    const bytes = zfsCacheSize(text);
    if (bytes !== null) {
      // One reading kept from before the window, so its left edge still has a value.
      setReadings((kept) => [
        ...kept.filter(
          (r) => r.t > at - LIVE_WINDOW_MS - ZFS_CACHE_POLL_MS && r.t < at,
        ),
        { t: at, bytes },
      ]);
    }
  }
  return listed ? readings : [];
}
