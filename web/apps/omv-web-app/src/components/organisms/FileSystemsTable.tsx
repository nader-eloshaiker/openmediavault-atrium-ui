// SPDX-License-Identifier: GPL-3.0-or-later
// The File systems list's table (redesign-add-storage 2, rethink 4.9): how full each file system is and
// whether it is working. One table in two groups with the same columns: Mounted (the system drive and
// every file system OMV has set up), then Found on the disks, not mounted, each with "Mount…". Rows
// come sorted, status first and then the fullest (filesystems/fsList.ts). Not paged; it scrolls in its
// own named frame. Narrower than 40rem it stacks (style guide 5.2): the name as the title, the status
// word beside it, why on a line of its own, and each other column a labelled line.
import type {
  DetectedFilesystem,
  DiskDevice,
  SharedFolder,
} from "@atrium-ui/react-api-omv/generated";
import { isRpcError } from "@atrium-ui/react-api-omv/transport";
import {
  Button,
  EmptyState,
  Icon,
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
  RowControl,
  RowLink,
  StatusLabel,
  Table,
  TableBody,
  TableCell,
  TableGroupRow,
  TableHead,
  TableHeader,
  TableRow,
  TableSkeletonRows,
  TableStateRow,
  type DrivePictureKind,
} from "@atrium-ui/react-ui-components";
import { Link, useNavigate } from "@tanstack/react-router";
import { Ellipsis } from "lucide-react";
import type { ReactNode } from "react";
import { Trans, useTranslation } from "react-i18next";
import { belongsTo } from "../../disks/diskUse.ts";
import {
  flowStore,
  isActive,
  targetDevice,
} from "../../filesystems/flowRun.ts";
import type {
  FoundItem,
  ListReason,
  MountedItem,
  RowState,
} from "../../filesystems/fsList.ts";
import {
  fsAddress,
  fsName,
  isZfs,
  splitTags,
  usedBy,
  zfsPool,
  type UsedBy,
} from "../../filesystems/fsModel.ts";
import { useFormat } from "../../format/useFormat.ts";
import { useFsWords } from "../../hooks/useFsWords.ts";
import { useZfsPlugin } from "../../hooks/useZfsReads.ts";
import { routerLinkClass } from "../../shell/linkClass.ts";
import { useMemoryStore } from "../../shell/memoryStore.ts";
import { isFsAddress as isZfsFsAddress } from "../../zfs/zfsModel.ts";
import { FsNameView, FsTypeView } from "../atoms/FsNameView.tsx";
import { PoolLink } from "../atoms/PoolLink.tsx";
import { FsOnDisks } from "../molecules/FsOnDisks.tsx";
import { FsUsageView } from "../molecules/FsStatus.tsx";

/** File system, Status, Why (stacked only), Space, Shared folders, On, actions. */
const COLUMNS = 7;

/**
 * A name is one line, wide: past 12rem it is cut with an ellipsis and its whole text is the tooltip
 * (rethink 4.8), so one long label cannot squeeze every other row. Stacked, it is the item's title
 * and wraps.
 */
const NAME_LINE =
  "unstacked:shrink-0 unstacked:max-w-[12rem] unstacked:truncate stacked:min-w-0 stacked:[overflow-wrap:anywhere]";

/** Shown only when the table stacks: wide, the reason sits under the status word. */
const STACKED_ONLY = "unstacked:hidden";

export interface SharesRead {
  data?: readonly SharedFolder[];
  failed: boolean;
  error: unknown;
}

interface Props {
  /** The Mounted group, sorted; undefined until getList is read. */
  mounted: readonly MountedItem[] | undefined;
  /** getList failed and there is nothing to show. */
  failed: boolean;
  error: unknown;
  refreshing: boolean;
  onRetry: () => void;
  /** The Found group; undefined while it is read or when it could not be. */
  found: readonly FoundItem[] | undefined;
  foundFailed: boolean;
  foundError: unknown;
  foundRetrying: boolean;
  onFoundRetry: () => void;
  disks: readonly DiskDevice[] | undefined;
  /** Each disk's kind by its kernel name, for the On column's icons. */
  kinds: ReadonlyMap<string, DrivePictureKind | null>;
  shares: SharesRead;
  onMount: (fs: DetectedFilesystem) => void;
}

