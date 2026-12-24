// SPDX-License-Identifier: GPL-3.0-or-later
// The Disks list's table (phase 5 disks design 1.3, 1.6): every disk, not paged, with its model and
// serial number, size, what it holds, its health from the session's check, and its power state as a
// word. Each row draws what it says (owner, 2026-12-24: "boring to look at"): the disk's kind as its
// glyph and a word, each use that is a thing as a chip with its icon, a moon beside a disk that is spun down,
// and a hot disk's temperature in the warning or critical ink with its icon and word, never colour
// alone; a temperature that is fine stays in the secondary ink. No row is selectable and there is no row action: each disk's actions are on its page. The rows
// keep the device order unless the reader sorts by Disk or Size. A narrow table stacks: the disk's name
// on top, each other column a line under it after its word.
import type { DiskDevice } from "@atrium-ui/react-api-omv/generated";
import { isRpcError } from "@atrium-ui/react-api-omv/transport";
import {
  Button,
  EmptyState,
  Icon,
  Identifier,
  RowIcon,
  StatusIcon,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableSkeletonRows,
  TableStateRow,
} from "@atrium-ui/react-ui-components";
import { Thermometer } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  diskRowKind,
  hotness,
  KIND_ICON,
  type DiskRowKind,
} from "../../disks/diskRowLook.ts";
import {
  DEVICE_ORDER,
  nextDiskSort,
  sortDisks,
  type DiskSort,
  type DiskSortField,
} from "../../disks/disksList.ts";
import type { DiskUseResult } from "../../disks/diskUse.ts";
import { degrees, powerWord } from "../../disks/diskWords.ts";
import { formatBytes, parseByteCount } from "../../format/format.ts";
import { useFormat } from "../../format/useFormat.ts";
import { useDiskCheck } from "../../hooks/useDiskCheck.ts";
import { useSmartSettings } from "../../hooks/useDiskReads.ts";
import { useDriveKinds } from "../../hooks/useDriveKinds.ts";
import { DiskLink } from "../atoms/DiskLink.tsx";
import { DiskHealthStatus } from "../molecules/DiskHealthStatus.tsx";
import { DisksUseLines } from "../molecules/DisksUseLines.tsx";

const COLUMNS = 6;

interface Props {
  disks: readonly DiskDevice[] | undefined;
  uses: ReadonlyMap<string, DiskUseResult>;
  /** The use inputs are still being read. */
  usesLoading: boolean;
  /** DiskMgmt.getList failed and there is nothing to show. */
  error: unknown;
  failed: boolean;
  refreshing: boolean;
  onRetry: () => void;
}

/** A disk's temperature: the secondary ink while fine; hot, the status's ink, icon and word. */
function Temperature({ celsius, limit }: { celsius: number; limit: number }) {
  const { t } = useTranslation();
  const format = useFormat();
  const hot = hotness(celsius, limit);
  if (hot === null) {
    return (
      <span className="inline-flex items-center gap-1 text-sm text-muted-foreground tabular-nums">
        <Thermometer aria-hidden="true" className="size-3.5 shrink-0" />
        {format.celsius(celsius)}
      </span>
    );
  }
  return (
    <span
      className={
        "inline-flex items-center gap-1 text-sm font-medium tabular-nums " +
        (hot === "critical" ? "text-critical-label" : "text-warning-label")
      }
    >
      <StatusIcon status={hot} />
      {t(`disks.temperature.${hot}`, { value: format.celsius(celsius) })}
    </span>
  );
}

function DiskRow({
  disk,
  kind,
  use,
  usesLoading,
  limit,
}: {
  disk: DiskDevice;
  kind: DiskRowKind;
  use: DiskUseResult | undefined;
  usesLoading: boolean;
  /** The NAS-wide temperature limit (Smart.getSettings `tempmax`), 0 for none. */
  limit: number;
}) {
  const { t } = useTranslation();
  const check = useDiskCheck();
  const reading = check.reading(disk.canonicaldevicefile);
  const size = parseByteCount(disk.size);
  const temperature =
    degrees(reading?.temperature) ?? degrees(disk.temperature);
  const power = powerWord(disk.powermode);
  const asleep = power === "standby" || power === "sleep";
  const model = disk.model.trim();
  return (
    <TableRow>
      <TableCell narrow="title" className="whitespace-nowrap">
        <span className="flex items-center gap-2.5">
          <RowIcon>
            <Icon name={KIND_ICON[kind]} size={24} motion="none" />
          </RowIcon>
          <span className="flex min-w-0 flex-col gap-0.5">
            <DiskLink
              devicename={disk.devicename}
              device={disk.canonicaldevicefile}
              row
            />
            {kind === "other" ? null : (
              <span className="text-sm text-muted-foreground">
                {t(`disks.kind.${kind}`)}
              </span>
            )}
          </span>
        </span>
      </TableCell>
      <TableCell label={t("disks.col.model")} className="unstacked:min-w-44">
        {model === "" ? (
          <span className="text-muted-foreground">{t("disks.noModel")}</span>
        ) : (
          <span
            dir="auto"
            title={model}
            className="line-clamp-2 break-words unstacked:max-w-64"
          >
            {model}
          </span>
        )}
        {disk.serialnumber.trim() === "" ? null : (
          <span className="block text-xs text-muted-foreground">
            <Identifier>{disk.serialnumber}</Identifier>
          </span>
        )}
      </TableCell>
      <TableCell
        label={t("disks.col.size")}
        numeric
        className="whitespace-nowrap"
      >
        {size === null ? "" : formatBytes(size)}
      </TableCell>
      <TableCell label={t("disks.col.use")} className="unstacked:min-w-56">
        {/* Text, not links: the row opens the disk, whose page links each use (style guide 5.2). The
            list's "Show 2 more" is its own row control. */}
        <DisksUseLines
          uses={use?.uses}
          loading={usesLoading}
          shown={2}
          linked={false}
          chips
        />
      </TableCell>
      <TableCell label={t("disks.col.health")} className="unstacked:min-w-36">
        <span className="flex flex-col items-start gap-1">
          <DiskHealthStatus
            checked={check.result !== undefined}
            reading={reading}
          />
          {temperature === null ? null : (
            <Temperature celsius={temperature} limit={limit} />
          )}
        </span>
      </TableCell>
      <TableCell label={t("disks.col.power")} className="whitespace-nowrap">
        {power === "unknown" ? (
          <span className="text-muted-foreground">
            {t("disks.power.unknown")}
          </span>
        ) : asleep ? (
          <span className="inline-flex items-center gap-1.5">
            <Icon
              name="sleep"
              size={16}
              motion="none"
              className="text-muted-foreground"
            />
            {t(`disks.power.${power}`)}
          </span>
        ) : (
          t(`disks.power.${power}`)
        )}
      </TableCell>
    </TableRow>
  );
}

