// SPDX-License-Identifier: GPL-3.0-or-later
// A plugin's page (plugin contracts, section 8). The segments only select a plugin and a page of the
// checked plugin index; anything else is "not found", and nothing in the address names a call (UI-4).
// The query keeps only names with a name or number as their value; the page then takes exactly the
// values the index names for it, each checked as an item is.
import { createFileRoute } from "@tanstack/react-router";
import { PluginRoutePage } from "../../../../../components/pages/PluginPage.tsx";
import {
  isIndexSegment,
  PageQuerySchema,
} from "../../../../../plugins/pluginIndex.ts";
import {
  routeParams,
  segmentParam,
} from "../../../../../routing/routeParams.ts";

export const Route = createFileRoute("/_signedIn/add-ons/$plugin/$page/")({
  params: routeParams({
    plugin: segmentParam(isIndexSegment),
    page: segmentParam(isIndexSegment),
  }),
  validateSearch: PageQuerySchema,
  component: function PluginPageRoute() {
    const { plugin, page } = Route.useParams();
    const query = Route.useSearch();
    return <PluginRoutePage plugin={plugin} page={page} query={query} />;
  },
});
