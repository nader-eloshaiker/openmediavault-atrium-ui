// SPDX-License-Identifier: GPL-3.0-or-later
// A plugin's Page setup (plugin contracts, section 8.1), for administrators. A static segment: it wins
// over a plugin's `$page`, and the plugin pages tool never gives a page the slug `page-setup`.
import { createFileRoute } from "@tanstack/react-router";
import { PluginPageSetupPage } from "../../../../components/pages/PluginPageSetupPage.tsx";

export const Route = createFileRoute("/_signedIn/add-ons/$plugin/page-setup")({
  component: function PluginPageSetupRoute() {
    const { plugin } = Route.useParams();
    return <PluginPageSetupPage plugin={plugin} />;
  },
});