export function FileSystemsTable({
  mounted,
  failed,
  error,
  refreshing,
  onRetry,
  found,
  foundFailed,
  foundError,
  foundRetrying,
  onFoundRetry,
  disks,
  kinds,
  shares,
  onMount,
}: Props) {
  const { t } = useTranslation();
  const firstLoad = mounted === undefined && !failed;
  const showFound =
    !firstLoad && (found === undefined ? foundFailed : found.length > 0);

  // The count only when it was read: a failed read is said below the heading, not as "0".
  const groupHeading = (name: string, count: number | undefined) => (
    <span className="inline-flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
      {name}
      {count === undefined ? null : (
        <span className="text-sm font-normal text-muted-foreground">
          {t("filesystems.group.count", { count })}
        </span>
      )}
    </span>
  );

  let main: ReactNode;
  if (firstLoad) {
    main = (
      <TableBody>
        <TableSkeletonRows rows={3} columns={COLUMNS} />
      </TableBody>
    );
  } else if (mounted === undefined) {
    main = (
      <TableBody>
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
            {t("filesystems.loadFailed")}
          </EmptyState>
        </TableStateRow>
      </TableBody>
    );
  } else {
    const onlySystem = mounted.every((item) => item.kind === "system");
    main = (
      <>
        {mounted.length > 0 ? (
          <TableBody>
            <TableGroupRow
              colSpan={COLUMNS}
              heading={groupHeading(
                t("filesystems.group.mounted"),
                mounted.length,
              )}
            />
            {mounted.map((item) => (
              <FsRow
                key={item.key}
                item={item}
                disks={disks}
                kinds={kinds}
                shares={shares}
                onMount={onMount}
              />
            ))}
          </TableBody>
        ) : null}
        {onlySystem ? (
          <TableBody>
            <TableStateRow colSpan={COLUMNS}>
              <EmptyState
                title={t("filesystems.empty.title")}
                icon={<Icon name="file-system" size={24} />}
              >
                {t("filesystems.empty.body")}
              </EmptyState>
            </TableStateRow>
          </TableBody>
        ) : null}
      </>
    );
  }

  return (
    <Table
      aria-label={t("filesystems.tableLabel")}
      frameLabel={t("filesystems.tableLabel")}
      busy={firstLoad || (refreshing && mounted !== undefined)}
    >
      <TableHeader>
        <TableRow>
          <TableHead>{t("filesystems.col.name")}</TableHead>
          <TableHead>{t("filesystems.col.status")}</TableHead>
          <TableHead className={STACKED_ONLY}>
            {t("filesystems.col.why")}
          </TableHead>
          <TableHead>{t("filesystems.col.space")}</TableHead>
          <TableHead>{t("filesystems.col.folders")}</TableHead>
          <TableHead>{t("filesystems.col.on")}</TableHead>
          <TableHead>
            <span className="sr-only">{t("filesystems.col.actions")}</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      {main}
      {showFound ? (
        <TableBody>
          <TableGroupRow
            colSpan={COLUMNS}
            heading={groupHeading(t("filesystems.group.found"), found?.length)}
          />
          {found === undefined ? (
            <TableStateRow colSpan={COLUMNS}>
              <EmptyState
                variant="error"
                serverMessage={
                  isRpcError(foundError)
                    ? {
                        label: t("app.serverMessage"),
                        text: foundError.message,
                      }
                    : undefined
                }
                action={
                  <Button
                    variant="neutral"
                    loading={foundRetrying}
                    onClick={foundRetrying ? undefined : onFoundRetry}
                  >
                    {t("common.tryAgain")}
                  </Button>
                }
              >
                {t("filesystems.found.failed")}
              </EmptyState>
            </TableStateRow>
          ) : (
            found.map((item) => (
              <FsRow
                key={item.key}
                item={item}
                disks={disks}
                kinds={kinds}
                shares={shares}
                onMount={onMount}
              />
            ))
          )}
        </TableBody>
      ) : null}
    </Table>
  );
}

// ---- One row ------------------------------------------------------------------------------------

