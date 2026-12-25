// SPDX-License-Identifier: GPL-3.0-or-later
// Diagnostics > Performance statistics, the menu item: its first tab, CPU. A fixed redirect, written
// here (UI-3); it makes no call, so a normal user lands on the "only administrators" page of that tab.
import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute(
  "/_signedIn/diagnostics/performance-statistics/",
)({
  beforeLoad: () => {
    throw redirect({
      to: "/diagnostics/performance-statistics/cpu",
      replace: true,
    });
  },
});
