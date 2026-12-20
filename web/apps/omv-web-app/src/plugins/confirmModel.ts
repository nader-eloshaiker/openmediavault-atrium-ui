// SPDX-License-Identifier: GPL-3.0-or-later
// The confirmation a plugin's action asks for (UI-8; plugin contracts, section 5). The index marks
// each call that removes or ends something: `access` and `service` take a plain confirmation that
// names the object and what is lost; `data` takes a typed confirmation, the reader typing the row's
// name, or the plugin's own name when the action runs on no row. A call the index does not mark, but
// whose action the plugin itself asks to confirm, takes the plain one. Pure.
import type {
  PluginIndexCall,
  PluginIndexConfirm,
} from "@atrium-ui/react-api-omv/generated";
import {
  readPath,
  textOf,
  textOfValue,
  type TemplateScope,
} from "./template.ts";

export type Confirmation =
  | { kind: "none" }
  | {
      kind: "plain";
      /** What the action works on: the row's name, or the plugin's. */
      object: string;
      /** The index's words for what is lost, as the plugin's own reading wrote them. */
      lost: string;
      /** The plugin's own question, when its page asks one. */
      message: string;
      /** The action ends or removes something: the confirm button takes the critical look. */
      danger: boolean;
    }
  | {
      kind: "typed";
      object: string;
      lost: string;
      message: string;
      /** The exact words the reader types. */
      typeName: string;
    };

/**
 * The confirmation for `call` on `row` (null when it runs on no row). `pluginName` stands in for the
 * object when there is no row, or when the row has no name.
 */
export function confirmationOf(
  call: PluginIndexCall | undefined,
  confirm: PluginIndexConfirm | undefined,
  row: TemplateScope | null,
  rowName: string,
  pluginName: string,
): Confirmation {
  const destructive = call?.destructive ?? null;
  const scope = row ?? {};
  const message =
    confirm?.message === undefined ? "" : textOf(confirm.message, scope).trim();
  const object = rowName.trim() === "" ? pluginName : rowName.trim();
  if (destructive === null) {
    return confirm === undefined
      ? { kind: "none" }
      : { kind: "plain", object, lost: "", message, danger: confirm.danger };
  }
  const lost = textOf(destructive.lost, scope).trim();
  if (destructive.kind !== "data") {
    return { kind: "plain", object, lost, message, danger: true };
  }
  let typeName = "";
  if (row !== null) {
    typeName =
      destructive.typeName === null
        ? ""
        : textOf(destructive.typeName, row).trim();
    if (typeName === "" && destructive.typeField !== null) {
      typeName = textOfValue(readPath(row, destructive.typeField)).trim();
    }
    if (typeName === "") {
      typeName = rowName.trim();
    }
  }
  return {
    kind: "typed",
    object,
    lost,
    message,
    typeName: typeName === "" ? pluginName : typeName,
  };
}
