// SPDX-License-Identifier: GPL-3.0-or-later
// A plugin's table page as rows (plugin contracts, section 3; the app's list pattern): each row
// leads with the page's icon and the row's name, the other columns as facts under it, its state in
// words at the end, and the row's own actions as buttons that name the row. The whole row opens the
// row's edit page; an Add button opens the add page. A delete or a run asks first (UI-8). The rows
// are read once on opening and again after a change; only the plugin's own polling reads in the
// background (UI-14).
import type {
  PluginIndexAction,
  PluginIndexColumn,
  PluginIndexTableConfig,
} from "@atrium-ui/react-api-omv/generated";
import { usePluginRead } from "@atrium-ui/react-api-omv/plugins";
import { isRpcError } from "@atrium-ui/react-api-omv/transport";
import {
  buttonClass,
  EmptyState,
  IconButton,
  InlineAlert,
  List,
  ListRow,
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
  RowControl,
  RowIcon,
  RowLink,
  ServerMessage,
  Skeleton,
  useToast,
} from "@atrium-ui/react-ui-components";
import { Link } from "@tanstack/react-router";
import {
  Ellipsis,
  Pencil,
  Play,
  Plus,
  Square,
  Trash2,
  type LucideIcon,
} from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { usePluginActions } from "../../hooks/usePluginActions.ts";
import { confirmationOf } from "../../plugins/confirmModel.ts";
import { holds } from "../../plugins/constraint.ts";
import { PluginIcon } from "../../plugins/pluginIcons.tsx";
import { linkTarget, type PluginPlace } from "../../plugins/pluginIndex.ts";
import {
  cellItems,
  cellValue,
  firstSort,
  isStateColumn,
  rowIdOf,
  rowNameOf,
  shownColumns,
  sortRows,
  storeParams,
  type Row,
} from "../../plugins/tableModel.ts";
import { textOf, textOfValue, valueOf } from "../../plugins/template.ts";
import { rowsOf } from "../../plugins/values.ts";
import { PluginCell } from "../molecules/PluginCell.tsx";
import { ReadFailed } from "../molecules/ReadFailed.tsx";
import {
  PluginConfirmDialog,
  type PendingConfirm,
} from "./PluginConfirmDialog.tsx";

/** A few plugin icon names for a row's buttons; any other takes a plain mark. */
const ACTION_ICONS: Readonly<Record<string, LucideIcon>> = {
  start: Play,
  play: Play,
  run: Play,
  stop: Square,
  edit: Pencil,
  delete: Trash2,
};

const autoReloadMs = (value: PluginIndexTableConfig["autoReload"]) =>
  typeof value === "number" && value >= 1000 ? value : undefined;

