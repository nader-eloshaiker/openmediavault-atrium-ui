// SPDX-License-Identifier: GPL-3.0-or-later
// The ZFS plugin's own pages on the ZFS page (owner, 2026-12-24: one ZFS entry in the Storage index):
// its snapshot, scrub and replication jobs, its ARC report and its settings, which the plugin index
// opens here. The plugin's own "zfs" menu entry is not listed beside the interface's ZFS page
// (navigation.ts builtInPageFor); this section is where its pages are reached from.
import { PageSection } from "@atrium-ui/react-ui-components";
import { useTranslation } from "react-i18next";
import { useZfsPlugin } from "../../hooks/useZfsPlugin.ts";
import { placeOf } from "../../plugins/pluginIndex.ts";
import { PluginPageList } from "./PluginNavigation.tsx";
import { PluginSectionNav } from "./PluginSectionNav.tsx";

/**
 * The bar of the ZFS plugin's pages under the ZFS page's title, as on each of those pages: the ZFS
 * page first, as their home (owner, 2026-12-25). Also on a pool's, a file system's and a volume's
 * page (owner, 2026-12-29), so the job pages are one tap away from a pool; there the ZFS page is
 * marked as the place that holds the page. Not on the forms.
 */
export function ZfsPluginSectionNav({
  underZfs = false,
}: {
  /** The page shown is under the ZFS page (a pool, a file system, a volume), not the list itself. */
  underZfs?: boolean;
}) {
  const zfs = useZfsPlugin();
  return zfs === undefined ? null : (
    <PluginSectionNav
      plugin={zfs.plugin}
      top={zfs.home}
      shown={null}
      underHome={underZfs}
    />
  );
}

export function ZfsPluginPages() {
  const { t } = useTranslation();
  const zfs = useZfsPlugin();
  if (zfs !== undefined) {
    const place = placeOf(zfs.plugin, zfs.page, undefined);
    return (
      <PageSection heading={t("zfs.pluginPages.heading")} headingLevel={2}>
        <div className="flex max-w-4xl flex-col gap-pair">
          <p className="max-w-prose text-muted-foreground">
            {t("zfs.pluginPages.text")}
          </p>
          <PluginPageList place={place} label={t("zfs.pluginPages.heading")} />
        </div>
      </PageSection>
    );
  }
  return null;
}
