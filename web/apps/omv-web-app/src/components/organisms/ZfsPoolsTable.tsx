// SPDX-License-Identifier: GPL-3.0-or-later
// The ZFS list's table (redesign-zfs 2; phase 5 ZFS design 1.3, 1.7): is every pool safe, which needs
// me, and is any nearly full. One row per pool, problems first and then by name; not paged, in its own
// named frame. Each row: the layout's glyph and the pool's name with its layout, the status word with
// why, any work's progress and ZFS's own note in short (zfsNote.ts), its disks drawn small under the
// pool's bar with their counts in words, its space split by file system (from its own folder, D6) with how
// full it is (D7), what it holds, and its last scrub, marked when it is overdue (zfsScrubAge.ts). A
// pool whose report could not be read is Unknown; the other rows stay. No row selection and no row
// action: a pool's actions are on its page. Narrower than 40rem it stacks (style guide 5.2): the name
// as the title, the status word beside it, why on a line of its own, each other column a labelled
// line.
import type { ZfsObject } from "@atrium-ui/react-api-omv/generated";
import { isRpcError } from "@atrium-ui/react-api-omv/transport";
import {
  Button,
  EmptyState,
  Identifier,
  ProgressBar,
  RowControl,
  RowLink,
  Skeleton,
  StatusLabel,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableSkeletonRows,
  TableStateRow,
} from "@atrium-ui/react-ui-components";
import { Link } from "@tanstack/react-router";
import { Info } from "lucide-react";
import { Fragment, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { formatBytes } from "../../format/format.ts";
import { useNow } from "../../hooks/useNow.ts";
import { useZfsPageWords } from "../../hooks/useZfsPageWords.tsx";
import type { PoolView } from "../../hooks/useZfsView.ts";
import { useZfsWords } from "../../hooks/useZfsWords.tsx";
import { routerLinkClass } from "../../shell/linkClass.ts";
import {
  addFsBlocker,
  dataGroups,
  fullLevel,
  hasPage,
  isBusy,
  isPoolAddress,
  isVolumeRow,
  onPool,
  type LayoutKey,
  type PoolState,
} from "../../zfs/zfsModel.ts";
import { noteTone, noteToShow, type ShownNote } from "../../zfs/zfsNote.ts";
import type { PoolPictureData } from "../../zfs/zfsPages.ts";
import {
  diskCounts,
  holdsOf,
  nameOnPool,
  poolSpace,
  problemsFirst,
} from "../../zfs/zfsPages.ts";
import { LayoutGlyph } from "../atoms/LayoutGlyph.tsx";
import { PoolPicture } from "../molecules/PoolPicture.tsx";
import { PoolSpaceBar } from "../molecules/PoolSpaceBar.tsx";

/** Pool, Status, Why (stacked only), Disks, Space, Holds, Last check. */
const COLUMNS = 7;

/** Shown only when the table stacks: wide, the reason sits under the status word. */
const STACKED_ONLY = "unstacked:hidden";

export function ZfsPoolsTable({
  views,
  rows,
  pictureOf,
  error,
  failed,
  refreshing,
  onRetry,
}: {
  /** Undefined until the pools are read. Never empty: the page draws "no pool yet" itself. */
  views: readonly PoolView[] | undefined;
  rows: readonly ZfsObject[] | undefined;
  pictureOf: (view: PoolView) => PoolPictureData | null;
  error: unknown;
  failed: boolean;
  refreshing: boolean;
  onRetry: () => void;
}) {
  const { t } = useTranslation();
  const firstLoad = views === undefined && !failed;
  let body: ReactNode;
  if (firstLoad) {
    body = <TableSkeletonRows rows={2} columns={COLUMNS} />;
  } else if (views === undefined || rows === undefined) {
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
          {t("zfs.loadFailed")}
        </EmptyState>
      </TableStateRow>
    );
  } else {
    body = problemsFirst(views).map((view) => (
      <PoolRow
        key={view.row.path}
        view={view}
        rows={rows}
        picture={pictureOf(view)}
      />
    ));
  }

  return (
    <Table
      aria-label={t("zfs.tableLabel")}
      frameLabel={t("zfs.tableLabel")}
      busy={firstLoad || (refreshing && views !== undefined)}
      busyLabel={firstLoad ? t("zfs.loading") : undefined}
    >
      <TableHeader>
        <TableRow>
          <TableHead>{t("zfs.pages.col.pool")}</TableHead>
          <TableHead>{t("zfs.pages.col.status")}</TableHead>
          <TableHead className={STACKED_ONLY}>
            {t("zfs.pages.col.why")}
          </TableHead>
          <TableHead>{t("zfs.pages.col.disks")}</TableHead>
          <TableHead>{t("zfs.pages.col.space")}</TableHead>
          <TableHead>{t("zfs.pages.col.holds")}</TableHead>
          <TableHead>{t("zfs.pages.col.lastCheck")}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>{body}</TableBody>
    </Table>
  );
}

