// SPDX-License-Identifier: GPL-3.0-or-later
// System > Web interface (docs/design/redesign-system.md 4), built in this interface; more specific
// than /$group/$item, so it wins. Its own chunk.
import { createFileRoute } from "@tanstack/react-router";
import { WebInterfacePage } from "../../../components/pages/WebInterfacePage.tsx";

export const Route = createFileRoute("/_signedIn/system/workbench")({
  component: WebInterfacePage,
});
