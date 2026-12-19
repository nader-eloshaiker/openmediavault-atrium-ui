// SPDX-License-Identifier: GPL-3.0-or-later
// Nothing shared yet on a service page (docs/design/redesign-services.md 2.2): the library's one empty
// state, with a faint folder drawn as a dashed outline, a few words and the add action. Where the
// section lists users (SSH's "Who can sign in", 6), a faint person stands in its place.
import { EmptyState } from "@atrium-ui/react-ui-components";
import type { ReactNode } from "react";

export function ServiceNothingYet({
  title,
  action,
  drawing = "folder",
}: {
  title: string;
  /** The add action, in the accent. */
  action?: ReactNode;
  /** What is missing: a shared folder (the default) or a user. */
  drawing?: "folder" | "person";
}) {
  return (
    <EmptyState drawing={drawing} action={action}>
      {title}
    </EmptyState>
  );
}
