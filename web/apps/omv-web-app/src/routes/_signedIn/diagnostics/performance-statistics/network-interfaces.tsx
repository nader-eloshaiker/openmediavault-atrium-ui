// SPDX-License-Identifier: GPL-3.0-or-later
// Diagnostics > Performance statistics, the network interfaces tab: a static route of its own (UI-4: no part of
// the address names a method or a graph). Its own chunk.
import { createFileRoute } from "@tanstack/react-router";
import { NetworkGraphsPage } from "../../../../components/pages/PerformanceStatisticsPage.tsx";

export const Route = createFileRoute(
  "/_signedIn/diagnostics/performance-statistics/network-interfaces",
)({
  component: NetworkGraphsPage,
});
