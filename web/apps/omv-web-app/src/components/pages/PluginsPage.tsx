// SPDX-License-Identifier: GPL-3.0-or-later
// System > Plugins (docs/design/redesign-system.md 1 and 9), for administrators. The header says how
// many plugins are installed and how many more are on offer, and draws the NAS getting its plugins from
// openmediavault's package sources. Under it, this session's install or removal: running, done or
// failed, with its output in the shared task dialog. Then the plugins, from one read of Plugin.getList:
// the installed ones first, then the ones on offer, each by name, with a search over both.
//
// "Install…" asks first, then runs Plugin.install as a task; when it ends the page says that the
// plugin's own pages are in the classic interface. "Remove…" says what goes (the plugin's settings, its
// pages, packages nothing else needs) and what stays, and asks for the plugin's name to be typed (UI-8:
// Plugin.remove purges the package). Both keep running when the person leaves (usePluginTasks); one
// runs at a time, as apt allows. Before the NAS ever refreshed its package lists OMV has no plugin list:
// the page says so and points to Updates, where the check for updates gets one. A normal user who types
// the address gets the "only administrators" page, and nothing is called (UI-4).
import type { PluginPackage } from "@atrium-ui/react-api-omv/generated";
import { usePluginIndex } from "@atrium-ui/react-api-omv/plugins";
import { isRpcError } from "@atrium-ui/react-api-omv/transport";
import {
  Button,
  ConfirmDialog,
  FlowPicture,
  Icon,
  InlineAlert,
  Page,
  PageHeader,
  PageSection,
  SearchField,
  ServerMessage,
  Skeleton,
  TypeToConfirmDialog,
} from "@atrium-ui/react-ui-components";
import { Link } from "@tanstack/react-router";
import { Globe } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { usePluginTasks } from "../../hooks/usePluginTasks.ts";
import { useSystemInformation } from "../../hooks/useSystemInformation.ts";
import { usePluginList } from "../../hooks/useSystemReads.ts";
import {
  findPage,
  pluginTitle,
  primaryEntry,
} from "../../plugins/pluginIndex.ts";
import { useSession } from "../../session/sessionContext.ts";
import { routerLinkClass } from "../../shell/linkClass.ts";
import {
  isNoPluginIndex,
  pluginCounts,
  SEARCH_FROM,
  searchPlugins,
  shortName,
  splitPlugins,
} from "../../system/pluginsModel.ts";
import { PageTitle } from "../atoms/PageTitle.tsx";
import { ReadFailed } from "../molecules/ReadFailed.tsx";
import { ServiceAnswer } from "../molecules/ServiceAnswer.tsx";
import { PluginsList } from "../organisms/PluginsList.tsx";
import { AdminOnlyPage } from "./AdminOnlyPage.tsx";

export function PluginsPage() {
  const { t } = useTranslation();
  const session = useSession();
  if (session.status !== "signedIn") {
    return null;
  }
  if (session.role !== "admin") {
    return <AdminOnlyPage title={t("system.plugins.title")} />;
  }
  return <Plugins />;
}

type Tasks = ReturnType<typeof usePluginTasks>;

