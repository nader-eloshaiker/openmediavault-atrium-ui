// SPDX-License-Identifier: GPL-3.0-or-later
// System > Plugins (docs/design/redesign-system.md 9), built in this interface; more specific than
// /$group/$item, so it wins. Its own chunk.
import { createFileRoute } from "@tanstack/react-router";
import { PluginsPage } from "../../../components/pages/PluginsPage.tsx";

export const Route = createFileRoute("/_signedIn/system/plugins")({
  component: PluginsPage,
});
