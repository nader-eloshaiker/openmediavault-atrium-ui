// SPDX-License-Identifier: GPL-3.0-or-later
// A plugin's page here (plugin contracts, section 8; decision D14). The route's segments only select a
// plugin and one of its pages in the index the transport read and checked; the item only fills the
// page's one route parameter, and the query only the values the index names for the page, after
// their check (UI-4). Anything else is "not found", before any call.
// One renderer draws every kind of page: form, table, text, graph, navigation and tabs. The plugin's words
// are shown as they are, as text (UI-2), and each page says where it came from.
import type {
  PluginIndexFormConfig,
  PluginIndexGraphConfig,
  PluginIndexTableConfig,
  PluginIndexTabsConfig,
  PluginIndexTextConfig,
} from "@atrium-ui/react-api-omv/generated";
import { usePluginIndex } from "@atrium-ui/react-api-omv/plugins";
import {
  buttonClass,
  EmptyState,
  Page,
  PageHeader,
  PageSection,
  Skeleton,
} from "@atrium-ui/react-ui-components";
import { Link } from "@tanstack/react-router";
import { SlidersHorizontal } from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  findPage,
  findPlugin,
  itemFits,
  placeOf,
  queryFits,
  type PageQuery,
  type PluginPlace,
} from "../../plugins/pluginIndex.ts";
import { useSession } from "../../session/sessionContext.ts";
import { PageTitle } from "../atoms/PageTitle.tsx";
import { PluginCopyTextProvider } from "../organisms/PluginCopyDialog.tsx";
import { PluginForm } from "../organisms/PluginForm.tsx";
import { PluginGraph } from "../organisms/PluginGraph.tsx";
import { PluginNavigation } from "../organisms/PluginNavigation.tsx";
import { PluginPageHeader } from "../organisms/PluginPageHeader.tsx";
import { PluginTable } from "../organisms/PluginTable.tsx";
import { PluginTabs } from "../organisms/PluginTabs.tsx";
import { PluginText } from "../organisms/PluginText.tsx";
import { AdminOnlyPage } from "./AdminOnlyPage.tsx";

export function PluginRoutePage({
  plugin,
  page,
  item,
  query = {},
}: {
  plugin: string;
  page: string;
  item?: string;
  query?: PageQuery;
}) {
  const { t } = useTranslation();
  const session = useSession();
  const signedIn = session.status === "signedIn";
  const index = usePluginIndex(signedIn);
  // One plugin page to another keeps this component: the page (and its item) is what was opened, so
  // the entrance plays again; a change of the query alone (a filter) is the same page.
  const opening = `${plugin}/${page}/${item ?? ""}`;
  if (!signedIn) {
    return null;
  }
  if (index.data === undefined) {
    return (
      <Page opening={opening}>
        <div aria-busy="true" className="flex flex-col gap-3">
          <p role="status" className="sr-only">
            {t("pluginPages.loading")}
          </p>
          <Skeleton className="h-8 w-64" />
          <Skeleton className="w-96 max-w-full" />
        </div>
      </Page>
    );
  }
  const found = findPlugin(index.data, plugin);
  const shown = findPage(found, page);
  if (
    found === undefined ||
    shown === undefined ||
    !itemFits(shown, item) ||
    !queryFits(shown, query)
  ) {
    return <PluginNotFound />;
  }
  if (!shown.roles.includes(session.role)) {
    return (
      <AdminOnlyPage title={placeOf(found, shown, item, query).pageName} />
    );
  }
  return (
    <PluginPageView
      place={placeOf(found, shown, item, query)}
      admin={session.role === "admin"}
      opening={opening}
    />
  );
}

function PluginPageView({
  place,
  admin,
  opening,
}: {
  place: PluginPlace;
  admin: boolean;
  /** What was opened: the plugin, the page and its item. */
  opening: string;
}) {
  const { t } = useTranslation();
  const { page } = place;
  // The plugin's home page leads administrators to its Page setup.
  const setup =
    admin && place.home?.page === page.slug ? (
      <Link
        to="/add-ons/$plugin/page-setup"
        params={{ plugin: place.plugin.id }}
        className={buttonClass({ variant: "neutral" })}
      >
        <SlidersHorizontal aria-hidden="true" />
        {t("pluginPages.pageSetupLink")}
      </Link>
    ) : undefined;
  let body;
  switch (page.kind) {
    case "form":
      body = (
        <PluginForm
          place={place}
          config={page.config as PluginIndexFormConfig}
        />
      );
      break;
    case "table":
      body = (
        <PluginTable
          place={place}
          config={page.config as PluginIndexTableConfig}
        />
      );
      break;
    case "text":
      body = (
        <PluginText
          place={place}
          config={page.config as PluginIndexTextConfig}
        />
      );
      break;
    case "graph":
      body = (
        <PluginGraph
          place={place}
          config={page.config as PluginIndexGraphConfig}
        />
      );
      break;
    case "tabs":
      body = (
        <PluginTabs
          place={place}
          config={page.config as PluginIndexTabsConfig}
        />
      );
      break;
    default:
      body = <PluginNavigation place={place} />;
  }
  return (
    <Page
      opening={opening}
      // The plugin's hints are notes: in the margin beside a form, or behind "Show help".
      help="auto"
      helpLabel={t("help.landmark", { page: place.pageName })}
      header={<PluginPageHeader place={place} aside={setup} />}
    >
      <PageSection>
        <PluginCopyTextProvider>{body}</PluginCopyTextProvider>
      </PageSection>
    </Page>
  );
}

/** No such plugin page: the address names no page of the index that opens here. */
export function PluginNotFound() {
  const { t } = useTranslation();
  return (
    <Page>
      <PageHeader
        title={<PageTitle>{t("pluginPages.notFound.title")}</PageTitle>}
      />
      <PageSection>
        <EmptyState
          className="max-w-4xl"
          action={
            <Link to="/add-ons" className="text-action-label underline">
              {t("pluginPages.notFound.back")}
            </Link>
          }
        >
          {t("pluginPages.notFound.text")}
        </EmptyState>
      </PageSection>
    </Page>
  );
}
