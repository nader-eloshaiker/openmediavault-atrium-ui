// SPDX-License-Identifier: GPL-3.0-or-later
// "Add a person" (phase 5 users design 6). No parameter; opening it only reads (R9). Its address is
// beside the users list, not in it (slice 20), so no person's name can take it: a person called `add`
// opens their own page at /usermgmt/users/add.
import { createFileRoute } from "@tanstack/react-router";
import { AddPersonPage } from "../../../components/pages/AddPersonPage.tsx";

export const Route = createFileRoute("/_signedIn/usermgmt/add-person")({
  component: AddPersonPage,
});
