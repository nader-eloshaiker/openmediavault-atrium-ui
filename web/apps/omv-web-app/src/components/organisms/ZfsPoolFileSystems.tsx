// SPDX-License-Identifier: GPL-3.0-or-later
// What a pool holds (redesign-zfs 3.3; phase 5 ZFS design 2.6): its space split by file system, then
// its file systems and volumes as a table, each with its state (mounted, locked, not mounted, or no
// folder), what it holds, its snapshot count, and how many shared folders use it; the pool's own folder
// last. The snapshot list is read once when the page opens, as a file system's page reads it (0.6: a
// read that may touch the disks only on a page the reader opened, never polled); until it answers the
// count this session's file-system pages saw stands, and a failed read says so in words. A volume's
// row opens its page and says how its space is held (slice 23). "Add a file system" and "Create a
// volume" under it, the first in the accent while the pool holds none, unavailable with the reason
// when refused. "What is a file system?" once, as a disclosure. A narrow table stacks: the name on top, each
// other column a line under it after its word.
import type {
  SharedFolder,
  ZfsObject,
} from "@atrium-ui/react-api-omv/generated";
import {
  Button,
  buttonClass,
  Disclosure,
  DisclosurePanel,
  DisclosureTrigger,
  Icon,
  Identifier,
  PageSection,
  RowIcon,
  RowLink,
  Skeleton,
  StatusLabel,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@atrium-ui/react-ui-components";
import { Link } from "@tanstack/react-router";
import { useId, useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import { formatBytes } from "../../format/format.ts";
import { useZfsPageWords } from "../../hooks/useZfsPageWords.tsx";
import { useZfsSnapshots } from "../../hooks/useZfsReads.ts";
import { useZfsWords } from "../../hooks/useZfsWords.tsx";
import { useMemoryStore } from "../../shell/memoryStore.ts";
import {
  hasNoFolder,
  hasPage,
  isLocked,
  isVolumeRow,
  onPool,
  sharesOn,
  snapshotsOf,
  type PoolBlocker,
} from "../../zfs/zfsModel.ts";
import type { PoolSpace } from "../../zfs/zfsPages.ts";
import { zfsSession } from "../../zfs/zfsSession.ts";
import { isVolumeAddress, thinOf } from "../../zfs/zfsVolumes.ts";
import { IdentifierText } from "../atoms/IdentifierText.tsx";
import { PoolSpaceBar } from "../molecules/PoolSpaceBar.tsx";

/** A file system's name in the list: its full name, or the pool's own folder said as such. */
export function FsName({ row }: { row: ZfsObject }) {
  const { t } = useTranslation();
  const name =
    row.poolroot === true ? (
      <Trans
        i18nKey="zfsPool.fs.poolFolder"
        components={{ pool: <IdentifierText value={row.path} /> }}
      />
    ) : (
      <Identifier dir="auto">{row.path}</Identifier>
    );
  if (isVolumeRow(row)) {
    return isVolumeAddress(row.path) ? (
      <RowLink
        render={
          <Link to="/storage/zfs/volumes/$" params={{ _splat: row.path }} />
        }
        aria-label={t("zfs.volumes.list.open", { volume: row.path })}
      >
        {name}
      </RowLink>
    ) : (
      <span>{name}</span>
    );
  }
  if (!hasPage(row)) {
    return <span>{name}</span>;
  }
  return (
    <RowLink
      render={<Link to="/storage/zfs/fs/$" params={{ _splat: row.path }} />}
      aria-label={t("zfsPool.fs.open", { fs: row.path })}
    >
      {name}
    </RowLink>
  );
}

/**
 * A file system's state: its icon and word in its label ink, OK too (style guide 5.5); a problem with
 * why beside it.
 */
export function FsState({ row }: { row: ZfsObject }) {
  const { t } = useTranslation();
  if (isVolumeRow(row)) {
    // A volume is not mounted: how its space is held is what tells one from another.
    return <span>{t(`zfs.volumes.list.state.${thinOf(row)}`)}</span>;
  }
  if (hasNoFolder(row)) {
    return <span>{t("zfsPool.fs.noFolder")}</span>;
  }
  if (isLocked(row) || row.mounted !== true) {
    return (
      <span className="flex flex-col items-start gap-line">
        <StatusLabel status="critical" className="whitespace-nowrap">
          {t("health.critical")}
        </StatusLabel>
        <span className="text-sm">
          {isLocked(row) ? t("zfsPool.fs.locked") : t("zfsPool.fs.notMounted")}
        </span>
      </span>
    );
  }
  return (
    <StatusLabel status="ok" className="whitespace-nowrap">
      {t("health.ok")}
    </StatusLabel>
  );
}

export function ZfsPoolFileSystems({
  id,
  pool,
  rows,
  space,
  shares,
  addBlocker,
}: {
  id: string;
  pool: string;
  rows: readonly ZfsObject[];
  /** Null when the pool's own folder is not listed. */
  space: PoolSpace | null;
  shares: readonly SharedFolder[] | undefined;
  addBlocker: PoolBlocker | null;
}) {
  const { t } = useTranslation();
  const words = useZfsWords();
  const page = useZfsPageWords();
  const reasonId = useId();
  const memory = useMemoryStore(zfsSession);
  const snapshots = useZfsSnapshots();
  const [whatOpen, setWhatOpen] = useState(false);
  const snapshotCount = (row: ZfsObject) => {
    if (snapshots.data !== undefined) {
      return String(snapshotsOf(snapshots.data.data, row.path).length);
    }
    const seen = memory.snapshotCounts[row.path];
    if (seen !== undefined) {
      return String(seen);
    }
    return snapshots.isError ? (
      <span className="text-muted-foreground">{t("common.notAvailable")}</span>
    ) : (
      <Skeleton className="w-6" />
    );
  };
  const all = onPool(rows, pool);
  // The pool's own folder last (3.3): what is kept in file systems comes first.
  const list = [
    ...all.filter((r) => r.poolroot !== true),
    ...all.filter((r) => r.poolroot === true),
  ];
  // The pool's own folder counts only what it keeps outside its file systems, as the bar above does;
  // ZFS's own figure for it includes every file system on the pool.
  const usedText = (row: ZfsObject) =>
    row.poolroot === true && space !== null
      ? formatBytes(space.own)
      : row.size !== null
        ? t("zfsPool.fs.usedOf", {
            used: formatBytes(row.used),
            limit: formatBytes(row.size),
          })
        : formatBytes(row.used);
  const onlyRoot = all.every((r) => r.poolroot === true);
  return (
    <PageSection
      id={id}
      heading={t("zfs.pages.pool.holds.title")}
      icon={<Icon name="file-system" size={20} />}
    >
      {space === null ? null : (
        <PoolSpaceBar
          total={space.total}
          parts={space.parts}
          ownFolder={space.own}
          format={formatBytes}
          words={page.spaceWords()}
          className="max-w-full"
        />
      )}
      {onlyRoot ? (
        <p className="max-w-prose">{t("zfs.pages.pool.holds.none")}</p>
      ) : null}
      <Table
        aria-label={t("zfsPool.fs.tableLabel", { pool })}
        frameLabel={t("zfsPool.fs.tableLabel", { pool })}
      >
        <TableHeader>
          <TableRow>
            <TableHead>{t("zfsPool.fs.col.name")}</TableHead>
            <TableHead>{t("zfsPool.fs.col.state")}</TableHead>
            <TableHead className="text-end">
              {t("zfsPool.fs.col.used")}
            </TableHead>
            <TableHead>{t("zfsPool.fs.col.snapshots")}</TableHead>
            <TableHead>{t("zfsPool.fs.col.shared")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {list.map((row) => {
            const found = sharesOn(row, shares);
            return (
              <TableRow key={row.path}>
                <TableCell
                  narrow="title"
                  className="[overflow-wrap:anywhere] unstacked:min-w-40"
                >
                  <span className="flex items-start gap-2">
                    <RowIcon>
                      <Icon
                        name={isVolumeRow(row) ? "disk" : "file-system"}
                        size={24}
                        motion="none"
                      />
                    </RowIcon>
                    <span className="min-w-0">
                      <FsName row={row} />
                      {isVolumeRow(row) ? (
                        <span className="block text-sm text-muted-foreground">
                          {t("zfsPool.fs.volume")}
                        </span>
                      ) : null}
                    </span>
                  </span>
                </TableCell>
                {/* A line, not an aside: a locked or unmounted file system says why. */}
                <TableCell
                  label={t("zfsPool.fs.col.state")}
                  className="unstacked:min-w-40"
                >
                  <FsState row={row} />
                </TableCell>
                <TableCell
                  label={t("zfsPool.fs.col.used")}
                  className="text-end whitespace-nowrap tabular-nums"
                >
                  {usedText(row)}
                </TableCell>
                <TableCell
                  label={t("zfsPool.fs.col.snapshots")}
                  className="tabular-nums"
                >
                  {snapshotCount(row)}
                </TableCell>
                <TableCell label={t("zfsPool.fs.col.shared")}>
                  {isVolumeRow(row)
                    ? ""
                    : found === undefined
                      ? row.hasshares
                        ? t("zfsPool.fs.shared", { count: 1 })
                        : t("zfsPool.fs.sharedUnknown")
                      : found.length > 0
                        ? t("zfsPool.fs.shared", { count: found.length })
                        : row.hasshares
                          ? t("zfsPool.fs.shared", { count: 1 })
                          : t("zfsPool.fs.notShared")}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
      <div className="flex flex-wrap items-center gap-3">
        {addBlocker === null ? (
          <Link
            to="/storage/zfs/pools/$pool/add"
            params={{ pool }}
            className={buttonClass({
              variant: onlyRoot ? "primary" : "neutral",
            })}
          >
            <Icon name="file-system" mark="create" size={16} />
            {t("zfsPool.fs.add")}
          </Link>
        ) : null}
        {addBlocker === null ? (
          <Link
            to="/storage/zfs/pools/$pool/add-volume"
            params={{ pool }}
            className={buttonClass({ variant: "neutral" })}
          >
            <Icon name="disk" mark="create" size={16} />
            {t("zfs.volumes.list.add")}
          </Link>
        ) : (
          <>
            <Button
              variant="neutral"
              disabled
              focusableWhenDisabled
              aria-describedby={reasonId}
            >
              {t("zfsPool.fs.add")}
            </Button>
            <p id={reasonId} className="max-w-prose">
              {words.blockerText(addBlocker)}
            </p>
          </>
        )}
      </div>
      <Disclosure open={whatOpen} onOpenChange={setWhatOpen}>
        <DisclosureTrigger>{t("zfsPool.fs.what")}</DisclosureTrigger>
        <DisclosurePanel>
          <p className="max-w-prose">{t("zfs.term.poolFolder")}</p>
        </DisclosurePanel>
      </Disclosure>
    </PageSection>
  );
}