function Plugins() {
  const { t } = useTranslation();
  const list = usePluginList({ focus: true });
  const info = useSystemInformation();
  const tasks = usePluginTasks();
  // The plugin a confirmation is about; kept while it closes, so its words do not change on the way out.
  const [confirming, setConfirming] = useState<{
    action: "install" | "remove";
    name: string;
    open: boolean;
  } | null>(null);
  const close = () =>
    setConfirming((now) => (now === null ? null : { ...now, open: false }));
  const ask = (action: "install" | "remove") => (plugin: PluginPackage) =>
    setConfirming({ action, name: plugin.name, open: true });
  const target = confirming?.name ?? "";

  const noIndex =
    list.data === undefined && list.isError && isNoPluginIndex(list.error);
  const plugins = list.data?.data;
  const counts = pluginCounts(plugins ?? []);
  const nasName = info.data?.hostname ?? t("system.time.picture.nas");
  const busy = tasks.running && tasks.run !== null ? tasks.run.name : null;

  let answer: ReactNode;
  if (plugins === undefined && list.isError && !noIndex) {
    answer = (
      <ReadFailed
        error={list.error}
        onRetry={() => void list.refetch()}
        retrying={list.isFetching}
      >
        {t("system.plugins.loadFailed")}
      </ReadFailed>
    );
  } else if (plugins === undefined && !noIndex) {
    answer = (
      <div aria-busy="true" className="flex flex-col gap-3">
        <p role="status" className="sr-only">
          {t("system.plugins.loading")}
        </p>
        <Skeleton className="w-48" />
        <Skeleton shape="block" className="h-6 w-64" />
      </div>
    );
  } else if (plugins === undefined || plugins.length === 0) {
    answer = <NoPluginList noIndex={noIndex} />;
  } else {
    answer = (
      <ServiceAnswer
        word={
          counts.installed > 0
            ? t("system.plugins.answer.installed", { count: counts.installed })
            : t("system.plugins.answer.noneInstalled")
        }
      >
        {counts.available > 0 ? (
          <span className="text-muted-foreground">
            {t("system.plugins.answer.available", { count: counts.available })}
          </span>
        ) : null}
      </ServiceAnswer>
    );
  }

  const run = tasks.run;
  const join =
    tasks.running && run !== null
      ? run.action === "install"
        ? t("system.plugins.picture.installing")
        : t("system.plugins.picture.removing")
      : t("system.plugins.picture.plugins");

  return (
    <Page>
      <PageHeader
        title={<PageTitle>{t("system.plugins.title")}</PageTitle>}
        about={t("system.plugins.about")}
        aside={
          plugins === undefined && !noIndex ? null : (
            <FlowPicture
              steps={[
                {
                  id: "sources",
                  icon: <Globe />,
                  name: t("system.plugins.picture.sources"),
                },
                {
                  id: "nas",
                  icon: <Icon name="nas" size={24} motion="none" />,
                  name: nasName,
                  current: true,
                },
              ]}
              joins={[join]}
              live={tasks.running}
              size="compact"
              label={t("system.plugins.picture.label", { nas: nasName })}
            />
          )
        }
      >
        <div className="flex flex-col gap-5">
          {answer}
          <PluginRunView tasks={tasks} />
        </div>
      </PageHeader>

      {plugins !== undefined && plugins.length > 0 ? (
        <PluginsSection
          plugins={plugins}
          busy={busy}
          onInstall={ask("install")}
          onRemove={ask("remove")}
        />
      ) : plugins === undefined && !list.isError ? (
        <PageSection heading={t("system.plugins.list.heading")}>
          <div aria-hidden="true" className="flex max-w-5xl flex-col gap-5">
            {[0, 1, 2].map((i) => (
              <div key={i} className="flex items-center justify-between gap-4">
                <div className="flex flex-col gap-2">
                  <Skeleton className="w-56" />
                  <Skeleton className="w-72" />
                </div>
                <Skeleton shape="block" className="h-8 w-24" />
              </div>
            ))}
          </div>
        </PageSection>
      ) : null}

      <ConfirmDialog
        open={confirming?.action === "install" && confirming.open}
        onOpenChange={(open) => {
          if (!open) {
            close();
          }
        }}
        title={t("system.plugins.confirm.install.title", { name: target })}
        description={t("system.plugins.confirm.install.text")}
        confirmLabel={t("system.plugins.confirm.install.confirm")}
        cancelLabel={t("system.plugins.confirm.cancel")}
        onConfirm={() => {
          close();
          tasks.install(target);
        }}
      />

      <TypeToConfirmDialog
        open={confirming?.action === "remove" && confirming.open}
        onOpenChange={(open) => {
          if (!open) {
            close();
          }
        }}
        title={t("system.plugins.confirm.remove.title", { name: target })}
        description={t("system.plugins.confirm.remove.text")}
        sections={[
          {
            title: t("system.plugins.confirm.remove.goes"),
            items: [
              t("system.plugins.confirm.remove.goesSettings"),
              t("system.plugins.confirm.remove.goesPages"),
              t("system.plugins.confirm.remove.goesPackages"),
            ],
          },
          {
            title: t("system.plugins.confirm.remove.stays"),
            items: [t("system.plugins.confirm.remove.staysFiles")],
          },
        ]}
        confirmText={shortName(target)}
        prompt={t("system.plugins.confirm.remove.typePrompt", {
          name: shortName(target),
        })}
        confirmLabel={t("system.plugins.confirm.remove.confirm")}
        cancelLabel={t("system.plugins.confirm.cancel")}
        onConfirm={() => {
          close();
          tasks.remove(target);
        }}
      />
    </Page>
  );
}

