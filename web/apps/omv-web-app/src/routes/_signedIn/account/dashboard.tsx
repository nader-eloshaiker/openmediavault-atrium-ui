// SPDX-License-Identifier: GPL-3.0-or-later
// Account > Dashboard items: what the dashboard shows and in which order, for administrators. Its
// own chunk.
import { createFileRoute } from "@tanstack/react-router";
import { DashboardItemsPage } from "../../../components/pages/DashboardItemsPage.tsx";

export const Route = createFileRoute("/_signedIn/account/dashboard")({
  component: DashboardItemsPage,
});
