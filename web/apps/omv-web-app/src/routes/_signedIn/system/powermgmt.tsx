// SPDX-License-Identifier: GPL-3.0-or-later
// System > Power (docs/design/redesign-system.md 5), built in this interface; more specific than
// /$group/$item, so it wins. Its own chunk.
import { createFileRoute } from "@tanstack/react-router";
import { PowerPage } from "../../../components/pages/PowerPage.tsx";

export const Route = createFileRoute("/_signedIn/system/powermgmt")({
  component: PowerPage,
});
