// SPDX-License-Identifier: GPL-3.0-or-later
// A link in running text to one of a plugin's pages (slice 20: the ZFS plugin's scrub and snapshot
// jobs from the pool and file system pages). The plugin and the page are literals in code; the link
// is drawn with the router only when the checked plugin index has the page and it opens here
// (`findPage`). Otherwise it is the fixed classic page in a new tab (UI-3), and nothing while the
// index is read, so the reader never meets a link that leads to "not found".
import { usePluginIndex } from "@atrium-ui/react-api-omv/plugins";
import { ExternalLink } from "@atrium-ui/react-ui-components";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { findPage, findPlugin } from "../../plugins/pluginIndex.ts";
import { routerLinkClass } from "../../shell/linkClass.ts";

export function PluginPageLink({
  plugin,
  page,
  classic,
  children,
}: {
  /** The plugin's id in the index ("zfs"). */
  plugin: string;
  /** The page's slug in the index ("scrubjobs"). */
  page: string;
  /** The same page in the classic interface, a literal path in the hash form. */
  classic: `/#/${string}`;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const index = usePluginIndex(true);
  if (index.isPending) {
    return null;
  }
  const found = findPage(findPlugin(index.data, plugin), page);
  if (found !== undefined) {
    return (
      <Link
        to="/add-ons/$plugin/$page"
        params={{ plugin, page: found.slug }}
        className={routerLinkClass}
      >
        {children}
      </Link>
    );
  }
  return (
    <ExternalLink href={classic} newTabLabel={t("app.newTab")}>
      {children}
    </ExternalLink>
  );
}
