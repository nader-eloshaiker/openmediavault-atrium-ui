// SPDX-License-Identifier: GPL-3.0-or-later
// System > Monitoring (docs/design/redesign-system.md 3), built in this interface; more specific than
// /$group/$item, so it wins. Its own chunk.
import { createFileRoute } from "@tanstack/react-router";
import { MonitoringPage } from "../../../components/pages/MonitoringPage.tsx";

export const Route = createFileRoute("/_signedIn/system/monitoring")({
  component: MonitoringPage,
});
