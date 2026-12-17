// SPDX-License-Identifier: GPL-3.0-or-later
// System > Date and time (docs/design/redesign-system.md 2), built in this interface; more specific
// than /$group/$item, so it wins. Its own chunk.
import { createFileRoute } from "@tanstack/react-router";
import { DateTimePage } from "../../../components/pages/DateTimePage.tsx";

export const Route = createFileRoute("/_signedIn/system/date-time")({
  component: DateTimePage,
});