/** The layout a pool's glyph draws: its one layout, or the layout every group shares. */
function glyphOf(view: PoolView): { layout: LayoutKey; disks: number } | null {
  const groups = dataGroups(view.report);
  const first = groups[0];
  if (
    first === undefined ||
    first.layout === "draid" ||
    first.layout === "other" ||
    groups.some((g) => g.layout !== first.layout)
  ) {
    return null;
  }
  return { layout: first.layout, disks: first.entries.length };
}

// ---- One row ------------------------------------------------------------------------------------

function PoolRow({
  view,
  rows,
  picture,
}: {
  view: PoolView;
  rows: readonly ZfsObject[];
  picture: PoolPictureData | null;
}) {
  const { t } = useTranslation();
  const words = useZfsWords();
  const page = useZfsPageWords();
  const now = useNow(60_000);
  const { row, state, report } = view;
  const pool = row.path;
  const loading = view.reportRead === "loading";
  const glyph = loading ? null : glyphOf(view);
  const space = poolSpace(rows, row);
  const full = fullLevel(row.capacity);
  const linked = isPoolAddress(pool);
  const why = loading ? <Skeleton className="h-3 w-32" /> : <Why view={view} />;
  const last = words.lastCheck(
    row,
    view.reportRead === "read" ? report : null,
    now,
  );

  return (
    <TableRow>
      <TableCell narrow="title" className="unstacked:min-w-40">
        <span className="flex items-center gap-3">
          {glyph === null ? null : (
            <span
              aria-hidden="true"
              data-slot="row-icon"
              className="flex flex-none items-center"
            >
              <LayoutGlyph
                layout={glyph.layout}
                disks={glyph.disks}
                size="row"
              />
            </span>
          )}
          <span className="flex min-w-0 flex-col gap-line">
            {linked ? (
              <RowLink
                render={
                  <Link to="/storage/zfs/pools/$pool" params={{ pool }} />
                }
                aria-label={t("zfs.open", { pool })}
                className="self-start"
              >
                <span dir="auto">{pool}</span>
              </RowLink>
            ) : (
              <span dir="auto" className="font-medium [overflow-wrap:anywhere]">
                {pool}
              </span>
            )}
            <span className="max-w-40 text-sm text-muted-foreground">
              {loading ? (
                <Skeleton className="h-3 w-24" />
              ) : (
                words.poolLayout(view.reportRead === "read" ? report : null)
              )}
            </span>
            {hasPage(row) ? null : (
              <span className="text-sm text-muted-foreground">
                {t("zfs.noPage")}
              </span>
            )}
          </span>
        </span>
      </TableCell>
      <TableCell
        narrow="aside"
        className="unstacked:min-w-44 unstacked:align-top"
      >
        <span className="flex flex-col items-start gap-line">
          {loading ? (
            <Skeleton className="h-5 w-16" />
          ) : (
            <StatusWord state={state} label={words.statusWord(state.status)} />
          )}
          <span className="stacked:hidden">{why}</span>
        </span>
      </TableCell>
      <TableCell label={t("zfs.pages.col.why")} className={STACKED_ONLY}>
        {why}
      </TableCell>
      <TableCell
        label={t("zfs.pages.col.disks")}
        className="unstacked:align-top"
      >
        {loading ? (
          <Skeleton className="h-5 w-20" />
        ) : (
          <span className="flex flex-col items-start gap-x-3 gap-y-1.5 stacked:flex-row stacked:flex-wrap stacked:items-center">
            {picture === null ? null : (
              <PoolPicture
                groups={picture.groups}
                spares={picture.spares}
                size="small"
              />
            )}
            <span className="text-sm whitespace-nowrap">
              {page.disksText(diskCounts(report))}
            </span>
          </span>
        )}
      </TableCell>
      <TableCell
        label={t("zfs.pages.col.space")}
        className="unstacked:align-top"
      >
        {space === null ? (
          <span className="text-sm text-muted-foreground">
            {t("zfs.pages.space.unknown")}
          </span>
        ) : (
          <span className="flex flex-col items-start gap-1.5">
            <PoolSpaceBar
              total={space.total}
              parts={space.parts}
              ownFolder={space.own}
              size="cell"
              format={formatBytes}
              words={page.spaceWords()}
            />
            <span className="flex flex-col items-start gap-line text-sm whitespace-nowrap tabular-nums stacked:flex-row stacked:flex-wrap stacked:items-baseline stacked:gap-x-3">
              <span>{page.spaceLine(space)}</span>
              {full === "ok" ? null : (
                <StatusLabel status={full} className="whitespace-nowrap">
                  {t(`health.${full}`)}
                </StatusLabel>
              )}
            </span>
          </span>
        )}
      </TableCell>
      <TableCell
        label={t("zfs.pages.col.holds")}
        className="unstacked:align-top"
      >
        <Holds view={view} rows={rows} />
      </TableCell>
      <TableCell
        label={t("zfs.pages.col.lastCheck")}
        className="unstacked:align-top"
      >
        {loading ? (
          <Skeleton className="h-3 w-24" />
        ) : (
          <span className="flex flex-col gap-line text-sm">
            <span className="max-w-44 stacked:max-w-none">{last.main}</span>
            {last.date === null ? null : (
              <span className="whitespace-nowrap text-muted-foreground">
                {last.date}
              </span>
            )}
            {last.age.kind === "overdue" ? (
              <StatusLabel status="warning" className="self-start">
                {t("zfsCheck.overdue")}
              </StatusLabel>
            ) : null}
            {last.age.kind === "never" ? (
              <span className="max-w-40 text-muted-foreground stacked:max-w-none">
                {t("zfs.pages.checkAdvice")}
              </span>
            ) : null}
          </span>
        )}
      </TableCell>
    </TableRow>
  );
}

