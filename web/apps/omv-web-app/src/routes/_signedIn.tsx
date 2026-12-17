// SPDX-License-Identifier: GPL-3.0-or-later
// Every route behind sign-in sits under this layout: the shell. Without a session, sign-in is shown
// instead, and the page the user asked for is held in memory (never in the URL or storage), so
// sign-in can go there if it is one of the interface's own pages (UI-3, ownPage.ts).
import { createFileRoute, redirect } from "@tanstack/react-router";
import { ShellLayout } from "../components/templates/ShellLayout.tsx";

export const Route = createFileRoute("/_signedIn")({
  beforeLoad: ({ context, location }) => {
    if (context.session.getState().status !== "signedIn") {
      context.session.dispatch({ type: "requested", resume: location.href });
      throw redirect({ to: "/sign-in", replace: true });
    }
  },
  component: ShellLayout,
});
