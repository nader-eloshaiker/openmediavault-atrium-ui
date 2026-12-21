// SPDX-License-Identifier: GPL-3.0-or-later
// A plugin's Page setup (plugin contracts, section 8.1; decision D14), for administrators: how Atrium
// UI shows the plugin's pages and how it asks before each change, and where each value comes from
// (the plugin's own pages, the setup its owner packaged, or the administrator's correction). Each
// change and each page opens a dialog that saves at once through Atrium UI's own AtriumUi service; the
// page setup in effect exports as a file built in the browser, and a file imports through the same
// check. The route's segment only selects an installed plugin; the service refuses any other.
import type {
  PageSetup,
  PageSetupCall,
  PageSetupDocument,
  PageSetupKind,
  PageSetupPage,
  PageSetupSaveResult,
} from "@atrium-ui/react-api-omv/generated";
import { usePluginIndex } from "@atrium-ui/react-api-omv/plugins";
import { isRpcError } from "@atrium-ui/react-api-omv/transport";
import {
  AreaTile,
  BreadcrumbItem,
  Breadcrumbs,
  Button,
  ConfirmDialog,
  Disclosure,
  DisclosurePanel,
  DisclosureTrigger,
  EmptyState,
  InlineAlert,
  List,
  ListRow,
  Page,
  PageHeader,
  PageSection,
  RowIcon,
  RowLink,
  Skeleton,
  useToast,
} from "@atrium-ui/react-ui-components";
import { Link } from "@tanstack/react-router";
import {
  ChartLine,
  Eraser,
  FileText,
  KeyRound,
  LayoutGrid,
  List as ListIcon,
  PanelsTopLeft,
  Power,
  ScrollText,
  ShieldCheck,
  SquareCheck,
  Waypoints,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import {
  usePageSetupRead,
  usePageSetupWrites,
} from "../../hooks/usePageSetup.ts";
import {
  callTitle,
  exportFileName,
  exportText,
  IMPORT_LIMIT_BYTES,
  loweredBy,
  pageKind,
  readImport,
  type ImportRefusal,
} from "../../plugins/pageSetupModel.ts";
import { PluginIcon } from "../../plugins/pluginIcons.tsx";
import {
  findPlugin,
  pluginTitle,
  primaryEntry,
} from "../../plugins/pluginIndex.ts";
import { useSession } from "../../session/sessionContext.ts";
import { PageTitle } from "../atoms/PageTitle.tsx";
import {
  LowerSentence,
  PageSetupCallDialog,
  PageSetupPageDialog,
  Refused,
  SourceLine,
} from "../organisms/PageSetupDialogs.tsx";
import { AdminOnlyPage } from "./AdminOnlyPage.tsx";
import { PluginNotFound } from "./PluginPage.tsx";

/** The plugin's `$plugin` segment, as the tool names a plugin's id: the package without its prefix. */
const PLUGIN_ID = /^[a-z0-9][a-z0-9+.-]{0,63}$/;
const packageOf = (plugin: string) => `openmediavault-${plugin}`;

export function PluginPageSetupPage({ plugin }: { plugin: string }) {
  const { t } = useTranslation();
  const session = useSession();
  const signedIn = session.status === "signedIn";
  const admin = signedIn && session.role === "admin";
  const valid = PLUGIN_ID.test(plugin);
  const pkg = packageOf(plugin);
  const read = usePageSetupRead(pkg, admin && valid);
  const index = usePluginIndex(signedIn);
  if (!signedIn) {
    return null;
  }
  if (!valid) {
    return <PluginNotFound />;
  }
  if (!admin) {
    return <AdminOnlyPage title={t("pageSetup.title")} />;
  }
  const indexed = findPlugin(index.data, plugin);
  const name =
    indexed === undefined ? (read.data?.package ?? pkg) : pluginTitle(indexed);
  if (read.data === undefined) {
    if (read.isError) {
      return (
        <Page>
          <SetupHeader plugin={plugin} name={name} />
          <PageSection>
            <EmptyState
              className="max-w-4xl"
              action={
                <Link to="/add-ons" className="text-action-label underline">
                  {t("pluginPages.notFound.back")}
                </Link>
              }
            >
              {isRpcError(read.error) &&
              /not installed/i.test(read.error.message)
                ? t("pageSetup.notInstalled")
                : t("pageSetup.loadFailed")}
            </EmptyState>
          </PageSection>
        </Page>
      );
    }
    return (
      <Page>
        <div aria-busy="true" className="flex flex-col gap-3">
          <p role="status" className="sr-only">
            {t("pageSetup.loading")}
          </p>
          <Skeleton className="h-8 w-64" />
          <Skeleton className="w-96 max-w-full" />
        </div>
      </Page>
    );
  }
  return <PageSetupView plugin={plugin} name={name} view={read.data} />;
}

function SetupHeader({
  plugin,
  name,
  view,
  children,
}: {
  plugin: string;
  name: string;
  view?: PageSetup;
  children?: ReactNode;
}) {
  const { t } = useTranslation();
  const index = usePluginIndex(true);
  const indexed = findPlugin(index.data, plugin);
  const top = indexed === undefined ? undefined : primaryEntry(indexed);
  return (
    <PageHeader
      before={
        <Breadcrumbs aria-label={t("app.breadcrumb")}>
          {top?.page == null ? (
            <BreadcrumbItem render={<Link to="/add-ons" />}>
              {t("addOns.title")}
            </BreadcrumbItem>
          ) : (
            <BreadcrumbItem
              render={
                <Link
                  to="/add-ons/$plugin/$page"
                  params={{ plugin, page: top.page }}
                />
              }
            >
              <bdi dir="auto">{name}</bdi>
            </BreadcrumbItem>
          )}
          <BreadcrumbItem current>{t("pageSetup.title")}</BreadcrumbItem>
        </Breadcrumbs>
      }
      title={
        <div className="flex min-w-0 items-center gap-3.5">
          <AreaTile>
            <PluginIcon name={top?.icon ?? null} group={top?.group ?? null} />
          </AreaTile>
          <PageTitle documentTitle={`${t("pageSetup.title")} – ${name}`}>
            {t("pageSetup.title")}
          </PageTitle>
        </div>
      }
      about={t("pageSetup.lead", { plugin: name })}
      subtitle={view === undefined ? undefined : <BuiltLine view={view} />}
    >
      {children}
    </PageHeader>
  );
}

function BuiltLine({ view }: { view: PageSetup }) {
  const { t } = useTranslation();
  const parts = [
    view.source === "packaged"
      ? t("pageSetup.built.packaged")
      : t("pageSetup.built.reading"),
  ];
  const first = view.corrected
    ? `${parts[0] ?? ""}, ${t("pageSetup.built.corrected")}`
    : (parts[0] ?? "");
  return (
    <span className="text-sm text-muted-foreground">
      {first}
      {view.version === null ? null : (
        <>
          {" · "}
          <bdi dir="auto">
            {t("pageSetup.built.version", { version: view.version })}
          </bdi>
        </>
      )}
    </span>
  );
}

const KIND_ORDER: Readonly<Record<PageSetupKind, number>> = {
  data: 0,
  service: 1,
  access: 2,
  none: 3,
};

function PageSetupView({
  plugin,
  name,
  view,
}: {
  plugin: string;
  name: string;
  view: PageSetup;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const writes = usePageSetupWrites(view.package);
  const [openCall, setOpenCall] = useState<string | null>(null);
  const [openPage, setOpenPage] = useState<string | null>(null);
  const pageNames = useMemo(
    () =>
      new Map(
        view.pages.flatMap((p) => p.slugs.map((s) => [s, p.title] as const)),
      ),
    [view.pages],
  );
  const changes = view.calls
    .filter((c) => !c.readonly)
    .sort(
      (a, b) =>
        KIND_ORDER[a.kind] - KIND_ORDER[b.kind] || a.key.localeCompare(b.key),
    );
  const reads = view.calls.filter((c) => c.readonly);
  const saved = () =>
    toast.show({ title: t("pageSetup.save.saved", { plugin: name }) });

  return (
    <Page>
      <SetupHeader plugin={plugin} name={name} view={view}>
        <FileActions view={view} name={name} save={writes.save} />
      </SetupHeader>

      {view.correctionRefused.length === 0 ? null : (
        <div className="max-w-4xl">
          <Refused
            title={t("pageSetup.refused.title")}
            reasons={[t("pageSetup.refused.text"), ...view.correctionRefused]}
          />
        </div>
      )}
      {view.setAside.length === 0 ? null : (
        <InlineAlert
          tone="neutral"
          icon="warning"
          title={t("pageSetup.setAside.title")}
          className="max-w-4xl"
        >
          <p>{t("pageSetup.setAside.text")}</p>
          <ul className="m-0 mt-1 flex list-disc flex-col gap-1 ps-5">
            {view.setAside.map((r) => (
              <li key={r}>
                <bdi dir="auto">{r}</bdi>
              </li>
            ))}
          </ul>
        </InlineAlert>
      )}
      {view.published ? null : (
        <InlineAlert tone="neutral" className="max-w-4xl">
          {t("pageSetup.unpublished")}
        </InlineAlert>
      )}

      <div className="grid min-w-0 gap-section xl:grid-cols-2 xl:gap-x-12">
        <PageSection
          heading={t("pageSetup.calls.title")}
          lead={t("pageSetup.calls.lead")}
          icon={<ShieldCheck />}
        >
          <List aria-label={t("pageSetup.calls.list")}>
            {changes.map((row) => (
              <CallRow
                key={row.key}
                row={row}
                view={view}
                pageNames={pageNames}
                onOpen={() => setOpenCall(row.key)}
              />
            ))}
          </List>
          {reads.length === 0 ? null : (
            <Disclosure>
              <DisclosureTrigger>
                {t("pageSetup.calls.reads", { count: reads.length })}
              </DisclosureTrigger>
              <DisclosurePanel>
                <div className="flex flex-col gap-group pt-3">
                  <p className="text-sm text-muted-foreground">
                    {t("pageSetup.calls.readsLead")}
                  </p>
                  <List
                    aria-label={t("pageSetup.calls.reads", {
                      count: reads.length,
                    })}
                  >
                    {reads.map((row) => (
                      <CallRow
                        key={row.key}
                        row={row}
                        view={view}
                        pageNames={pageNames}
                        onOpen={() => setOpenCall(row.key)}
                      />
                    ))}
                  </List>
                </div>
              </DisclosurePanel>
            </Disclosure>
          )}
        </PageSection>

        <PageSection
          heading={t("pageSetup.pages.title")}
          lead={t("pageSetup.pages.lead")}
          icon={<Waypoints />}
        >
          <List aria-label={t("pageSetup.pages.list")}>
            {view.pages.map((row) => (
              <PageRow
                key={row.component}
                row={row}
                onOpen={() => setOpenPage(row.component)}
              />
            ))}
          </List>
        </PageSection>
      </div>

      <ResetSection view={view} name={name} reset={writes.reset} />

      <PageSetupCallDialog
        view={view}
        row={view.calls.find((c) => c.key === openCall) ?? null}
        pageNames={pageNames}
        onClose={() => setOpenCall(null)}
        onSave={writes.save}
        onSaved={saved}
      />
      <PageSetupPageDialog
        view={view}
        row={view.pages.find((p) => p.component === openPage) ?? null}
        onClose={() => setOpenPage(null)}
        onSave={writes.save}
        onSaved={saved}
      />
    </Page>
  );
}

const KIND_ICON = {
  none: SquareCheck,
  access: KeyRound,
  service: Power,
  data: Eraser,
} as const;

/** What the confirmation of a change asks, in words. */
function Asks({
  row,
  columns,
}: {
  row: PageSetupCall;
  columns: ReadonlyMap<string, string>;
}) {
  const { t } = useTranslation();
  switch (row.kind) {
    case "none":
      return <>{t("pageSetup.asks.none")}</>;
    case "data":
      return (
        <>
          {row.typeField === null
            ? t("pageSetup.asks.type")
            : t("pageSetup.asks.typeField", {
                field: (
                  columns.get(row.typeField) ?? row.typeField
                ).toLowerCase(),
              })}
        </>
      );
    default:
      return <>{t("pageSetup.asks.confirm")}</>;
  }
}

function CallRow({
  row,
  view,
  pageNames,
  onOpen,
}: {
  row: PageSetupCall;
  view: PageSetup;
  pageNames: ReadonlyMap<string, string>;
  onOpen: () => void;
}) {
  const { t } = useTranslation();
  const Icon = KIND_ICON[row.kind];
  const columns = new Map(
    view.pages.flatMap((p) => p.columns.map((c) => [c.prop, c.name] as const)),
  );
  const pages = [...new Set(row.usedBy.map((s) => pageNames.get(s) ?? s))];
  const corrected =
    row.from.kind === "correction" || row.from.readonly === "correction";
  return (
    <ListRow data-kind={row.kind}>
      <RowIcon>
        <Icon />
      </RowIcon>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="flex min-w-0 flex-wrap items-baseline gap-x-2">
          <RowLink
            render={<button type="button" onClick={onOpen} />}
            className="text-start"
          >
            {callTitle(row.key)}
          </RowLink>
          <span className="font-mono text-sm text-muted-foreground">
            {row.key}
          </span>
        </span>
        <span className="text-sm text-foreground">
          {row.readonly ? (
            t("pageSetup.callDialog.readonly")
          ) : (
            <>
              {t(`pageSetup.kind.${row.kind}`)}
              {" · "}
              <Asks row={row} columns={columns} />
            </>
          )}
        </span>
        {row.lost === null ? null : (
          <span className="text-sm text-muted-foreground">
            <bdi dir="auto">{row.lost}</bdi>
          </span>
        )}
        <span className="text-sm text-muted-foreground">
          {pages.length === 0
            ? null
            : t("pageSetup.calls.on", { pages: pages.join(", ") })}
          {pages.length === 0 ? null : " · "}
          <SourceLine source={corrected ? "correction" : row.from.kind} />
        </span>
      </span>
    </ListRow>
  );
}

const PAGE_ICON = {
  form: FileText,
  table: ListIcon,
  text: ScrollText,
  navigation: LayoutGrid,
  tabs: PanelsTopLeft,
  graph: ChartLine,
  unknown: FileText,
} as const;

function PageRow({ row, onOpen }: { row: PageSetupPage; onOpen: () => void }) {
  const { t } = useTranslation();
  const kind = pageKind(row.kind);
  const Icon = PAGE_ICON[kind];
  const corrected =
    Object.values(row.from).includes("correction") ||
    row.fields.some((f) => Object.values(f.from).includes("correction")) ||
    row.columns.some((c) => c.from.name === "correction");
  return (
    <ListRow data-opens={row.opensHere ? "here" : "classic"}>
      <RowIcon>
        <Icon />
      </RowIcon>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="flex min-w-0 flex-wrap items-baseline gap-x-2">
          <RowLink
            render={<button type="button" onClick={onOpen} />}
            className="text-start"
          >
            <bdi dir="auto">{row.title}</bdi>
          </RowLink>
          <span className="text-sm text-muted-foreground">
            {t(`pageSetup.pages.kind.${kind}`)}
            {" · "}
            <span className="font-mono">{row.slugs.join(", ")}</span>
          </span>
        </span>
        <span className="text-sm text-foreground">
          {row.opensHere
            ? t("pageSetup.pages.here")
            : t("pageSetup.pages.classic")}
        </span>
        {row.opensHere || row.why.length === 0 ? null : (
          <span className="text-sm text-muted-foreground">
            <bdi dir="auto">{row.why[0]}</bdi>
          </span>
        )}
        <SourceLine source={corrected ? "correction" : row.from.opensHere} />
      </span>
    </ListRow>
  );
}

/** Export and import: a file the browser builds and reads; no address serves it. */
function FileActions({
  view,
  name,
  save,
}: {
  view: PageSetup;
  name: string;
  save: (doc: PageSetupDocument) => Promise<PageSetupSaveResult>;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const downloadRef = useRef<HTMLAnchorElement>(null);
  const [downloadUrl, setDownloadUrl] = useState<string | undefined>();
  const [refused, setRefused] = useState<string[]>([]);
  const [failure, setFailure] = useState<unknown>(null);
  const [pending, setPending] = useState<PageSetupDocument | null>(null);
  const [running, setRunning] = useState(false);

  // Once the link carries the new file, follow it; the file is released when it is replaced or the
  // page goes away.
  useEffect(() => {
    if (downloadUrl === undefined) {
      return undefined;
    }
    downloadRef.current?.click();
    return () => URL.revokeObjectURL(downloadUrl);
  }, [downloadUrl]);

  const refusalWords = (r: ImportRefusal): string => {
    switch (r.kind) {
      case "tooLarge":
        return t("pageSetup.file.tooLarge");
      case "notJson":
        return t("pageSetup.file.notJson");
      case "notPageSetup":
        return t("pageSetup.file.notPageSetup");
      case "otherPlugin":
        return t("pageSetup.file.otherPlugin", {
          other: r.package,
          package: view.package,
        });
    }
  };

  const send = async (doc: PageSetupDocument) => {
    setRunning(true);
    try {
      const result = await save(doc);
      if (result.saved) {
        setPending(null);
        toast.show({ title: t("pageSetup.file.imported", { plugin: name }) });
      } else {
        setPending(null);
        setRefused(result.refused);
      }
    } catch (error) {
      setPending(null);
      setFailure(error);
    } finally {
      setRunning(false);
    }
  };

  const chosen = (text: string) => {
    const read = readImport(text, view.package);
    if ("refused" in read) {
      setRefused([refusalWords(read.refused)]);
      return;
    }
    if (loweredBy(view, read.doc).length > 0) {
      setPending(read.doc);
      return;
    }
    void send(read.doc);
  };

  const lowered = pending === null ? [] : loweredBy(view, pending);
  const pageNames = new Map(
    view.pages.flatMap((p) => p.slugs.map((s) => [s, p.title] as const)),
  );

  return (
    <div className="flex max-w-4xl flex-col gap-group">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="neutral"
          onClick={() =>
            setDownloadUrl(
              URL.createObjectURL(
                new Blob([exportText(view.pageSetup)], {
                  type: "application/json;charset=utf-8",
                }),
              ),
            )
          }
        >
          {t("pageSetup.file.export")}
        </Button>
        <input
          ref={inputRef}
          type="file"
          accept=".json,application/json"
          aria-label={t("pageSetup.file.title")}
          aria-hidden="true"
          tabIndex={-1}
          className="sr-only"
          onChange={(event) => {
            const file = event.target.files?.[0];
            // Cleared at once, so the same file can be chosen again and no reference stays.
            event.target.value = "";
            setRefused([]);
            setFailure(null);
            if (file === undefined) {
              return;
            }
            if (file.size > IMPORT_LIMIT_BYTES) {
              setRefused([t("pageSetup.file.tooLarge")]);
              return;
            }
            file
              .text()
              .then(chosen, () => setRefused([t("pageSetup.file.readFailed")]));
          }}
        />
        <Button
          type="button"
          variant="neutral"
          loading={running && pending === null}
          onClick={() => inputRef.current?.click()}
        >
          {t("pageSetup.file.import")}
        </Button>
        <span className="text-sm text-muted-foreground">
          {t("pageSetup.file.lead")}
        </span>
        {downloadUrl === undefined ? null : (
          <a
            ref={downloadRef}
            href={downloadUrl}
            download={exportFileName(view.package)}
            hidden
            tabIndex={-1}
            aria-hidden="true"
          />
        )}
      </div>
      {refused.length === 0 ? null : (
        <Refused title={t("pageSetup.file.importRefused")} reasons={refused} />
      )}
      {failure === null ? null : (
        <Refused
          title={t("pageSetup.file.importRefused")}
          reasons={
            isRpcError(failure)
              ? [failure.message]
              : [t("pageSetup.save.failed")]
          }
        />
      )}
      <ConfirmDialog
        open={pending !== null}
        onOpenChange={(open) => {
          if (!open && !running) {
            setPending(null);
          }
        }}
        title={t("pageSetup.lower.importTitle")}
        description={
          <span className="flex flex-col gap-1">
            {lowered.map(({ row, to }) => (
              <span key={row.key}>
                <LowerSentence
                  row={row}
                  to={to}
                  pageName={pageNames.get(row.usedBy[0] ?? "") ?? name}
                />
              </span>
            ))}
          </span>
        }
        confirmLabel={t("pageSetup.lower.importConfirm")}
        cancelLabel={t("pageSetup.reset.cancel")}
        pending={running}
        onConfirm={() => {
          if (pending !== null) {
            void send(pending);
          }
        }}
      />
    </div>
  );
}

function ResetSection({
  view,
  name,
  reset,
}: {
  view: PageSetup;
  name: string;
  reset: () => Promise<void>;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <PageSection
      heading={t("pageSetup.reset.title")}
      lead={
        view.corrected ? t("pageSetup.reset.lead") : t("pageSetup.reset.none")
      }
      leadVisible
      ruled
      className="max-w-4xl"
    >
      <div>
        <Button
          type="button"
          variant="neutral"
          disabled={!view.corrected}
          onClick={() => {
            setError(null);
            setOpen(true);
          }}
        >
          {t("pageSetup.reset.button")}
        </Button>
      </div>
      <ConfirmDialog
        open={open}
        onOpenChange={(next) => {
          if (!next && !running) {
            setOpen(false);
          }
        }}
        title={t("pageSetup.reset.confirmTitle", { plugin: name })}
        description={t("pageSetup.reset.confirmText")}
        confirmLabel={t("pageSetup.reset.confirm")}
        cancelLabel={t("pageSetup.reset.cancel")}
        pending={running}
        error={error ?? undefined}
        onConfirm={() => {
          setRunning(true);
          setError(null);
          reset()
            .then(() => {
              setOpen(false);
              toast.show({
                title: t("pageSetup.reset.done", { plugin: name }),
              });
            })
            .catch((e: unknown) =>
              setError(
                isRpcError(e)
                  ? `${t("pageSetup.reset.failed")} ${e.message}`
                  : t("pageSetup.reset.failed"),
              ),
            )
            .finally(() => setRunning(false));
        }}
      />
    </PageSection>
  );
}
