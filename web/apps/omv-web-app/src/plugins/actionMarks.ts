// SPDX-License-Identifier: GPL-3.0-or-later
// The marks of one plugin table's actions (actionIcons.ts), read from the index: each action's own
// icon name, its words and the method of the call it makes. Only the actions that show a glyph take
// part: a menu shows "…" and its items show words, Add shows its own plus, and an edit opens from the
// row. Pure.
import type {
  PluginIndexAction,
  PluginIndexExecute,
} from "@atrium-ui/react-api-omv/generated";
import { marksOf, type ActionMark } from "./actionIcons.ts";
import { isDialog } from "./dialogModel.ts";
import { textOf } from "./template.ts";

/** The method of the call an action makes (`locate` of `Qnap.locate`), or none. */
export function methodOf(
  execute: PluginIndexAction["execute"],
): string | undefined {
  if (execute === undefined) {
    return undefined;
  }
  const run: PluginIndexExecute = isDialog(execute)
    ? execute.submit.execute
    : execute;
  return run.type === "link" ? undefined : run.request.call.split(".").pop();
}

/** The words an action shows, without a row: its label or tooltip, else its task's or dialog's title. */
export function plainWordsOf(action: PluginIndexAction): string {
  const own = textOf(action.label ?? action.tooltip).trim();
  if (own !== "" || action.execute === undefined) {
    return own;
  }
  return action.execute.type === "task" || action.execute.type === "dialog"
    ? textOf(action.execute.title).trim()
    : "";
}

/** Whether the action is drawn with a glyph of its own. */
const showsGlyph = (action: PluginIndexAction) =>
  action.kind === "button" || action.kind === "delete";

/** Each action's mark, for the table's actions in their order. */
export function tableMarks(
  actions: readonly PluginIndexAction[],
): Map<PluginIndexAction, ActionMark> {
  const shown = actions.filter(showsGlyph);
  const marks = marksOf(
    shown.map((action) =>
      action.kind === "delete"
        ? { icon: "delete", words: "Delete", fallback: "delete" }
        : {
            icon: action.icon,
            words: plainWordsOf(action),
            method: methodOf(action.execute),
            fallback:
              action.execute === undefined
                ? "play"
                : isDialog(action.execute)
                  ? "form"
                  : action.execute.type === "link"
                    ? "show"
                    : "play",
          },
    ),
  );
  return new Map(shown.map((action, i) => [action, marks[i] ?? "play"]));
}
