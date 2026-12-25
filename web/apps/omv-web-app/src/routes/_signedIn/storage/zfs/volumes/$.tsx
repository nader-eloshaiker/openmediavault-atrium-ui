// SPDX-License-Identifier: GPL-3.0-or-later
// A ZFS volume's page (slice 23). The rest of the address is the volume's full name ("tank/vm-disk"),
// and only a value that passes the patterns reaches the page: anything else becomes empty, which the
// page shows as "no such volume" without a volume-specific call (UI-4). The page finds the row in
// Zfs.listPools and uses that row's fields for every call.
import { createFileRoute } from "@tanstack/react-router";
import { ZfsVolumeRoutePage } from "../../../../../components/pages/ZfsVolumePage.tsx";
import {
  routeParams,
  segmentParam,
} from "../../../../../routing/routeParams.ts";
import { isVolumeAddress } from "../../../../../zfs/zfsVolumes.ts";

export const Route = createFileRoute("/_signedIn/storage/zfs/volumes/$")({
  params: routeParams({ _splat: segmentParam(isVolumeAddress) }),
  component: ZfsVolumeRoutePage,
});