export function PluginTable({
  place,
  config,
}: {
  place: PluginPlace;
  config: PluginIndexTableConfig;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const { plugin } = place;
  const call = config.store.call;
  const read = usePluginRead(
    plugin.id,
    call,
    storeParams(
      config.store,
      call === undefined ? undefined : plugin.calls[call],
      config.sorters,
      place.scope,
    ),
    { refetchInterval: autoReloadMs(config.autoReload) },
  );
  const actions = usePluginActions(place);
  const [confirm, setConfirm] = useState<{
    pending: PendingConfirm;
    action: PluginIndexAction;
    row: Row | null;
  } | null>(null);
  const [failure, setFailure] = useState<unknown>(null);
  const [running, setRunning] = useState(false);

  const create = config.actions.find((a) => a.kind === "create");
  const edit = config.actions.find((a) => a.kind === "edit");
  const rowActions = config.actions.filter(
    (a) => a.kind === "delete" || a.kind === "button" || a.kind === "menu",
  );
  const createTarget =
    create?.execute?.type === "link"
      ? linkTarget(plugin, create.execute.to, place.scope)
      : null;

  const staticRows =
    call === undefined
      ? (config.store.data ?? []).map((v) => valueOf(v, place.scope))
      : undefined;
  const loaded = staticRows ?? read.data;
  const rows =
    loaded === undefined
      ? undefined
      : sortRows(rowsOf(loaded) ?? [], firstSort(config));

  const scopeOf = (row: Row | null) => ({
    ...place.scope,
    ...(row ?? {}),
    _selected: row === null ? [] : [row],
  });

  const enabledFor = (action: PluginIndexAction, row: Row | null) => {
    const rule = action.enabled;
    if (rule === undefined || rule === null) {
      return true;
    }
    const selected = row === null ? 0 : 1;
    if (rule.minSelected !== undefined && selected < rule.minSelected) {
      return false;
    }
    if (rule.maxSelected !== undefined && selected > rule.maxSelected) {
      return false;
    }
    return (rule.constraint ?? []).every((c) => holds(c, scopeOf(row)));
  };

  const actionWords = (action: PluginIndexAction, row: Row | null) =>
    action.kind === "delete"
      ? t("pluginPages.confirm.confirmDelete")
      : textOf(action.label ?? action.tooltip, scopeOf(row)) ||
        (action.execute?.type === "task"
          ? textOf(action.execute.title, scopeOf(row))
          : "");

  const execute = async (action: PluginIndexAction, row: Row | null) => {
    if (action.execute === undefined) {
      return;
    }
    const name = row === null ? place.pluginName : rowNameOf(config, row);
    await actions.run(action.execute, scopeOf(row));
    if (action.execute.type === "request") {
      toast.show({
        title:
          action.kind === "delete"
            ? t("pluginPages.deleted", { name })
            : textOf(
                action.execute.request.successNotification,
                scopeOf(row),
              ) || t("pluginPages.done"),
      });
    }
  };

  const press = (action: PluginIndexAction, row: Row | null) => {
    const execute_ = action.execute;
    if (execute_ === undefined) {
      return;
    }
    if (execute_.type === "link") {
      actions.follow(execute_.to, scopeOf(row));
      return;
    }
    const callKey = execute_.request.call;
    const name = row === null ? "" : rowNameOf(config, row);
    const confirmation = confirmationOf(
      plugin.calls[callKey],
      action.confirm,
      row === null ? null : scopeOf(row),
      name,
      place.pluginName,
    );
    if (confirmation.kind === "none") {
      void execute(action, row).catch((error: unknown) => {
        setFailure(error);
      });
      return;
    }
    setFailure(null);
    setConfirm({
      pending: {
        confirmation,
        action: actionWords(action, row),
        deleting: action.kind === "delete",
        onRow: row !== null,
        pageName: place.pageName,
        pluginName: place.pluginName,
      },
      action,
      row,
    });
  };

  let body;
  if (rows === undefined && read.isError) {
    body = (
      <ReadFailed
        error={read.error}
        onRetry={() => void read.refetch()}
        retrying={read.isFetching}
      >
        {t("pluginPages.loadFailed")}
      </ReadFailed>
    );
  } else if (rows === undefined) {
    body = (
      <div aria-busy="true" className="flex max-w-4xl flex-col gap-5">
        <p role="status" className="sr-only">
          {t("pluginPages.loading")}
        </p>
        {[0, 1, 2].map((i) => (
          <div key={i} aria-hidden="true" className="flex items-center gap-3">
            <Skeleton shape="block" className="size-9" />
            <span className="flex flex-col gap-1.5">
              <Skeleton className="w-48" />
              <Skeleton className="w-72 max-w-full" />
            </span>
          </div>
        ))}
      </div>
    );
  } else if (rows.length === 0) {
    body = (
      <EmptyState
        className="max-w-4xl"
        icon={<TableIcon place={place} />}
        title={
          textOf(config.emptyText, place.scope) || t("pluginPages.table.empty")
        }
        action={
          createTarget?.kind === "page" ? (
            <AddLink place={place} page={createTarget.page} />
          ) : undefined
        }
      >
        {place.pageName}
      </EmptyState>
    );
  } else {
    const columns = shownColumns(config);
    const nameColumn =
      config.rowName === undefined
        ? columns.find((c) => c.cell === "text")
        : undefined;
    body = (
      <div className="flex max-w-4xl flex-col gap-group">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {createTarget?.kind === "page" ? (
            <AddLink place={place} page={createTarget.page} />
          ) : (
            <span />
          )}
          <span className="text-sm text-muted-foreground tabular-nums">
            {t("pluginPages.table.rows", { count: rows.length })}
          </span>
        </div>
        <List aria-label={place.pageName}>
          {rows.map((row, index) => {
            const id = rowIdOf(config, row, index);
            const name =
              rowNameOf(config, row) ||
              t("pluginPages.table.unnamed", { number: index + 1 });
            const target =
              edit?.execute?.type === "link"
                ? linkTarget(plugin, edit.execute.to, scopeOf(row))
                : null;
            // The other columns as facts, leaving out what the name already says and what is empty.
            const facts = columns.filter((c) => {
              if (c === nameColumn || isStateColumn(c)) {
                return false;
              }
              const shown = cellText(c, row);
              return shown !== "" && shown !== name;
            });
            const states = columns.filter(isStateColumn);
            return (
              <ListRow key={id} className="flex-wrap gap-y-2">
                <RowIcon>
                  <TableIcon place={place} />
                </RowIcon>
                <span className="flex min-w-0 flex-[1_1_16rem] flex-col gap-1">
                  {target?.kind === "page" && target.item !== undefined ? (
                    <RowLink
                      render={
                        <Link
                          to="/add-ons/$plugin/$page/$item"
                          params={{
                            plugin: plugin.id,
                            page: target.page,
                            item: target.item,
                          }}
                        />
                      }
                    >
                      <bdi dir="auto">{name}</bdi>
                    </RowLink>
                  ) : (
                    <span className="font-medium text-foreground [overflow-wrap:anywhere]">
                      <bdi dir="auto">{name}</bdi>
                    </span>
                  )}
                  {facts.length === 0 ? null : (
                    <dl className="m-0 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted-foreground">
                      {facts.map((column) => (
                        <div
                          key={column.prop}
                          className="min-w-0 [overflow-wrap:anywhere]"
                        >
                          <dt className="inline">{textOf(column.name, row)}</dt>{" "}
                          <dd className="m-0 inline text-foreground">
                            <PluginCell column={column} row={row} />
                          </dd>
                        </div>
                      ))}
                    </dl>
                  )}
                </span>
                {states.length === 0 && rowActions.length === 0 ? null : (
                  <span className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1">
                    {states.map((column) => (
                      <span key={column.prop} className="text-sm">
                        <PluginCell column={column} row={row} />
                      </span>
                    ))}
                    {rowActions.length === 0 ? null : (
                      <RowControl className="flex items-center gap-1">
                        {rowActions.map((action, i) => (
                          <RowAction
                            key={`${action.kind}-${i}`}
                            action={action}
                            name={name}
                            words={actionWords(action, row)}
                            enabled={enabledFor(action, row)}
                            onPress={(chosen) => press(chosen, row)}
                            wordsOf={(a) => actionWords(a, row)}
                          />
                        ))}
                      </RowControl>
                    )}
                  </span>
                )}
              </ListRow>
            );
          })}
        </List>
        {failure !== null && confirm === null ? (
          <ReadFailedNote error={failure} onDismiss={() => setFailure(null)} />
        ) : null}
      </div>
    );
  }

  return (
    <>
      {body}
      <PluginConfirmDialog
        pending={confirm?.pending ?? null}
        running={running}
        error={confirm === null ? null : failure}
        onClose={() => {
          setConfirm(null);
          setFailure(null);
        }}
        onConfirm={() => {
          if (confirm === null) {
            return;
          }
          setRunning(true);
          setFailure(null);
          execute(confirm.action, confirm.row)
            .then(() => setConfirm(null))
            .catch((error: unknown) => setFailure(error))
            .finally(() => setRunning(false));
        }}
      />
    </>
  );
}

/** A cell's value as text, to tell an empty cell or one that repeats the row's name. */
function cellText(column: PluginIndexColumn, row: Row): string {
  if (column.cell === "chip" || column.cell === "unsortedList") {
    return cellItems(column, row).join(", ");
  }
  if (column.cell === "template") {
    return textOf(
      column.cellConfig?.template ?? column.cellConfig?.text,
      row,
    ).trim();
  }
  return textOfValue(cellValue(column, row)).trim();
}

function TableIcon({ place }: { place: PluginPlace }) {
  const entry = place.plugin.menu.find((m) => m.page === place.page.slug);
  return (
    <PluginIcon
      name={entry?.icon ?? place.home?.icon ?? null}
      group={place.home?.group ?? null}
    />
  );
}

function AddLink({ place, page }: { place: PluginPlace; page: string }) {
  const { t } = useTranslation();
  return (
    <Link
      to="/add-ons/$plugin/$page"
      params={{ plugin: place.plugin.id, page }}
      className={buttonClass({ variant: "primary" })}
    >
      <Plus aria-hidden="true" className="size-4" />
      {t("pluginPages.table.add")}
    </Link>
  );
}

/** One of a row's own actions: an icon button that names the row, or a menu of them. */
function RowAction({
  action,
  name,
  words,
  enabled,
  onPress,
  wordsOf,
}: {
  action: PluginIndexAction;
  name: string;
  words: string;
  enabled: boolean;
  onPress: (action: PluginIndexAction) => void;
  wordsOf: (action: PluginIndexAction) => string;
}) {
  const { t } = useTranslation();
  if (action.kind === "menu") {
    const items = (action.actions ?? []).filter((a) => a.kind !== "divider");
    if (items.length === 0) {
      return null;
    }
    return (
      <Menu>
        <MenuTrigger
          render={
            <IconButton
              label={t("pluginPages.table.more", { name })}
              icon={<Ellipsis />}
              disabled={!enabled}
            />
          }
        />
        <MenuContent align="end">
          {items.map((item, i) => (
            <MenuItem key={i} onClick={() => onPress(item)}>
              {wordsOf(item)}
            </MenuItem>
          ))}
        </MenuContent>
      </Menu>
    );
  }
  if (action.kind === "delete") {
    return (
      <IconButton
        label={t("pluginPages.table.delete", { name })}
        icon={<Trash2 />}
        onClick={() => onPress(action)}
        disabled={!enabled}
      />
    );
  }
  const Drawn = ACTION_ICONS[action.icon?.replace(/^mdi:/, "") ?? ""] ?? Play;
  return (
    <IconButton
      label={t("pluginPages.table.action", { action: words, name })}
      icon={<Drawn />}
      onClick={() => onPress(action)}
      disabled={!enabled}
    />
  );
}

/** A write that failed without a confirmation: the backend's words only (UI-9). */
function ReadFailedNote({
  error,
  onDismiss,
}: {
  error: unknown;
  onDismiss: () => void;
}) {
  const { t } = useTranslation();
  return (
    <InlineAlert tone="critical" title={t("pluginPages.confirm.failed")}>
      <span className="flex flex-col items-start gap-2">
        {isRpcError(error) ? (
          <ServerMessage label={t("app.serverMessage")}>
            {error.message}
          </ServerMessage>
        ) : null}
        <button
          type="button"
          className="text-link underline"
          onClick={onDismiss}
        >
          {t("toast.close")}
        </button>
      </span>
    </InlineAlert>
  );
}