function FsRow({
  item,
  disks,
  kinds,
  shares,
  onMount,
}: {
  item: MountedItem | FoundItem;
  disks: readonly DiskDevice[] | undefined;
  kinds: ReadonlyMap<string, DrivePictureKind | null>;
  shares: SharesRead;
  onMount: (fs: DetectedFilesystem) => void;
}) {
  const { t } = useTranslation();
  const words = useFsWords();
  const { run } = useMemoryStore(flowStore);
  // A ZFS file system's page is under ZFS, once the plugin is known to be installed (ZFS design 10.3).
  const zfsPlugin = useZfsPlugin(true) === "installed";

  const fs = item.fs;
  const system = item.kind === "system";
  const zfs = !system && isZfs(fs);
  const name = system ? null : fsName(fs);
  const nameText =
    name === null ? t("filesystems.system.name") : words.nameOf(name);
  const address = item.kind === "configured" ? fsAddress(item.fs) : null;
  const zfsPage =
    item.kind === "configured" &&
    zfs &&
    zfsPlugin &&
    isZfsFsAddress(item.fs.devicefile)
      ? item.fs.devicefile
      : null;
  // Nothing set up can be on one found on a disk, and OMV keeps no shared folder on the system drive.
  const used: UsedBy =
    item.kind === "configured"
      ? usedBy(item.fs, undefined, shares)
      : { kind: "none" };

  // "Show progress": this session's running Flow A creates on this row's disk (1.3.1).
  const progress =
    item.kind === "configured" &&
    item.mount === "creating" &&
    run !== null &&
    isActive(run) &&
    run.choices.targets.some((target) =>
      belongsTo(item.fs.parentdevicefile, new Set([targetDevice(target)])),
    )
      ? run.choices.kind === "multi"
        ? "/storage/filesystems/add-multi"
        : "/storage/filesystems/add"
      : null;

  const reason = <Reason state={item.state} level={item.level} />;
  // An action, so a button: a row holds no link but its own (style guide 5.2).
  const progressLink =
    progress === null ? null : (
      <RowControl render={<span />} className="inline-flex">
        <Button variant="neutral" size="sm" render={<Link to={progress} />}>
          {t("filesystems.showProgress")}
        </Button>
      </RowControl>
    );

  // The second lines under the name: what it is, its tags, why it has no page.
  const lines: { key: string; line: ReactNode }[] = [];
  if (system) {
    lines.push({ key: "system", line: t("filesystems.system.line") });
  } else if (item.kind === "configured") {
    const tags = splitTags(item.fs.comment);
    if (tags.length > 0) {
      lines.push({
        key: "tags",
        line: (
          <span dir="auto" className="break-words">
            {tags.join(", ")}
          </span>
        ),
      });
    }
    if (zfs) {
      // Managed with its pool: no page, grow, unmount or remove here (ZFS design 10.3).
      lines.push({
        key: "zfs",
        line: zfsPlugin
          ? t("filesystems.zfsLine", { pool: zfsPool(item.fs) })
          : t("filesystems.zfsLineClassic", { pool: zfsPool(item.fs) }),
      });
    } else if (address === null && item.mount !== "creating") {
      lines.push({ key: "noId", line: t("filesystems.noId") });
    }
  }

  const nameView =
    name === null ? <span>{nameText}</span> : <FsNameView name={name} />;
  // A row that opens a page holds no other link: what it is on and its shared folders are text
  // here and links on that page (style guide 5.2, owner 2026-12-23).
  const opens = zfsPage !== null || address !== null;
  const nameEl =
    zfsPage !== null ? (
      <RowLink
        render={<Link to="/storage/zfs/fs/$" params={{ _splat: zfsPage }} />}
        aria-label={t("filesystems.openZfs", { name: zfsPage })}
        title={nameText}
        className={NAME_LINE}
      >
        {nameView}
      </RowLink>
    ) : address !== null ? (
      <RowLink
        render={<Link to="/storage/filesystems/$fs" params={{ fs: address }} />}
        aria-label={t("filesystems.open", { name: nameText })}
        title={nameText}
        className={NAME_LINE}
      >
        {nameView}
      </RowLink>
    ) : (
      <span title={nameText} className={`${NAME_LINE} font-medium`}>
        {nameView}
      </span>
    );

  return (
    <TableRow>
      <TableCell narrow="title" className="unstacked:min-w-40">
        <span className="flex items-start gap-2.5">
          <Icon
            name="file-system"
            size={20}
            className="mt-0.5 shrink-0 text-muted-foreground"
          />
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className="flex flex-wrap items-baseline gap-x-2 unstacked:flex-nowrap">
              {nameEl}
              <span className="text-xs font-medium whitespace-nowrap text-tertiary-foreground">
                <FsTypeView type={fs.type} />
              </span>
            </span>
            {lines.map(({ key, line }) => (
              <span key={key} className="text-sm text-muted-foreground">
                {line}
              </span>
            ))}
          </span>
        </span>
      </TableCell>
      <TableCell narrow="aside" className="unstacked:min-w-32">
        <span className="flex flex-col items-start gap-1">
          <StatusWord state={item.state} />
          {item.state.reason === null ? null : (
            <span className="max-w-[22rem] text-sm stacked:hidden">
              {reason}
            </span>
          )}
          <span className="stacked:hidden">{progressLink}</span>
        </span>
      </TableCell>
      <TableCell label={t("filesystems.col.why")} className={STACKED_ONLY}>
        {item.state.reason === null ? null : <span>{reason}</span>}
        {progressLink}
      </TableCell>
      <TableCell label={t("filesystems.col.space")}>
        <SpaceCell item={item} name={nameText} />
      </TableCell>
      <TableCell label={t("filesystems.col.folders")}>
        <FoldersCell used={used} name={nameText} linked={!opens} />
      </TableCell>
      <TableCell label={t("filesystems.col.on")}>
        {item.kind === "system" ? (
          <OnPlace linked={!opens} className="block w-fit max-w-full">
            <FsOnDisks
              fs={{
                parentdevicefile: item.fs.parentdevicefile ?? "",
                canonicaldevicefile: item.fs.canonicaldevicefile,
                devicefiles: item.fs.devicefiles ?? [],
                hasmultipledevices: item.fs.hasmultipledevices,
              }}
              disks={disks}
              kinds={kinds}
              linked={!opens}
            />
          </OnPlace>
        ) : zfs && zfsPlugin ? (
          <OnPlace
            linked={!opens}
            className="inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Icon
              name="zfs-pool"
              size={16}
              className="shrink-0 text-muted-foreground"
            />
            <Trans
              i18nKey="filesystems.zfsOn"
              components={{
                pool: <PoolLink pool={zfsPool(fs)} linked={!opens} />,
              }}
            />
          </OnPlace>
        ) : (
          <OnPlace linked={!opens} className="block w-fit max-w-full">
            <FsOnDisks
              fs={item.fs}
              disks={disks}
              kinds={kinds}
              linked={!opens}
            />
          </OnPlace>
        )}
      </TableCell>
      <TableCell className="text-end stacked:text-end">
        {item.kind === "found" ? (
          <RowControl render={<span />} className="inline-flex">
            <Button
              variant="neutral"
              size="sm"
              aria-label={t("filesystems.found.mountName", { name: nameText })}
              onClick={() => onMount(item.fs)}
            >
              {t("filesystems.found.mount")}
            </Button>
          </RowControl>
        ) : address !== null ? (
          // A ZFS file system's actions are with its pool, and one with no page has none here.
          <RowControl render={<span />} className="inline-flex">
            <RowMenu
              name={nameText}
              address={address}
              folders={used.kind === "shares"}
            />
          </RowControl>
        ) : null}
      </TableCell>
    </TableRow>
  );
}

