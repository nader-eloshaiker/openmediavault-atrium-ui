// SPDX-License-Identifier: GPL-3.0-or-later
// A plugin's Page setup (plugin contracts, section 8.1), for administrators. A static segment: it wins
// over a plugin's `$page`, and the plugin pages tool never gives a page the slug `page-setup`. The
// plugin segment is checked as the index writes ids; anything else selects no plugin (UI-4).
import { createFileRoute } from "@tanstack/react-router";
import { PluginPageSetupPage } from "../../../../components/pages/PluginPageSetupPage.tsx";
import { isIndexSegment } from "../../../../plugins/pluginIndex.ts";
import { routeParams, segmentParam } from "../../../../routing/routeParams.ts";

export const Route = createFileRoute("/_signedIn/add-ons/$plugin/page-setup")({
  params: routeParams({ plugin: segmentParam(isIndexSegment) }),
  component: function PluginPageSetupRoute() {
    const { plugin } = Route.useParams();
    return <PluginPageSetupPage plugin={plugin} />;
  },
});