export function DisksTable({
  disks,
  uses,
  usesLoading,
  error,
  failed,
  refreshing,
  onRetry,
}: Props) {
  const { t } = useTranslation();
  const [sort, setSort] = useState<DiskSort>(DEVICE_ORDER);
  const [announcement, setAnnouncement] = useState("");

  const sortBy = (field: DiskSortField, label: string) => {
    const next = nextDiskSort(sort, field);
    setSort(next);
    setAnnouncement(
      t("table.sorted", {
        column: label,
        direction: t(
          next.direction === "asc" ? "table.ascending" : "table.descending",
        ),
      }),
    );
  };
  const sortOf = (field: DiskSortField) =>
    sort.field === field
      ? sort.direction === "asc"
        ? "ascending"
        : "descending"
      : "none";

  // The kinds the page already reads for its temperatures (useDiskTemperatureGroups): no read here.
  const kinds = useDriveKinds(disks, true, { read: false });
  const limit = useSmartSettings().data?.tempmax ?? 0;
  const firstLoad = disks === undefined && !failed;
  let body;
  if (firstLoad) {
    body = <TableSkeletonRows rows={4} columns={COLUMNS} />;
  } else if (disks === undefined) {
    body = (
      <TableStateRow colSpan={COLUMNS}>
        <EmptyState
          variant="error"
          serverMessage={
            isRpcError(error)
              ? { label: t("app.serverMessage"), text: error.message }
              : undefined
          }
          action={
            <Button variant="neutral" loading={refreshing} onClick={onRetry}>
              {t("common.tryAgain")}
            </Button>
          }
        >
          {t("disks.loadFailed")}
        </EmptyState>
      </TableStateRow>
    );
  } else if (disks.length === 0) {
    body = (
      <TableStateRow colSpan={COLUMNS}>
        <EmptyState>{t("disks.empty")}</EmptyState>
      </TableStateRow>
    );
  } else {
    body = sortDisks(disks, sort).map((disk) => (
      <DiskRow
        key={disk.devicefile || disk.canonicaldevicefile}
        disk={disk}
        kind={diskRowKind(disk.devicename, kinds.get(disk.devicename))}
        use={uses.get(disk.devicename)}
        usesLoading={usesLoading}
        limit={limit}
      />
    ));
  }

  const showHeader = disks !== undefined && disks.length > 0;
  const diskLabel = t("disks.col.disk");
  const sizeLabel = t("disks.col.size");
  return (
    <div>
      <Table
        aria-label={t("disks.tableLabel")}
        frameLabel={t("disks.tableLabel")}
        busy={firstLoad || (refreshing && showHeader)}
        busyLabel={firstLoad ? t("disks.loading") : undefined}
      >
        {firstLoad || showHeader ? (
          <TableHeader>
            <TableRow>
              <TableHead
                sort={showHeader ? sortOf("disk") : undefined}
                onSort={() => sortBy("disk", diskLabel)}
              >
                {diskLabel}
              </TableHead>
              <TableHead>{t("disks.col.model")}</TableHead>
              <TableHead
                numeric
                sort={showHeader ? sortOf("size") : undefined}
                onSort={() => sortBy("size", sizeLabel)}
              >
                {sizeLabel}
              </TableHead>
              <TableHead>{t("disks.col.use")}</TableHead>
              <TableHead>{t("disks.col.health")}</TableHead>
              <TableHead>{t("disks.col.power")}</TableHead>
            </TableRow>
          </TableHeader>
        ) : null}
        <TableBody>{body}</TableBody>
      </Table>
      <p role="status" className="sr-only">
        {announcement}
      </p>
    </div>
  );
}
