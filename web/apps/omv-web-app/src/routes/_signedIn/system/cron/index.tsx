// SPDX-License-Identifier: GPL-3.0-or-later
// System > Scheduled tasks (docs/design/redesign-system.md 13), built in this interface; more specific
// than /$group/$item, so it wins. Its own chunk.
import { createFileRoute } from "@tanstack/react-router";
import { CronPage } from "../../../../components/pages/CronPage.tsx";

export const Route = createFileRoute("/_signedIn/system/cron/")({
  component: CronPage,
});
