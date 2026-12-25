// SPDX-License-Identifier: GPL-3.0-or-later
// Any other address under /ui/: "not found", inside the shell, and only for a signed-in user (the
// layout's guard sends anyone else to sign-in). The rest of the address is never read by a page: the
// schema only bounds its length for the router's own match.
import { createFileRoute, notFound } from "@tanstack/react-router";
import { routeParams, segmentParam } from "../../routing/routeParams.ts";

export const Route = createFileRoute("/_signedIn/$")({
  params: routeParams({ _splat: segmentParam(() => true) }),
  loader: () => {
    throw notFound();
  },
});
