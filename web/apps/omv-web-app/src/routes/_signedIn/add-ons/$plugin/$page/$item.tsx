// SPDX-License-Identifier: GPL-3.0-or-later
// A plugin's page for one item (an edit page). The item only fills the page's one route parameter,
// and only when it passes that parameter's check (a uuid for `uuid`); anything else is "not found"
// before any call (UI-4).
import { createFileRoute } from "@tanstack/react-router";
import { PluginRoutePage } from "../../../../../components/pages/PluginPage.tsx";

export const Route = createFileRoute("/_signedIn/add-ons/$plugin/$page/$item")({
  component: function PluginItemRoute() {
    const { plugin, page, item } = Route.useParams();
    return <PluginRoutePage plugin={plugin} page={page} item={item} />;
  },
});