// ---- Cells --------------------------------------------------------------------------------------

/**
 * Status first: its icon and word in its label ink, OK too, as every table and detail header shows a
 * status (style guide 5.5). Grey text alone read as Unknown.
 */
function StatusWord({ state }: { state: RowState }) {
  const { t } = useTranslation();
  const word = {
    ok: t("health.ok"),
    warning: t("health.warning"),
    critical: t("health.critical"),
    unknown: t("health.unknown"),
    missing: t("filesystems.status.missing"),
    notMounted: t("filesystems.status.notMounted"),
    pending: t("pending.itemMark"),
    running: t("tasks.running"),
  }[state.word];
  return (
    <StatusLabel status={state.status} className="whitespace-nowrap">
      {word}
    </StatusLabel>
  );
}

function Reason({ state, level }: { state: RowState; level: number }) {
  const { t } = useTranslation();
  const format = useFormat();
  const texts: Record<ListReason, string> = {
    missing: t("filesystems.reason.missing"),
    notMounted: t("filesystems.reason.notMounted"),
    setUpPending: t("filesystem.state.setUpPending"),
    creating: t("filesystem.state.creating"),
    full: t("filesystem.usage.full"),
    pastLevel: t("filesystems.reason.pastLevel", {
      level: format.percent(level),
    }),
    unread: t("filesystems.reason.unread"),
  };
  return <>{state.reason === null ? null : texts[state.reason]}</>;
}

/**
 * A cell with nothing to show says what is true in a short label in secondary text (rethink 4.8);
 * `more` is read after it by assistive technology only, where the label alone would leave out why.
 */
function Muted({ children, more }: { children: string; more?: string }) {
  return (
    <span className="whitespace-nowrap text-muted-foreground">
      {children}
      {more === undefined ? null : (
        <span className="sr-only">{`, ${more}`}</span>
      )}
    </span>
  );
}

