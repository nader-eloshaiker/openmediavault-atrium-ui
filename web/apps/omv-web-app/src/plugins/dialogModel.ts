// SPDX-License-Identifier: GPL-3.0-or-later
// A table's form dialogs (OMV's formDialog actions; plugin contracts, section 3) and where a
// table's actions stand. An action that needs a row (an edit, a delete, a rule of at least one
// selected row, or one that reads the selection) stands on each row, and a row is its selection.
// An action that needs none stands
// once above the rows, beside Add. A menu with both kinds is split, each item where it belongs. A
// dialog opens with its row as `_selected`; its button sends what OMV's dialog sends. Pure.
import type {
  PluginIndexAction,
  PluginIndexDialog,
} from "@atrium-ui/react-api-omv/generated";
import { requestOf, valueFields, type FormValues } from "./formModel.ts";
import { paramsOf, type TemplateScope } from "./template.ts";

/** Whether a template anywhere in the value reads the selection (`_selected`). */
const readsSelection = (value: unknown): boolean =>
  Array.isArray(value)
    ? value[0] === "_selected" || value.some(readsSelection)
    : typeof value === "object" && value !== null
      ? Object.values(value).some(readsSelection)
      : false;

/**
 * Whether the action works on one row: it stands on each row, else above the rows. An edit, a
 * delete, a rule of at least one selected row, a rule on the row's values, or a call or dialog that
 * reads the selection all need one.
 */
export function needsRow(action: PluginIndexAction): boolean {
  if (action.kind === "edit" || action.kind === "delete") {
    return true;
  }
  if ((action.enabled?.minSelected ?? 0) >= 1) {
    return true;
  }
  return (
    action.enabled?.constraint !== undefined || readsSelection(action.execute)
  );
}

/**
 * A table's actions, split into those above the rows and those on each row. Add (`create`) is
 * neither: the page draws it. A divider only separates the items of a menu here and is dropped.
 */
export function placeActions(actions: readonly PluginIndexAction[]): {
  page: PluginIndexAction[];
  row: PluginIndexAction[];
} {
  const page: PluginIndexAction[] = [];
  const row: PluginIndexAction[] = [];
  for (const action of actions) {
    if (action.kind === "create" || action.kind === "divider") {
      continue;
    }
    if (action.kind !== "menu") {
      (needsRow(action) ? row : page).push(action);
      continue;
    }
    const items = (action.actions ?? []).filter((a) => a.kind !== "divider");
    const onRow = items.filter(needsRow);
    const above = items.filter((a) => !needsRow(a));
    if (onRow.length > 0) {
      row.push({ ...action, actions: onRow });
    }
    if (above.length > 0) {
      page.push({ ...action, actions: above });
    }
  }
  return { page, row };
}

export const isDialog = (
  execute: PluginIndexAction["execute"],
): execute is PluginIndexDialog => execute?.type === "dialog";

/** The scope a dialog opens with: the page's, the row's fields, and the row as `_selected`. */
export const dialogScope = (
  scope: TemplateScope,
  row: Readonly<Record<string, unknown>> | null,
): TemplateScope => ({
  ...scope,
  ...(row ?? {}),
  _selected: row === null ? [] : [row],
});

/**
 * What the dialog's button sends, as OMV's dialog sends it: a request sends the fields' values
 * (those that `submitValue` does not hold back) with its own parameters filled in from them, or,
 * with `intersect`, only the parameters it names that are also its fields; a task sends only its
 * own parameters. A link sends nothing.
 */
export function dialogParams(
  dialog: PluginIndexDialog,
  values: FormValues,
  scope: TemplateScope,
): Record<string, unknown> | undefined {
  const run = dialog.submit.execute;
  if (run.type === "link") {
    return undefined;
  }
  const full = { ...scope, ...values };
  const own = run.request.params;
  if (run.type === "task") {
    return paramsOf(own, full);
  }
  const merged = requestOf(dialog.fields, values, undefined, own, full);
  if (run.request.intersect !== true) {
    return merged;
  }
  const sent = new Set(
    valueFields(dialog.fields)
      .filter((f) => f.submitValue !== false)
      .map((f) => f.name),
  );
  return Object.fromEntries(
    Object.keys(own).flatMap((name) =>
      sent.has(name) ? [[name, merged[name]]] : [],
    ),
  );
}
