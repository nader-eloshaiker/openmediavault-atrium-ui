// SPDX-License-Identifier: GPL-3.0-or-later
// A group's page address (phase 5 users design 9, 14.2): a group whose name passes OMV's pattern has a
// page here; any other name is shown as text without a link. The same rule as a person's
// (nameRules.hasOwnPage). "Add a group" is beside the list (slice 20), so `add` is a group's page. Pure.
import { hasOwnPage } from "../users/nameRules.ts";

/** Whether a group of this name can be opened at `/usermgmt/groups/$group`. */
export const groupHasPage = (name: string): boolean => hasOwnPage(name);
