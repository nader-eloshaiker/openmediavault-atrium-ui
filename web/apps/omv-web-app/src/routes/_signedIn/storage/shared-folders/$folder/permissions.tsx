// SPDX-License-Identifier: GPL-3.0-or-later
// A shared folder's file permissions (slice 23). The parameter is validated as on the folder's page:
// a value that fails the pattern becomes null, which the page shows as not found without a call
// (UI-4). The page finds the row in ShareMgmt.getList and uses that row's UUID for every call.
// Opening it only reads; a save runs only from Save and its confirmation.
import { createFileRoute } from "@tanstack/react-router";
import { FileAclRoutePage } from "../../../../../components/pages/FileAclPage.tsx";
import {
  objectParam,
  routeParams,
} from "../../../../../routing/routeParams.ts";
import { isFolderAddress } from "../../../../../sharedFolders/folderAddress.ts";

export const Route = createFileRoute(
  "/_signedIn/storage/shared-folders/$folder/permissions",
)({
  params: routeParams({ folder: objectParam(isFolderAddress) }),
  component: FileAclRoutePage,
});