/**
 * Status first: its icon and word in its label ink, OK too, as every table and detail header shows a
 * status (style guide 5.5). Grey text alone read as Unknown.
 */
function StatusWord({ state, label }: { state: PoolState; label: string }) {
  return (
    <StatusLabel status={state.status} className="whitespace-nowrap">
      {label}
    </StatusLabel>
  );
}

/**
 * Why a pool is not fine, and while a check or a rebuild runs, its bar; then ZFS's note, marked in
 * short. Nothing for a fine pool without a note.
 */
function Why({ view }: { view: PoolView }) {
  const { t } = useTranslation();
  const words = useZfsWords();
  const page = useZfsPageWords();
  const { state, report } = view;
  const note = noteToShow(report, state);
  if (state.kind === "ok" && note === null) {
    return null;
  }
  const rebuild = state.scan?.kind === "rebuild";
  return (
    <span className="flex max-w-56 flex-col gap-pair text-sm stacked:max-w-none">
      {state.kind === "ok" ? null : (
        <span className="[overflow-wrap:anywhere]">
          {page.poolAnswer(state, report, undefined)}
        </span>
      )}
      {isBusy(state) ? (
        <ProgressBar
          size="compact"
          value={state.scan?.percent ?? null}
          valueText={words.progressText(state.scan)}
          aria-label={t(
            rebuild
              ? "zfs.pages.pool.progress.rebuild"
              : "zfs.pages.pool.progress.check",
            { pool: view.row.path },
          )}
          className="w-full max-w-48"
        />
      ) : null}
      {note === null ? null : <NoteMark note={note} />}
    </span>
  );
}