/** No plugin list: OMV has no index yet, or it lists none. Either way a check for updates gets one. */
function NoPluginList({ noIndex }: { noIndex: boolean }) {
  const { t } = useTranslation();
  return (
    <ServiceAnswer
      status="unknown"
      word={
        noIndex
          ? t("system.plugins.answer.noIndex")
          : t("system.plugins.answer.empty")
      }
      after={
        <div className="flex max-w-prose flex-col items-start gap-pair">
          <p className="text-foreground">
            {noIndex
              ? t("system.plugins.answer.noIndexText")
              : t("system.plugins.answer.emptyText")}
          </p>
          <Link to="/system/updatemgmt" className={routerLinkClass}>
            {t("system.plugins.answer.updatesLink")}
          </Link>
        </div>
      }
    />
  );
}

/** The installed plugins, then the ones on offer, with one search over both. */
function PluginsSection({
  plugins,
  busy,
  onInstall,
  onRemove,
}: {
  plugins: readonly PluginPackage[];
  busy: string | null;
  onInstall: (plugin: PluginPackage) => void;
  onRemove: (plugin: PluginPackage) => void;
}) {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const searching = search.trim() !== "";
  const { installed, available } = splitPlugins(searchPlugins(plugins, search));
  const all = pluginCounts(plugins);
  return (
    <PageSection aria-label={t("system.plugins.list.heading")}>
      {plugins.length >= SEARCH_FROM ? (
        <SearchField
          label={t("system.plugins.list.search")}
          hint={t("system.plugins.list.searchHint")}
          hintKind="rule"
          clearLabel={t("system.plugins.list.clear")}
          value={search}
          onValueChange={setSearch}
          className="w-full max-w-sm"
        />
      ) : null}
      <PageSection
        heading={t("system.plugins.list.installed")}
        className="not-first:mt-group"
        besideHeading={
          <span className="text-muted-foreground tabular-nums">
            {searching
              ? `${installed.length} / ${all.installed}`
              : all.installed}
          </span>
        }
      >
        {installed.length === 0 ? (
          <p role="status" className="text-muted-foreground">
            {searching
              ? t("system.plugins.list.noInstalledMatch")
              : t("system.plugins.list.noneInstalled")}
          </p>
        ) : (
          <PluginsList
            label={t("system.plugins.list.installedLabel")}
            plugins={installed}
            busy={busy}
            onInstall={onInstall}
            onRemove={onRemove}
          />
        )}
      </PageSection>
      <PageSection
        heading={t("system.plugins.list.available")}
        className="not-first:mt-group"
        besideHeading={
          <span className="text-muted-foreground tabular-nums">
            {searching
              ? `${available.length} / ${all.available}`
              : all.available}
          </span>
        }
      >
        {available.length === 0 ? (
          <p role="status" className="text-muted-foreground">
            {searching
              ? t("system.plugins.list.noAvailableMatch")
              : t("system.plugins.list.allInstalled")}
          </p>
        ) : (
          <PluginsList
            label={t("system.plugins.list.availableLabel")}
            plugins={available}
            busy={busy}
            onInstall={onInstall}
            onRemove={onRemove}
          />
        )}
      </PageSection>
    </PageSection>
  );
}

