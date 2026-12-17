// SPDX-License-Identifier: GPL-3.0-or-later
// After sign-in the interface may go back to the page that was asked for (security UI-3, as amended
// 2026-12-17), held in memory only. This decides whether such an address is one of the interface's
// own pages: an in-app path with no scheme or host, that the route tree knows as a page. Anything
// else (another site, an unknown path that would show "not found", the sign-in page) is refused, and
// sign-in goes to the start page instead. A page's address only selects a view (UI-4), so landing on
// one starts nothing.
import type { AnyRouter } from "@tanstack/react-router";
import { findNavPage } from "../navigation/navigation.ts";

/** The routes that are not a page to land on: the unknown-path page and sign-in itself. */
const NOT_A_PAGE: ReadonlySet<string> = new Set([
  "__root__",
  "/_signedIn",
  "/_signedIn/$",
  "/sign-in",
]);

/** Whether `href` (as the router writes a location: path, search and hash) is one of our pages. */
export function isOwnPage(
  router: Pick<AnyRouter, "getMatchedRoutes">,
  href: string,
): boolean {
  if (!/^\/(?![/\\])/.test(href) || href.includes("\\")) {
    return false;
  }
  // Read against this page's own origin: an address that leaves it is not one of our pages.
  const origin = window.location.origin;
  let url: URL;
  try {
    url = new URL(href, origin);
  } catch {
    return false;
  }
  if (url.origin !== origin) {
    return false;
  }
  const [, params, found] = router.getMatchedRoutes(url.pathname);
  if (found === undefined || NOT_A_PAGE.has(found.id)) {
    return false;
  }
  // A classic-only page is a page only for an entry of the menu's table; else it shows "not found".
  if (found.id === "/_signedIn/$group/$item") {
    return findNavPage(params.group ?? "", params.item ?? "") !== undefined;
  }
  return true;
}
