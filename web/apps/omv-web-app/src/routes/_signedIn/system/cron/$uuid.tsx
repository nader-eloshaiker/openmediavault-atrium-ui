// SPDX-License-Identifier: GPL-3.0-or-later
// A scheduled task's page (docs/design/redesign-system.md 13). The one path parameter is the task's
// UUID, and only a value that passes the pattern reaches the page: anything else becomes null, shown as
// "This scheduled task no longer exists" without a call (UI-4). Nothing in the address names a call.
import { createFileRoute } from "@tanstack/react-router";
import { CronJobRoutePage } from "../../../../components/pages/CronJobPage.tsx";
import { isCronAddress } from "../../../../system/cronModel.ts";

export const Route = createFileRoute("/_signedIn/system/cron/$uuid")({
  params: {
    parse: ({ uuid }) => ({ uuid: isCronAddress(uuid) ? uuid : null }),
    stringify: ({ uuid }) => ({ uuid: uuid ?? "" }),
  },
  component: CronJobRoutePage,
});
