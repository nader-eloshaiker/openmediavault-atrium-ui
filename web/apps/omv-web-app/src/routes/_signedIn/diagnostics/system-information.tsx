// SPDX-License-Identifier: GPL-3.0-or-later
// Diagnostics > System information, built in this interface; more specific than /$group/$item, so it
// wins. Its own chunk.
import { createFileRoute } from "@tanstack/react-router";
import { SystemInformationPage } from "../../../components/pages/SystemInformationPage.tsx";

export const Route = createFileRoute(
  "/_signedIn/diagnostics/system-information",
)({
  component: SystemInformationPage,
});
