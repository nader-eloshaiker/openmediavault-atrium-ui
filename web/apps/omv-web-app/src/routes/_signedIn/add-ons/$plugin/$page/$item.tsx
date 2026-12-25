// SPDX-License-Identifier: GPL-3.0-or-later
// A plugin's page for one item (an edit page). The item only fills the page's one route parameter,
// and only when it passes that parameter's check (a uuid for `uuid`); anything else is "not found"
// before any call (UI-4). The segments are checked as the index writes them, and the query as for a
// page: only the values the index names for it, checked.
import { createFileRoute } from "@tanstack/react-router";
import { PluginRoutePage } from "../../../../../components/pages/PluginPage.tsx";
import {
  isIndexItem,
  isIndexSegment,
  PageQuerySchema,
} from "../../../../../plugins/pluginIndex.ts";
import {
  routeParams,
  segmentParam,
} from "../../../../../routing/routeParams.ts";

export const Route = createFileRoute("/_signedIn/add-ons/$plugin/$page/$item")({
  params: routeParams({
    plugin: segmentParam(isIndexSegment),
    page: segmentParam(isIndexSegment),
    item: segmentParam(isIndexItem),
  }),
  validateSearch: PageQuerySchema,
  component: function PluginItemRoute() {
    const { plugin, page, item } = Route.useParams();
    const query = Route.useSearch();
    return (
      <PluginRoutePage plugin={plugin} page={page} item={item} query={query} />
    );
  },
});
