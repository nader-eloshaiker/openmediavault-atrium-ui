// SPDX-License-Identifier: GPL-3.0-or-later
// The confirmation a plugin's action asks for (UI-8; plugin contracts, section 5). The index marks
// each call that removes or ends something: `access` and `service` take a plain confirmation that
// names the object and what is lost; `data` takes a typed confirmation, the reader typing the row's
// name, or the plugin's own name when the action runs on no row. A call the index does not mark, but
// whose action the plugin itself asks to confirm, takes the plain one. A request that passes a
// literal command to a general call carries that command's own reading (`effect`), which the
// confirmation follows: a read or a plain run asks nothing beyond the plugin's own question, a stop
// asks plainly with its own words, and anything that may erase asks for the typed name. Pure.
import type {
  PluginIndexCall,
  PluginIndexConfirm,
  PluginIndexRequest,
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

type Destructive = NonNullable<PluginIndexCall["destructive"]>;

/**
 * The reading a request runs under: its own command's (`effect`) when the call is destructive and
 * the request carries one, else the call's.
 */
export function destructiveOf(
  call: PluginIndexCall | undefined,
  request: PluginIndexRequest | undefined,
): Destructive | null {
  const own = call?.destructive ?? null;
  const effect = request?.effect;
  if (own === null || effect === undefined) {
    return own;
  }
  switch (effect.kind) {
    case "read":
    case "run":
      return null;
    case "service":
      return {
        ...own,
        kind: "service",
        lost: effect.lost ?? own.lost,
        typeField: null,
        typeName: null,
      };
    case "data":
      return { ...own, kind: "data", lost: effect.lost ?? own.lost };
  }
}

/**
 * The confirmation for `call` on `row` (null when it runs on no row), run by `request`. `pluginName`
 * stands in for the object when there is no row, or when the row has no name.
 */
export function confirmationOf(
  call: PluginIndexCall | undefined,
  confirm: PluginIndexConfirm | undefined,
  row: TemplateScope | null,
  rowName: string,
  pluginName: string,
  request?: PluginIndexRequest,
): Confirmation {
  const destructive = destructiveOf(call, request);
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
