// SPDX-License-Identifier: GPL-3.0-or-later
// System > Notifications (docs/design/redesign-system.md 6), built in this interface; more specific
// than /$group/$item, so it wins. Its own chunk.
import { createFileRoute } from "@tanstack/react-router";
import { NotificationsPage } from "../../../components/pages/NotificationsPage.tsx";

export const Route = createFileRoute("/_signedIn/system/notification")({
  component: NotificationsPage,
});
