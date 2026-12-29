// SPDX-License-Identifier: GPL-3.0-or-later
// A ZFS volume's page (slice 23): a block device of a fixed size on a pool, for a virtual machine's
// disk or an iSCSI target. The answer first (how much is written of its size, and whether its space is
// set aside on the pool), its share of the pool drawn with the rest muted, its facts with the device a
// computer reaches it by, then its snapshots, its size and compression, and deleting it apart at the
// end. Addressed by its full name, validated in the route; the row is found in Zfs.listPools and every
// later call uses its fields (UI-4). Deleting it is refused before the reader tries while it has
// snapshots (ZFS's refusal) or anything inside it (the plugin's). A normal user gets the "only
// administrators" page, and nothing is called first.
import type { ZfsObject } from "@atrium-ui/react-api-omv/generated";
import {
  Button,
  CopyButton,
  DeletePicture,
  EmptyState,
  FactList,
  FactListItem,
  FactListLabel,
  FactListSkeleton,
  FactListValue,
  Identifier,
  JobResult,
  Page,
  PageHeader,
  PageSection,
  Skeleton,
} from "@atrium-ui/react-ui-components";
import { Link, useParams } from "@tanstack/react-router";
import { Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import { formatBytes } from "../../format/format.ts";
import { useFsApi } from "../../hooks/useFsApi.ts";
import { useZfsApi } from "../../hooks/useZfsApi.ts";
import { useZfsPageWords } from "../../hooks/useZfsPageWords.tsx";
import { useZfsSnapshots } from "../../hooks/useZfsReads.ts";
import { useZfsPoolView } from "../../hooks/useZfsView.ts";
import { useZfsWords } from "../../hooks/useZfsWords.tsx";
import { useSession } from "../../session/sessionContext.ts";
import { routerLinkClass } from "../../shell/linkClass.ts";
import { useMemoryStore } from "../../shell/memoryStore.ts";
import { deleteRunOf, isDeleting, zfsActions } from "../../zfs/zfsActions.ts";
import {
  findFs,
  findPool,
  isUnknown,
  isUnusable,
  isVolumeRow,
  poolOf,
  snapshotsOf,
} from "../../zfs/zfsModel.ts";
import { nameOnPool, poolSpace } from "../../zfs/zfsPages.ts";
import { zfsSession } from "../../zfs/zfsSession.ts";
import { zfsParentOf } from "../../zfs/zfsTrail.ts";
import {
  thinOf,
  volumeDeleteBlockers,
  volumeDevice,
} from "../../zfs/zfsVolumes.ts";
import { IdentifierText } from "../atoms/IdentifierText.tsx";
import { PageTitle } from "../atoms/PageTitle.tsx";
import { PoolSpaceBar } from "../molecules/PoolSpaceBar.tsx";
import { ReadFailed } from "../molecules/ReadFailed.tsx";
import { ZfsNotInstalled } from "../molecules/ZfsNotInstalled.tsx";
import { ZfsDeleteBlockers } from "../organisms/ZfsDeleteBlockers.tsx";
import {
  ZfsDeleteDialog,
  type DeleteCheck,
} from "../organisms/ZfsDeleteDialog.tsx";
import { ZfsPluginSectionNav } from "../organisms/ZfsPluginPages.tsx";
import { OnThisPage } from "../organisms/ZfsPoolTop.tsx";
import { ZfsSnapshots } from "../organisms/ZfsSnapshots.tsx";
import { ZfsVolumeSettings } from "../organisms/ZfsVolumeSettings.tsx";
import { AdminOnlyPage } from "./AdminOnlyPage.tsx";
import { ZfsCrumbs } from "./ZfsPoolPage.tsx";

export function ZfsVolumeRoutePage() {
  const { _splat } = useParams({ from: "/_signedIn/storage/zfs/volumes/$" });
  const { t } = useTranslation();
  const session = useSession();
  if (session.status !== "signedIn") {
    return null;
  }
  if (session.role !== "admin") {
    return <AdminOnlyPage title={t("zfs.title")} />;
  }
  return (
    <ZfsVolume
      address={_splat === "" || _splat === undefined ? null : _splat}
    />
  );
}

const SECTIONS = {
  snapshots: "zfs-volume-snapshots",
  settings: "zfs-volume-settings",
  delete: "zfs-volume-delete",
} as const;

function NotFound({ pool }: { pool: string | null }) {
  const { t } = useTranslation();
  return (
    <Page opening={pool}>
      <PageHeader
        before={<ZfsCrumbs />}
        title={<PageTitle>{t("zfs.title")}</PageTitle>}
      >
        <EmptyState
          action={
            pool === null ? (
              <Link to="/storage/zfs" className={routerLinkClass}>
                {t("zfsFs.showAll")}
              </Link>
            ) : (
              <Link
                to="/storage/zfs/pools/$pool"
                params={{ pool }}
                className={routerLinkClass}
              >
                {t("zfsFs.showPool", { pool })}
              </Link>
            )
          }
        >
          {t("zfs.volumes.page.notFound")}
        </EmptyState>
      </PageHeader>
    </Page>
  );
}

function ZfsVolume({ address }: { address: string | null }) {
  const { t } = useTranslation();
  const words = useZfsWords();
  const pageWords = useZfsPageWords();
  const fsApi = useFsApi();
  const zfsApi = useZfsApi();
  const pool = address === null ? null : (address.split("/")[0] ?? null);
  const v = useZfsPoolView(pool);
  const found: ZfsObject | undefined =
    address === null || v.rows === undefined
      ? undefined
      : findFs(v.rows, address);
  const row = found !== undefined && isVolumeRow(found) ? found : undefined;
  const snapshots = useZfsSnapshots(row !== undefined);
  const memory = useMemoryStore(zfsSession);
  useMemoryStore(zfsActions);
  const openerRef = useRef<HTMLButtonElement>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleted, setDeleted] = useState<{
    volume: string;
    pool: string;
  } | null>(null);
  const [cut, setCut] = useState(false);

  const refresh = () =>
    Promise.allSettled([
      v.list.refetch(),
      v.report?.refetch(),
      snapshots.refetch(),
    ]);

  // The deletion's dialog stays open while its run lasts, also once the volume is gone from the list.
  const deleteDialog = (
    path: string,
    onPool: string,
    check: () => Promise<DeleteCheck>,
  ) => (
    <ZfsDeleteDialog
      open={deleteOpen || deleteRunOf(path) !== undefined}
      onClose={() => setDeleteOpen(false)}
      kind="volume"
      pool={onPool}
      name={path}
      check={check}
      openerRef={openerRef}
      words={{
        checkingTitle: t("zfs.volumes.delete.dialogTitle", { volume: path }),
        checking: t("zfs.volumes.delete.checking"),
        title: t("zfs.volumes.delete.dialogTitle", { volume: path }),
        description: (
          <Trans
            i18nKey="zfs.volumes.delete.consequence"
            components={{ volume: <IdentifierText value={path} /> }}
          />
        ),
        typed: {
          confirmText: path,
          prompt: t("zfs.volumes.delete.typePrompt", { volume: path }),
        },
        confirm: t("zfs.volumes.delete.confirm"),
        goneBody: t("zfs.volumes.delete.gone"),
        stepDelete: t("zfs.volumes.delete.step"),
        task: t("zfs.volumes.delete.task", { volume: path }),
        failed: t("zfs.volumes.delete.failed", { volume: path }),
        goneAnyway: t("zfs.volumes.delete.goneAnyway"),
        unknown: t("zfs.volumes.delete.unknown", { volume: path }),
      }}
      onDone={(outcome) => {
        setDeleteOpen(false);
        if (outcome === "unknown") {
          setCut(true);
        } else {
          setDeleted({ volume: path, pool: onPool });
        }
        void refresh();
      }}
    />
  );

  if (v.missing) {
    return (
      <Page opening={address}>
        <PageHeader title={<PageTitle>{t("zfs.title")}</PageTitle>}>
          <ZfsNotInstalled />
        </PageHeader>
      </Page>
    );
  }
  if (
    deleted === null &&
    address !== null &&
    deleteRunOf(address) !== undefined &&
    row === undefined
  ) {
    return (
      <Page opening={address}>
        <PageHeader
          before={<ZfsCrumbs under={zfsParentOf(address)} />}
          title={<PageTitle>{t("zfs.title")}</PageTitle>}
        >
          {deleteDialog(address, pool ?? "", () =>
            Promise.resolve({ kind: "gone" }),
          )}
        </PageHeader>
      </Page>
    );
  }
  if (deleted !== null) {
    return (
      <Page opening={address}>
        <PageHeader
          before={<ZfsCrumbs under={zfsParentOf(deleted.volume)} />}
          title={<PageTitle>{t("zfs.title")}</PageTitle>}
        >
          <JobResult
            result={{
              status: "succeeded",
              statusLabel: t("addStorage.state.succeeded"),
              message: (
                <>
                  <span className="block font-semibold">
                    {t("zfs.volumes.delete.doneTitle", {
                      volume: deleted.volume,
                    })}
                  </span>
                  <span className="block">
                    <Trans
                      i18nKey="zfs.volumes.delete.doneBody"
                      components={{
                        pool: <IdentifierText value={deleted.pool} />,
                      }}
                    />
                  </span>
                </>
              ),
            }}
            dismissLabel={t("zfsDelete.dismiss")}
            onDismiss={() => setDeleted(null)}
          />
          <p>
            <Link
              to="/storage/zfs/pools/$pool"
              params={{ pool: deleted.pool }}
              className={routerLinkClass}
            >
              {t("zfsFs.openPool", { pool: deleted.pool })}
            </Link>
          </p>
        </PageHeader>
      </Page>
    );
  }
  if (address === null) {
    return <NotFound pool={null} />;
  }
  if (v.rows === undefined) {
    return (
      <Page opening={address}>
        {v.list.isError ? (
          <PageHeader
            before={<ZfsCrumbs />}
            title={<PageTitle>{t("zfs.title")}</PageTitle>}
          >
            <ReadFailed
              error={v.list.error}
              retrying={v.list.isFetching}
              onRetry={() => void v.list.refetch()}
            >
              {t("zfs.volumes.page.loadFailed")}
            </ReadFailed>
          </PageHeader>
        ) : (
          <div className="flex flex-col gap-pair">
            <ZfsCrumbs />
            <div
              role="status"
              aria-busy="true"
              className="flex flex-col gap-group"
            >
              <span className="sr-only">{t("zfs.volumes.page.loading")}</span>
              <Skeleton className="h-8 w-48" />
              <FactListSkeleton rows={4} />
            </div>
          </div>
        )}
      </Page>
    );
  }
  if (row === undefined) {
    return <NotFound pool={pool !== null && v.view !== null ? pool : null} />;
  }

  const poolName = poolOf(row);
  const state = v.view?.state ?? null;
  const poolRow = findPool(v.rows, poolName);
  const size = row.size ?? 0;
  const thin = thinOf(row);
  const running = isDeleting(deleteRunOf(row.path));
  const blockers = volumeDeleteBlockers(
    row,
    v.rows,
    {
      data: snapshots.data?.data,
      failed: snapshots.isError,
      error: snapshots.error,
    },
    state !== null && isUnknown(state),
    memory.changing.includes(poolName) && !running,
  );
  const poolSpaceNow =
    poolRow === undefined ? null : poolSpace(v.rows, poolRow);
  const partName = nameOnPool(row.path, poolName);
  const isPart =
    poolSpaceNow !== null &&
    poolSpaceNow.parts.some((p) => p.name === partName);
  const snapshotCount =
    snapshots.data === undefined
      ? null
      : snapshotsOf(snapshots.data.data, row.path).length;

  const check = async (): Promise<DeleteCheck> => {
    const settle = <T,>(p: Promise<T>) =>
      p.then(
        (value) => ({ data: value, failed: false as const }),
        (error: unknown) => ({ data: undefined, failed: true as const, error }),
      );
    const [list, all, pendingNow] = await Promise.all([
      zfsApi.list(),
      settle(zfsApi.snapshots()),
      fsApi.pending(),
    ]);
    const now = findFs(list, row.path);
    if (now === undefined || !isVolumeRow(now)) {
      return { kind: "gone" };
    }
    const nowBlockers = volumeDeleteBlockers(now, list, all, false, false);
    if (nowBlockers === null || nowBlockers.length > 0) {
      return {
        kind: "refused",
        body: <ZfsDeleteBlockers blockers={nowBlockers ?? []} of="volume" />,
      };
    }
    if (pendingNow.length > 0) {
      return { kind: "preflight", modules: pendingNow };
    }
    return {
      kind: "confirm",
      request: { type: "Volume", name: now.path },
      details: (
        <div className="flex flex-col gap-pair">
          <div className="flex justify-center rounded-control bg-muted px-3 pt-4 pb-3">
            <DeletePicture
              item={<span dir="auto">{now.path}</span>}
              dependents={[]}
              caption={t("zfs.volumes.delete.caption", { volume: now.path })}
            />
          </div>
          <p>
            <Trans
              i18nKey="zfs.volumes.delete.facts"
              values={{
                size: formatBytes(now.size ?? 0),
                used: formatBytes(now.used),
              }}
              components={{
                pool: <IdentifierText value={poolOf(now)} />,
              }}
            />
          </p>
        </div>
      ),
    };
  };

  return (
    <Page opening={address} className="max-w-4xl">
      <PageHeader
        before={<ZfsCrumbs under={zfsParentOf(row.path)} />}
        title={
          <PageTitle
            documentTitle={t("zfs.volumes.page.documentTitle", {
              volume: row.path,
            })}
          >
            <span
              aria-hidden="true"
              dir="auto"
              className="[overflow-wrap:anywhere]"
            >
              {row.path}
            </span>
            <span className="sr-only">
              {t("zfs.volumes.page.name", { volume: row.path })}
            </span>
          </PageTitle>
        }
        subtitle={t("zfs.volumes.page.subtitle", {
          pool: poolName,
          size: formatBytes(size),
        })}
      >
        <ZfsPluginSectionNav underZfs />
        {/* The answer: how much is written, and whether its space is set aside. */}
        <p role="status" className="max-w-prose text-lg text-foreground">
          {t(`zfs.volumes.page.answer.${thin}`, {
            used: formatBytes(row.used),
            size: formatBytes(size),
          })}
        </p>
        {cut ? (
          <p role="status">
            {t("zfs.volumes.delete.unknown", { volume: row.path })}
          </p>
        ) : null}
        {isPart && poolSpaceNow !== null ? (
          <PoolSpaceBar
            total={poolSpaceNow.total}
            parts={poolSpaceNow.parts}
            ownFolder={poolSpaceNow.own}
            highlight={partName}
            format={formatBytes}
            words={pageWords.spaceWords(true)}
            className="max-w-full"
          />
        ) : null}
        <FactList
          layout="grid"
          aria-label={t("zfs.volumes.page.factsLabel", { volume: row.path })}
          className="max-w-prose"
        >
          <FactListItem>
            <FactListLabel>{t("zfs.volumes.fact.size")}</FactListLabel>
            <FactListValue>{formatBytes(size)}</FactListValue>
          </FactListItem>
          <FactListItem>
            <FactListLabel>{t("zfs.volumes.fact.written")}</FactListLabel>
            <FactListValue>{formatBytes(row.used)}</FactListValue>
          </FactListItem>
          <FactListItem>
            <FactListLabel>{t("zfs.volumes.fact.space")}</FactListLabel>
            <FactListValue>{t(`zfs.volumes.thin.${thin}`)}</FactListValue>
          </FactListItem>
          <FactListItem>
            <FactListLabel>{t("zfs.volumes.fact.compression")}</FactListLabel>
            <FactListValue>{words.compressionText(row)}</FactListValue>
          </FactListItem>
          <FactListItem>
            <FactListLabel>{t("zfs.volumes.fact.snapshots")}</FactListLabel>
            <FactListValue>
              {snapshotCount === null
                ? snapshots.isError
                  ? t("common.notAvailable")
                  : "…"
                : t("zfs.volumes.fact.snapshotCount", {
                    count: snapshotCount,
                  })}
            </FactListValue>
          </FactListItem>
          <FactListItem>
            <FactListLabel>{t("zfs.volumes.fact.device")}</FactListLabel>
            <FactListValue className="flex flex-wrap items-center gap-2">
              <Identifier className="[overflow-wrap:anywhere]">
                {volumeDevice(row.path)}
              </Identifier>
              <CopyButton
                text={volumeDevice(row.path)}
                label={t("zfs.volumes.fact.copyDevice")}
                copiedLabel={t("common.copied")}
                selectedLabel={t("common.copySelected")}
              />
            </FactListValue>
          </FactListItem>
        </FactList>
        <OnThisPage
          items={[
            [SECTIONS.snapshots, t("zfs.pages.fs.jump.snapshots")],
            [SECTIONS.settings, t("zfs.volumes.settings.title")],
            [SECTIONS.delete, t("zfs.volumes.delete.title")],
          ]}
        />
      </PageHeader>

      <ZfsSnapshots
        id={SECTIONS.snapshots}
        row={row}
        rows={v.rows}
        pool={poolName}
        state={state}
        snapshots={{
          data: snapshots.data?.data,
          isError: snapshots.isError,
          error: snapshots.error,
          isFetching: snapshots.isFetching,
          refetch: () => snapshots.refetch(),
        }}
        shares={undefined}
        onChanged={() => void refresh()}
        volume
      />

      <ZfsVolumeSettings
        id={SECTIONS.settings}
        row={row}
        readOnly={
          state === null ||
          isUnknown(state) ||
          isUnusable(state) ||
          poolRow === undefined
        }
        onSaved={() => void refresh()}
      />

      <PageSection
        id={SECTIONS.delete}
        heading={t("zfs.volumes.delete.title")}
        icon={<Trash2 />}
        lead={t("zfs.volumes.delete.intro")}
        leadVisible
        ruled
      >
        {blockers === null ? (
          <p role="status" aria-busy="true" className="text-muted-foreground">
            {t("zfs.volumes.delete.checking")}
          </p>
        ) : null}
        <div className="flex flex-wrap items-start gap-3">
          <Button
            ref={openerRef}
            variant="neutral"
            disabled={blockers === null || (blockers.length > 0 && !running)}
            focusableWhenDisabled
            aria-describedby={
              blockers !== null && blockers.length > 0
                ? "zfs-volume-delete-why"
                : undefined
            }
            onClick={
              running || (blockers !== null && blockers.length === 0)
                ? () => setDeleteOpen(true)
                : undefined
            }
          >
            {t("zfs.volumes.delete.open")}
          </Button>
          {blockers !== null && blockers.length > 0 && !running ? (
            <div id="zfs-volume-delete-why" className="flex flex-col gap-pair">
              <ZfsDeleteBlockers blockers={blockers} of="volume" />
              {blockers.some((b) => b.kind === "unread") ? (
                <p>
                  <Button
                    variant="neutral"
                    size="sm"
                    onClick={() => void refresh()}
                  >
                    {t("common.tryAgain")}
                  </Button>
                </p>
              ) : null}
            </div>
          ) : null}
        </div>
        {deleteDialog(row.path, poolName, check)}
      </PageSection>
    </Page>
  );
}
