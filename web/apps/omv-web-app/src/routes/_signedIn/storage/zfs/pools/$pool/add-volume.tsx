// SPDX-License-Identifier: GPL-3.0-or-later
// Create a volume on a pool (slice 23). The parameter is validated as on the pool's page; opening it
// only reads (R9). Its own chunk.
import { createFileRoute } from "@tanstack/react-router";
import { ZfsVolumeAddRoutePage } from "../../../../../../components/pages/ZfsVolumeAddPage.tsx";
import {
  objectParam,
  routeParams,
} from "../../../../../../routing/routeParams.ts";
import { isPoolAddress } from "../../../../../../zfs/zfsModel.ts";

export const Route = createFileRoute(
  "/_signedIn/storage/zfs/pools/$pool/add-volume",
)({
  params: routeParams({ pool: objectParam(isPoolAddress) }),
  component: ZfsVolumeAddRoutePage,
});
