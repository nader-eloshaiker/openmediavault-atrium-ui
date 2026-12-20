// SPDX-License-Identifier: GPL-3.0-or-later
// A plugin's page (plugin contracts, section 8). The segments only select a plugin and a page of the
// checked plugin index; anything else is "not found", and nothing in the address names a call (UI-4).
import { createFileRoute } from "@tanstack/react-router";
import { PluginRoutePage } from "../../../../../components/pages/PluginPage.tsx";

export const Route = createFileRoute("/_signedIn/add-ons/$plugin/$page/")({
  component: function PluginPageRoute() {
    const { plugin, page } = Route.useParams();
    return <PluginRoutePage plugin={plugin} page={page} />;
  },
});
