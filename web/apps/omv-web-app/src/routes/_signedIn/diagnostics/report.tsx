// SPDX-License-Identifier: GPL-3.0-or-later
// Diagnostics > Report, built in this interface; more specific than /$group/$item, so it wins. Its own
// chunk.
import { createFileRoute } from "@tanstack/react-router";
import { ReportPage } from "../../../components/pages/ReportPage.tsx";

export const Route = createFileRoute("/_signedIn/diagnostics/report")({
  component: ReportPage,
});
