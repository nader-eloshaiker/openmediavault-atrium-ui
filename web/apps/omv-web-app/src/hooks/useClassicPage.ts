// SPDX-License-Identifier: GPL-3.0-or-later
// The page the reader is on, in the classic interface (navigation/classicPage.ts): what the top bar's
// "Classic" control and, on a phone, the account menu open. A plugin page reads its stock address from
// the checked plugin index, which only an administrator's session reads.
import { usePluginIndex } from "@atrium-ui/react-api-omv/plugins";
import { useRouterState } from "@tanstack/react-router";
import {
  classicPageFor,
  type ClassicTarget,
} from "../navigation/classicPage.ts";
import { CLASSIC_HOME } from "../navigation/navigation.ts";
import { useSession } from "../session/sessionContext.ts";

export interface ClassicPage {
  href: ClassicTarget;
  /** It is this page's own stock page; otherwise the classic interface's start page. */
  thisPage: boolean;
}

export function useClassicPage(): ClassicPage {
  const session = useSession();
  const admin = session.status === "signedIn" && session.role === "admin";
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const index = usePluginIndex(admin);
  const href = classicPageFor(pathname, index.data);
  return { href, thisPage: pathname === "/" || href !== CLASSIC_HOME };
}
