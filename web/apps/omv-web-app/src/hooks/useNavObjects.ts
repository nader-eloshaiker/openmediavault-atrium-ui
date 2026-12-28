// SPDX-License-Identifier: GPL-3.0-or-later
// The pools and arrays the index lists under "ZFS" and "RAID" (navigation/areaObjects.ts), from the
// same cache entries the list pages read: Zfs.listPools and MdMgmt.enumerateDevices. The menu never
// reads them again by itself: on a mount (the drawer opening), a focus or a reconnect it shows what is
// there, and it reads only when nothing has been read yet, while the reader is in the area. Every RAID
// page reads the arrays on opening anyway, so the menu adds no read that reaches a disk (RAID 0.5); a
// failed read is not repeated by the menu, and the menu says nothing about it (the page does).
import {
  getMdMgmtEnumerateDevicesQueryOptions,
  getZfsListPoolsQueryOptions,
} from "@atrium-ui/react-api-omv/generated";
import { useQuery } from "@tanstack/react-query";
import { arrayNames, poolNames } from "../navigation/areaObjects.ts";
import { ALL_ROWS } from "./useZfsReads.ts";

const QUIET = {
  staleTime: Number.POSITIVE_INFINITY,
  refetchOnMount: false,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
  retry: false,
  retryOnMount: false,
} as const;

export function useNavObjects({
  zfs,
  raid,
}: {
  /** The reader is in the ZFS area and the ZFS page is in the menu. */
  zfs: boolean;
  /** The reader is in the RAID area and the RAID page is in the menu. */
  raid: boolean;
}): { pools: string[]; arrays: string[] } {
  const pools = useQuery({
    ...getZfsListPoolsQueryOptions(ALL_ROWS),
    ...QUIET,
    enabled: zfs,
  });
  const arrays = useQuery({
    ...getMdMgmtEnumerateDevicesQueryOptions(),
    ...QUIET,
    enabled: raid,
  });
  return {
    pools: zfs ? poolNames(pools.data?.data) : [],
    arrays: raid ? arrayNames(arrays.data) : [],
  };
}
