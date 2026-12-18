// SPDX-License-Identifier: GPL-3.0-or-later
// "Add a scheduled task" (docs/design/redesign-system.md 13). No parameter, and opening it only reads
// (UI-4). A static route, matched before $uuid (and "add" fails the UUID pattern anyway). Its own chunk.
import { createFileRoute } from "@tanstack/react-router";
import { AddCronJobPage } from "../../../../components/pages/CronJobPage.tsx";

export const Route = createFileRoute("/_signedIn/system/cron/add")({
  component: AddCronJobPage,
});