function RunButtons({
  onShow,
  onDismiss,
}: {
  onShow: () => void;
  onDismiss?: () => void;
}) {
  const { t } = useTranslation();
  return (
    <span className="flex flex-wrap gap-2">
      <Button variant="neutral" size="sm" onClick={onShow}>
        {t("system.plugins.run.showOutput")}
      </Button>
      {onDismiss === undefined ? null : (
        <Button variant="neutral" size="sm" onClick={onDismiss}>
          {t("system.plugins.run.dismiss")}
        </Button>
      )}
    </span>
  );
}

/**
 * Where an installed plugin's pages are: the plugins this interface has pages for (RAID, ZFS) open
 * their page; any other opens its home page here when the plugin index has it (the install's trigger
 * wrote the index again, and the task's end read it again), else the Add-ons page, which lists it.
 */
const PAGES_HERE = {
  "openmediavault-md": { to: "/storage/md", label: "nav.items.storage.md" },
  "openmediavault-zfs": { to: "/storage/zfs", label: "nav.items.storage.zfs" },
} as const;

function AfterInstall({ name }: { name: string }) {
  const { t } = useTranslation();
  const index = usePluginIndex(true);
  if (name in PAGES_HERE) {
    const here = PAGES_HERE[name as keyof typeof PAGES_HERE];
    return (
      <p>
        <Link to={here.to} className={routerLinkClass}>
          {t("system.plugins.run.openHere", { page: t(here.label) })}
        </Link>
      </p>
    );
  }
  const plugin = index.data?.plugins.find((p) => p.package === name);
  const top = plugin === undefined ? undefined : primaryEntry(plugin);
  const home = top?.page == null ? undefined : findPage(plugin, top.page);
  if (plugin !== undefined && home !== undefined) {
    return (
      <p>
        <Link
          to="/add-ons/$plugin/$page"
          params={{ plugin: plugin.id, page: home.slug }}
          className={routerLinkClass}
        >
          {t("system.plugins.run.openHere", { page: pluginTitle(plugin) })}
        </Link>
      </p>
    );
  }
  return (
    <p>
      <Link to="/add-ons" className={routerLinkClass}>
        {t("system.plugins.run.openAddOns")}
      </Link>
    </p>
  );
}

/** This session's install or removal: running, done or failed, with its output a press away. */
function PluginRunView({ tasks }: { tasks: Tasks }) {
  const { t } = useTranslation();
  const run = tasks.run;
  if (run === null) {
    return null;
  }
  const { task, name } = run;
  const install = run.action === "install";
  const show = () => tasks.showTask(task.id);
  if (task.state === "running") {
    return (
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <p role="status" className="max-w-prose">
          {install
            ? t("system.plugins.run.installing", { name })
            : t("system.plugins.run.removing", { name })}
        </p>
        <RunButtons onShow={show} />
      </div>
    );
  }
  if (task.state === "done") {
    return (
      <InlineAlert tone="neutral" role="status">
        <div className="flex flex-col items-start gap-2">
          <p>
            {install
              ? t("system.plugins.run.installed", { name })
              : t("system.plugins.run.removed", { name })}
          </p>
          {install ? <AfterInstall name={name} /> : null}
          <RunButtons onShow={show} onDismiss={tasks.dismiss} />
        </div>
      </InlineAlert>
    );
  }
  return (
    <InlineAlert
      tone="critical"
      role="alert"
      title={
        install
          ? t("system.plugins.run.installFailed", { name })
          : t("system.plugins.run.removeFailed", { name })
      }
    >
      <div className="flex flex-col gap-2">
        {isRpcError(task.error) ? (
          <ServerMessage label={t("app.serverMessage")}>
            {task.error.message}
          </ServerMessage>
        ) : null}
        <RunButtons onShow={show} onDismiss={tasks.dismiss} />
      </div>
    </InlineAlert>
  );
}