/** ZFS's note in short: a warning where something can be at risk, else calm in the muted ink. */
function NoteMark({ note }: { note: ShownNote }) {
  const { t } = useTranslation();
  const label = t(`zfs.pages.pool.note.${note.kind}.mark`);
  return noteTone(note.kind) === "warning" ? (
    <StatusLabel status="warning" className="self-start">
      {label}
    </StatusLabel>
  ) : (
    <span className="inline-flex items-center gap-1 self-start font-medium text-muted-foreground">
      <Info aria-hidden="true" className="size-3.5 shrink-0" />
      {label}
    </span>
  );
}

/**
 * What it holds: its file systems by name, linked, up to three, then "and 2 more"; with none,
 * "Nothing yet" and "Add a file system" while one may be added (phase 5 ZFS design 4.2). Its volumes
 * are counted under them.
 */
function Holds({ view, rows }: { view: PoolView; rows: readonly ZfsObject[] }) {
  const { t } = useTranslation();
  const pool = view.row.path;
  const { shown, more } = holdsOf(rows, pool);
  const volumes = onPool(rows, pool).filter(isVolumeRow).length;
  const volumeLine =
    volumes > 0 ? (
      <span className="text-sm text-muted-foreground">
        {t("zfs.volCount", { count: volumes })}
      </span>
    ) : null;
  if (shown.length === 0) {
    const allowed =
      isPoolAddress(pool) &&
      addFsBlocker(view.state, view.row.capacity, false) === null;
    return (
      <span className="flex flex-col items-start gap-line stacked:flex-row stacked:flex-wrap stacked:gap-x-3">
        <span className="whitespace-nowrap text-muted-foreground">
          {t("zfs.pages.holds.none")}
        </span>
        {allowed ? (
          // An action, so a button: the row holds no link but its own (style guide 5.2).
          <RowControl render={<span />} className="inline-flex">
            <Button
              variant="neutral"
              size="sm"
              render={
                <Link to="/storage/zfs/pools/$pool/add" params={{ pool }} />
              }
              // The visible words first, then which pool (WCAG 2.5.3).
              aria-label={t("zfs.pages.holds.addLabel", { pool })}
            >
              {t("zfs.pages.holds.add")}
            </Button>
          </RowControl>
        ) : null}
        {volumeLine}
      </span>
    );
  }
  return (
    <span className="flex flex-col items-start gap-line">
      {/* Inline, so the commas and "and" keep their spaces and wrap as a sentence. */}
      <span className="block max-w-52 leading-relaxed stacked:max-w-none">
        {shown.map((fs, i) => {
          const name = nameOnPool(fs.path, pool);
          const sep =
            i === shown.length - 1
              ? null
              : i === shown.length - 2 && more === 0
                ? ` ${t("zfs.pages.holds.and")} `
                : ", ";
          return (
            <Fragment key={fs.path}>
              {/* A name, not a link, in a row that opens the pool: the pool's page lists its
                  file systems, each one a link (style guide 5.2). */}
              {hasPage(fs) && !isPoolAddress(pool) ? (
                <RowControl
                  render={
                    <Link to="/storage/zfs/fs/$" params={{ _splat: fs.path }} />
                  }
                  aria-label={t("zfsPool.fs.open", { fs: fs.path })}
                  // Unbroken in the table's columns; stacked on a phone, a long name wraps, or the
                  // row would scroll sideways.
                  className={`${routerLinkClass} unstacked:whitespace-nowrap`}
                >
                  <Identifier dir="auto">{name}</Identifier>
                </RowControl>
              ) : (
                <Identifier dir="auto">{name}</Identifier>
              )}
              {sep}
            </Fragment>
          );
        })}
        {more > 0 ? (
          <>
            {" "}
            <span className="whitespace-nowrap">
              {t("zfs.pages.holds.more", { count: more })}
            </span>
          </>
        ) : null}
      </span>
      {volumeLine}
    </span>
  );
}
