// SPDX-License-Identifier: GPL-3.0-or-later
// A plugin's table page as rows (plugin contracts, section 3; the app's list pattern): each row
// leads with the page's icon and the row's title (read from its data, section 3.6), the other
// columns as facts under it, its state in words, its levels as gauges in a place of their own so
// they line up down the list, and the row's own actions as buttons that name the row, each with a
// mark that says its action (actionIcons.ts). The whole row opens the
// row's edit page, or its edit dialog; an Add button opens the add page. An action that needs a row
// stands on each row, so a row is its selection; one that needs none stands above the rows, beside
// Add (dialogModel.ts). A plugin's form dialog opens with its row (PluginFormDialog). A delete or a
// run asks first (UI-8). The rows are read once on opening and again after a change; only the
// plugin's own polling reads in the background (UI-14). A list the plugin reads as a background
// task is followed to its end. Another page may show some of the rows in a section of its own
// (`embedded`, `rowFilter`: a pool's scrub jobs on the pool's page, slice 31): the same read, so both
// show a change, the same rows and actions, without the table's Add and count.
import type {
  PluginIndexAction,
  PluginIndexColumn,
  PluginIndexTableConfig,
} from "@atrium-ui/react-api-omv/generated";
import { usePluginRead } from "@atrium-ui/react-api-omv/plugins";
import { isRpcError } from "@atrium-ui/react-api-omv/transport";
import {
  Button,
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
import { Ellipsis, Plus } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { usePluginActions } from "../../hooks/usePluginActions.ts";
import { ACTION_GLYPHS } from "../../plugins/actionGlyphs.tsx";
import type { ActionMark } from "../../plugins/actionIcons.ts";
import { tableMarks } from "../../plugins/actionMarks.ts";
import { confirmationOf } from "../../plugins/confirmModel.ts";
import { holds, isOn } from "../../plugins/constraint.ts";
import {
  dialogScope,
  isDialog,
  placeActions,
} from "../../plugins/dialogModel.ts";
import { htmlLines } from "../../plugins/htmlText.ts";
import { keyed } from "../../plugins/keyed.ts";
import { PluginIcon } from "../../plugins/pluginIcons.tsx";
import type { PluginPlace } from "../../plugins/pluginIndex.ts";
import {
  cellItems,
  cellValue,
  emptyNounOf,
  firstSort,
  gaugeOf,
  inRunningText,
  isGaugeColumn,
  isStateColumn,
  rowIdOf,
  rowNounOf,
  rowTitleOf,
  shapeOf,
  shownColumns,
  sortRows,
  stateColumnOf,
  storeParams,
  type Row,
} from "../../plugins/tableModel.ts";
import { textOf, textOfValue, valueOf } from "../../plugins/template.ts";
import { rowsOf } from "../../plugins/values.ts";
import { PluginCell } from "../molecules/PluginCell.tsx";
import { PluginGauge } from "../molecules/PluginGauge.tsx";
import { ReadFailed } from "../molecules/ReadFailed.tsx";
import {
  PluginConfirmDialog,
  type PendingConfirm,
} from "./PluginConfirmDialog.tsx";
import { PluginFormDialog, type OpenDialog } from "./PluginFormDialog.tsx";

const autoReloadMs = (value: PluginIndexTableConfig["autoReload"]) =>
  typeof value === "number" && value >= 1000 ? value : undefined;

/** The table inside another page's section, which gives the heading and the Add link. */
export interface EmbeddedTable {
  /** The list's accessible name. */
  label: string;
  /** The words when no row is listed. */
  empty: ReactNode;
  /** The words when the rows cannot be read. */
  failed: string;
}

export function PluginTable({
  place,
  config,
  rowFilter,
  embedded,
}: {
  place: PluginPlace;
  config: PluginIndexTableConfig;
  /** Only the rows this keeps are listed. */
  rowFilter?: (row: Row) => boolean;
  /** Shown in another page's section: no Add, no count, that section's words. */
  embedded?: EmbeddedTable;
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
    {
      refetchInterval: autoReloadMs(config.autoReload),
      task: config.store.task === true,
    },
  );
  const actions = usePluginActions(place);
  const [confirm, setConfirm] = useState<{
    pending: PendingConfirm;
    action: PluginIndexAction;
    row: Row | null;
  } | null>(null);
  const [failure, setFailure] = useState<unknown>(null);
  const [running, setRunning] = useState(false);
  const [dialog, setDialog] = useState<OpenDialog | null>(null);

  // An action that links to one of the interface's own pages stands only when the route tree knows
  // that page (UI-3); otherwise it is dropped, never followed.
  const standing = config.actions.filter(
    (a) => a.execute?.type !== "link" || actions.stands(a.execute.to),
  );
  const create = standing.find((a) => a.kind === "create");
  const edit = standing.find((a) => a.kind === "edit");
  const placed = placeActions(standing);
  const rowActions = placed.row.filter((a) => a.kind !== "edit");
  const pageActions = placed.page;
  // One mark per verb over the whole table: Locate and Stop locate never look the same.
  const marks = tableMarks(standing);
  const markOf = (action: PluginIndexAction): ActionMark =>
    marks.get(action) ?? "play";
  const createTarget =
    create?.execute?.type === "link"
      ? actions.target(create.execute.to, {})
      : null;
  const createLink =
    create?.execute?.type === "link" ? create.execute.to : undefined;
  const addControl =
    createTarget?.kind === "page" ? (
      <AddLink place={place} page={createTarget.page} />
    ) : createTarget?.kind === "core" ? (
      <AddButton onPress={() => actions.follow(createLink, {})} />
    ) : null;

  const staticRows =
    call === undefined
      ? (config.store.data ?? []).map((v) => valueOf(v, place.scope))
      : undefined;
  const loaded = staticRows ?? read.data;
  const rows =
    loaded === undefined
      ? undefined
      : sortRows(
          (rowsOf(loaded) ?? []).filter((row) => rowFilter?.(row) ?? true),
          firstSort(config),
        );

  const scopeOf = (row: Row | null) => dialogScope(place.scope, row);

  // A row's title from its data; a row that names nothing is numbered, with the plugin's own word
  // for its rows when the page's title gives one ("Disk 3"), else "Entry 3".
  const noun = rowNounOf(place.pageName);
  // The empty state's words from the page's title: "No snapshot jobs yet.", "the first snapshot job".
  const emptyThings = emptyNounOf(place.pageName);
  const emptyThing = noun === null ? null : inRunningText(noun);
  const nameOf = (row: Row): string => {
    const own = rowTitleOf(config, row);
    if (own !== "") {
      return own;
    }
    const number = (rows?.indexOf(row) ?? -1) + 1;
    return noun === null
      ? t("pluginPages.table.unnamed", { number })
      : t("pluginPages.table.numbered", { noun, number });
  };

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
        (action.execute?.type === "task" || action.execute?.type === "dialog"
          ? textOf(action.execute.title, scopeOf(row))
          : "");

  const execute = async (action: PluginIndexAction, row: Row | null) => {
    if (action.execute === undefined || isDialog(action.execute)) {
      return;
    }
    const name = row === null ? place.pluginName : nameOf(row);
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
    if (isDialog(execute_)) {
      setFailure(null);
      setDialog({
        action,
        dialog: execute_,
        row,
        rowName: row === null ? "" : nameOf(row),
      });
      return;
    }
    if (execute_.type === "link") {
      actions.follow(execute_.to, scopeOf(row));
      return;
    }
    const callKey = execute_.request.call;
    const name = row === null ? "" : nameOf(row);
    const confirmation = confirmationOf(
      plugin.calls[callKey],
      action.confirm,
      row === null ? null : scopeOf(row),
      name,
      place.pluginName,
      execute_.request,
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
        {embedded?.failed ?? t("pluginPages.loadFailed")}
      </ReadFailed>
    );
  } else if (rows === undefined) {
    body = (
      <div aria-busy="true" className="flex max-w-4xl flex-col gap-5">
        <p role="status" className="sr-only">
          {t("pluginPages.loading")}
        </p>
        {(embedded === undefined ? [0, 1, 2] : [0]).map((i) => (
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
  } else if (rows.length === 0 && embedded !== undefined) {
    body = <p className="max-w-prose">{embedded.empty}</p>;
  } else if (rows.length === 0) {
    body = (
      <EmptyState
        className="max-w-4xl"
        icon={<TableIcon place={place} />}
        title={
          textOf(config.emptyText, place.scope) ||
          (emptyThings === null
            ? t("pluginPages.table.empty")
            : t("pluginPages.table.emptyNamed", { things: emptyThings }))
        }
        action={
          addControl !== null || pageActions.length > 0 ? (
            <span className="flex flex-wrap items-center justify-center gap-2">
              {addControl}
              {keyed(
                pageActions,
                (action) => `${action.kind}:${actionWords(action, null)}`,
              ).map(({ item: action, key }) => (
                <PageAction
                  key={key}
                  action={action}
                  mark={markOf(action)}
                  words={actionWords(action, null)}
                  enabled={enabledFor(action, null)}
                  onPress={(chosen) => press(chosen, null)}
                  wordsOf={(a) => actionWords(a, null)}
                />
              ))}
            </span>
          ) : undefined
        }
      >
        {addControl === null
          ? t("pluginPages.table.emptyNothing", { plugin: place.pluginName })
          : emptyThing === null
            ? t("pluginPages.table.emptyAddOne")
            : t("pluginPages.table.emptyFirst", { thing: emptyThing })}
      </EmptyState>
    );
  } else {
    const columns = shownColumns(config);
    const gauges = columns.filter(isGaugeColumn);
    const shownAdd = embedded === undefined ? addControl : null;
    body = (
      <div className="flex max-w-4xl flex-col gap-group">
        {embedded !== undefined && pageActions.length === 0 ? null : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            {shownAdd !== null || pageActions.length > 0 ? (
              <span className="flex flex-wrap items-center gap-2">
                {shownAdd}
                {keyed(
                  pageActions,
                  (action) => `${action.kind}:${actionWords(action, null)}`,
                ).map(({ item: action, key }) => (
                  <PageAction
                    key={key}
                    action={action}
                    mark={markOf(action)}
                    words={actionWords(action, null)}
                    enabled={enabledFor(action, null)}
                    onPress={(chosen) => press(chosen, null)}
                    wordsOf={(a) => actionWords(a, null)}
                  />
                ))}
              </span>
            ) : (
              <span />
            )}
            {embedded === undefined ? (
              <span className="text-sm text-muted-foreground tabular-nums">
                {t("pluginPages.table.rows", { count: rows.length })}
              </span>
            ) : null}
          </div>
        )}
        <List aria-label={embedded?.label ?? place.pageName}>
          {rows.map((row, index) => {
            const id = rowIdOf(config, row, index);
            const name = nameOf(row);
            const editLink =
              edit?.execute?.type === "link" ? edit.execute.to : undefined;
            const target =
              editLink === undefined
                ? null
                : actions.target(editLink, scopeOf(row));
            // The other columns as facts, leaving out what the name already says and what is empty.
            const state = stateColumnOf(columns);
            const facts = columns.filter((c) => {
              if (c === state || isGaugeColumn(c)) {
                return false;
              }
              if (isStateColumn(c)) {
                return true;
              }
              const shown = cellText(c, row);
              return shown !== "" && shown !== name;
            });
            const states = state === undefined ? [] : [state];
            return (
              <ListRow key={id} className="flex-wrap gap-y-2">
                <RowIcon>
                  <TableIcon place={place} />
                </RowIcon>
                <span className="flex min-w-0 flex-[1_1_16rem] flex-col gap-1">
                  {edit !== undefined &&
                  isDialog(edit.execute) &&
                  enabledFor(edit, row) ? (
                    <RowLink
                      render={
                        <button
                          type="button"
                          onClick={() => press(edit, row)}
                        />
                      }
                      className="text-start"
                    >
                      <bdi dir="auto">{name}</bdi>
                    </RowLink>
                  ) : target?.kind === "page" && target.item !== undefined ? (
                    <RowLink
                      render={
                        <Link
                          to="/add-ons/$plugin/$page/$item"
                          params={{
                            plugin: plugin.id,
                            page: target.page,
                            item: target.item,
                          }}
                          search={target.query}
                        />
                      }
                    >
                      <bdi dir="auto">{name}</bdi>
                    </RowLink>
                  ) : target?.kind === "core" ? (
                    <RowLink
                      render={
                        <button
                          type="button"
                          onClick={() => actions.follow(editLink, scopeOf(row))}
                        />
                      }
                      className="text-start"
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
                            {isStateColumn(column) ? (
                              isOn(cellValue(column, row)) ? (
                                t("pluginPages.table.yes")
                              ) : (
                                t("pluginPages.table.no")
                              )
                            ) : (
                              <PluginCell column={column} row={row} />
                            )}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  )}
                </span>
                {states.length === 0 ? null : (
                  <span className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1">
                    {states.map((column) => (
                      <span key={column.prop} className="text-sm">
                        <PluginCell column={column} row={row} />
                      </span>
                    ))}
                  </span>
                )}
                {gauges.length === 0 ? null : (
                  // The levels in a place of their own, one size in every row, so they line up down
                  // the list; on a phone a line of their own under the title, from its edge.
                  <span
                    data-slot="plugin-gauges"
                    className="flex min-w-0 basis-full flex-col gap-3 ps-11 sm:w-80 sm:shrink-0 sm:basis-auto sm:ps-0"
                  >
                    {gauges.map((column) => (
                      <PluginGauge
                        key={column.prop}
                        gauge={gaugeOf(column, cellValue(column, row), row)}
                        name={textOf(column.name, row)}
                      />
                    ))}
                  </span>
                )}
                {rowActions.length === 0 ? null : (
                  <RowControl className="flex shrink-0 items-center gap-1">
                    {keyed(
                      rowActions,
                      (action) => `${action.kind}:${actionWords(action, row)}`,
                    ).map(({ item: action, key }) => (
                      <RowAction
                        key={key}
                        action={action}
                        mark={markOf(action)}
                        name={name}
                        words={actionWords(action, row)}
                        enabled={enabledFor(action, row)}
                        onPress={(chosen) => press(chosen, row)}
                        wordsOf={(a) => actionWords(a, row)}
                      />
                    ))}
                  </RowControl>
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
      <PluginFormDialog
        place={place}
        open={dialog}
        onClose={() => setDialog(null)}
      />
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
  if (column.cell === "html") {
    return htmlLines(cellValue(column, row)).join(" ");
  }
  if (column.cell === "shapeShifter") {
    const shape = shapeOf(cellValue(column, row));
    return (shape.text || textOfValue(shape.value)).trim();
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

/** Add, when it opens one of the interface's own pages: a button, as its address is checked first. */
function AddButton({ onPress }: { onPress: () => void }) {
  const { t } = useTranslation();
  return (
    <Button variant="primary" onClick={onPress}>
      <Plus aria-hidden="true" className="size-4" />
      {t("pluginPages.table.add")}
    </Button>
  );
}

/** One of a row's own actions: an icon button that names the row, or a menu of them. */
function RowAction({
  action,
  mark,
  name,
  words,
  enabled,
  onPress,
  wordsOf,
}: {
  action: PluginIndexAction;
  mark: ActionMark;
  name: string;
  words: string;
  enabled: boolean;
  onPress: (action: PluginIndexAction) => void;
  wordsOf: (action: PluginIndexAction) => string;
}) {
  const { t } = useTranslation();
  const Drawn = ACTION_GLYPHS[mark];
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
          {keyed(items, wordsOf).map(({ item, key }) => (
            <MenuItem key={key} onClick={() => onPress(item)}>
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
        icon={<Drawn />}
        onClick={() => onPress(action)}
        disabled={!enabled}
      />
    );
  }
  return (
    <IconButton
      label={t("pluginPages.table.action", { action: words, name })}
      icon={<Drawn />}
      onClick={() => onPress(action)}
      disabled={!enabled}
    />
  );
}

/** An action that needs no row, above the rows: a button with its words, or a menu of them. */
function PageAction({
  action,
  mark,
  words,
  enabled,
  onPress,
  wordsOf,
}: {
  action: PluginIndexAction;
  mark: ActionMark;
  words: string;
  enabled: boolean;
  onPress: (action: PluginIndexAction) => void;
  wordsOf: (action: PluginIndexAction) => string;
}) {
  const { t } = useTranslation();
  if (action.kind === "menu") {
    const items = action.actions ?? [];
    return (
      <Menu>
        <MenuTrigger
          render={
            <Button variant="neutral" disabled={!enabled}>
              <Ellipsis aria-hidden="true" className="size-4" />
              {words || t("pluginPages.table.moreActions")}
            </Button>
          }
        />
        <MenuContent align="start">
          {keyed(items, wordsOf).map(({ item, key }) => (
            <MenuItem key={key} onClick={() => onPress(item)}>
              {wordsOf(item)}
            </MenuItem>
          ))}
        </MenuContent>
      </Menu>
    );
  }
  const Drawn = ACTION_GLYPHS[mark];
  return (
    <Button
      variant="neutral"
      disabled={!enabled}
      onClick={() => onPress(action)}
    >
      <Drawn aria-hidden="true" className="size-4" />
      {words}
    </Button>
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