/** The segment bar and "10%, 16.9 GiB free" (as before); a short label where there is no reading. */
function SpaceCell({
  item,
  name,
}: {
  item: MountedItem | FoundItem;
  name: string;
}) {
  const { t } = useTranslation();
  if (item.kind === "found") {
    return (
      <Muted more={t("filesystems.space.notReadMore")}>
        {t("filesystems.space.notRead")}
      </Muted>
    );
  }
  if (item.usage === "none") {
    return item.kind === "configured" && item.mount === "missing" ? (
      <Muted more={t("filesystems.space.missingMore")}>
        {t("health.unknown")}
      </Muted>
    ) : (
      <Muted more={t("filesystems.space.notReadMore")}>
        {t("filesystems.space.notRead")}
      </Muted>
    );
  }
  if (item.usage === "unknown") {
    return (
      <Muted more={t("filesystems.reason.unread")}>{t("health.unknown")}</Muted>
    );
  }
  return (
    <FsUsageView
      row={item.fs}
      usage={item.usage}
      label={name}
      withStatus={false}
    />
  );
}

/**
 * "3 folders", linked to the shared folders list; "None", since that is what "can I remove it?"
 * needs; "In use by other settings" when OMV says it is used and no folder accounts for it (2). A
 * failed read of the folders says so here and leaves the rest of the row alone.
 */
/**
 * The "On" cell's content: above the row's link when it holds links (a row that opens nothing), and
 * plain text under it otherwise, so a press anywhere on the row opens the row's page.
 */
function OnPlace({
  linked,
  className,
  children,
}: {
  linked: boolean;
  className: string;
  children: ReactNode;
}) {
  return linked ? (
    <RowControl render={<span />} className={className}>
      {children}
    </RowControl>
  ) : (
    <span className={className}>{children}</span>
  );
}

function FoldersCell({
  used,
  name,
  linked,
}: {
  used: UsedBy;
  name: string;
  /** False when the row opens the file system's page, which lists the folders. */
  linked: boolean;
}) {
  const { t } = useTranslation();
  switch (used.kind) {
    case "loading":
      return <Muted>{t("filesystems.folders.reading")}</Muted>;
    case "unchecked":
      return (
        <Muted more={t("filesystems.folders.failedMore")}>
          {t("filesystems.folders.failed")}
        </Muted>
      );
    case "other":
      return (
        <span className="text-muted-foreground">
          {t("filesystems.folders.other")}
        </span>
      );
    case "none":
      return (
        <Muted more={t("filesystems.folders.noneMore")}>
          {t("filesystems.folders.none")}
        </Muted>
      );
    case "shares":
      return !linked ? (
        <span className="whitespace-nowrap">
          {t("filesystems.folders.count", { count: used.folders.length })}
        </span>
      ) : (
        <RowControl
          render={<Link to="/storage/shared-folders" />}
          // The visible words first, then which file system (WCAG 2.5.3): every row has such a link.
          aria-label={t("filesystems.folders.label", {
            count: used.folders.length,
            name,
          })}
          className={`${routerLinkClass} whitespace-nowrap`}
        >
          {t("filesystems.folders.count", { count: used.folders.length })}
        </RowControl>
      );
  }
}

/**
 * The row's menu (rethink 4.7): an always-visible plain button named for the row. Unmounting and
 * removing stay on the file system's own page, where what uses it is read first.
 */
function RowMenu({
  name,
  address,
  folders,
}: {
  name: string;
  /** The file system's page address (fsAddress), never taken from the URL. */
  address: string;
  folders: boolean;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  return (
    <Menu>
      <MenuTrigger
        render={
          <Button
            variant="plain"
            size="icon-sm"
            aria-label={t("filesystems.menu.label", { name })}
          />
        }
      >
        <Ellipsis aria-hidden="true" />
      </MenuTrigger>
      <MenuContent align="end">
        <MenuItem
          onClick={() =>
            void navigate({
              to: "/storage/filesystems/$fs",
              params: { fs: address },
            })
          }
        >
          <Icon name="file-system" size={16} motion="none" />
          {t("filesystems.menu.open")}
        </MenuItem>
        {folders ? (
          <MenuItem
            onClick={() => void navigate({ to: "/storage/shared-folders" })}
          >
            <Icon name="shared-folder" size={16} motion="none" />
            {t("filesystems.menu.folders")}
          </MenuItem>
        ) : null}
      </MenuContent>
    </Menu>
  );
}
