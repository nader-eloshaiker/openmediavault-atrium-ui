// SPDX-License-Identifier: GPL-3.0-or-later
// The ZFS plugin's scheduled jobs that act on one pool or file system, in a part of that page's
// section (slice 31): the plugin's own table (PluginTable) with the same read as its jobs page, so a
// job looks and acts as there (on or off, run, delete, open to edit) and a change on either shows on
// both; only the rows `covers` keeps, then a link to the plugin's add page. The page slug is a
// literal in code and is found in the checked plugin index (`findPage`). When the plugin or the page
// does not open here, `fallback` stands instead: the link of before, or nothing.
import type {
  PluginIndexPlugin,
  PluginIndexTableConfig,
} from "@atrium-ui/react-api-omv/generated";
import { PageSection } from "@atrium-ui/react-ui-components";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { useZfsPlugin } from "../../hooks/useZfsPlugin.ts";
import { findPage, linkTarget, placeOf } from "../../plugins/pluginIndex.ts";
import type { Row } from "../../plugins/tableModel.ts";
import { routerLinkClass } from "../../shell/linkClass.ts";
import { PluginTable } from "./PluginTable.tsx";

export type ZfsJobPage = "scrubjobs" | "snapshotjobs" | "replicationjobs";

/** The plugin's add page for the table, when its Add opens one of its pages here. */
function addPageOf(
  plugin: PluginIndexPlugin,
  config: PluginIndexTableConfig,
): string | undefined {
  const create = config.actions.find((a) => a.kind === "create");
  if (create?.execute?.type !== "link") {
    return undefined;
  }
  // Only a page of the plugin: a link to a core page is not this list's business.
  const target = linkTarget(plugin, create.execute.to, {}, () => false);
  return target?.kind === "page" && target.item === undefined
    ? target.page
    : undefined;
}

export function ZfsJobList({
  page: slug,
  covers,
  heading,
  label,
  empty,
  failed,
  addWords,
  fallback = null,
}: {
  /** The plugin's job page whose rows are listed. */
  page: ZfsJobPage;
  /** Whether a job acts on this pool or file system. */
  covers: (row: Row) => boolean;
  heading: string;
  /** The list's accessible name. */
  label: string;
  /** The words when no job acts on it. */
  empty: string;
  /** The words when the jobs cannot be read. */
  failed: string;
  /** The words of the link to the add page. */
  addWords: string;
  /** What stands when the plugin's page does not open here. */
  fallback?: ReactNode;
}) {
  const zfs = useZfsPlugin();
  const page = zfs === undefined ? undefined : findPage(zfs.plugin, slug);
  if (zfs === undefined || page === undefined || page.kind !== "table") {
    return fallback;
  }
  const config = page.config as PluginIndexTableConfig;
  const place = placeOf(zfs.plugin, page, undefined);
  const add = addPageOf(zfs.plugin, config);
  return (
    <PageSection heading={heading} headingLevel={3}>
      <PluginTable
        place={place}
        config={config}
        rowFilter={covers}
        embedded={{ label, empty, failed }}
      />
      {add === undefined ? null : (
        <p className="text-sm">
          <Link
            to="/add-ons/$plugin/$page"
            params={{ plugin: zfs.plugin.id, page: add }}
            className={routerLinkClass}
          >
            {addWords}
          </Link>
        </p>
      )}
    </PageSection>
  );
}
