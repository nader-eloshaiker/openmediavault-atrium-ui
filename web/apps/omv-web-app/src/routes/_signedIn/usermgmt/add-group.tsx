// SPDX-License-Identifier: GPL-3.0-or-later
// "Add a group" (phase 5 users design 10). No parameter; opening it only reads (R9). Its address is
// beside the groups list, not in it (slice 20), so no group's name can take it: a group called `add`
// opens its own page at /usermgmt/groups/add.
import { createFileRoute } from "@tanstack/react-router";
import { AddGroupPage } from "../../../components/pages/AddGroupPage.tsx";

export const Route = createFileRoute("/_signedIn/usermgmt/add-group")({
  component: AddGroupPage,
});
