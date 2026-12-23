// SPDX-License-Identifier: GPL-3.0-or-later
// The choices of a plugin's select (plugin contracts, section 3): a list the plugin's page writes
// out, the rows of one of its own calls, or one of the interface's own lists (a picker: the shared
// folders, certificates, SSH keys, accounts, groups or network interfaces), each read through the
// contract's own call. Every value and text is shown as text. Pure.
import type { PluginIndexPicker } from "@atrium-ui/react-api-omv/generated";
import { readPath, textOfValue } from "./template.ts";
import { isObject, rowsOf } from "./values.ts";

export interface Choice {
  value: string;
  label: string;
}

/**
 * Choices from data: each item a value ("push"), a pair ([value, text]), or an object read by its
 * value and text fields (OMV's default `value` and `text`). Items without a value are dropped.
 */
export function choicesOf(
  items: readonly unknown[] | undefined,
  valueField = "value",
  textField = "text",
): Choice[] {
  const out: Choice[] = [];
  for (const item of items ?? []) {
    let value: unknown;
    let label: unknown;
    if (Array.isArray(item)) {
      [value, label] = item as unknown[];
    } else if (isObject(item)) {
      value = readPath(item, valueField);
      label = readPath(item, textField);
    } else {
      value = item;
    }
    const v = textOfValue(value);
    if (v === "" && value !== "") {
      continue;
    }
    const text = textOfValue(label);
    out.push({ value: v, label: text === "" ? v : text });
  }
  return out;
}

/** The pickers that are a list to choose from; `folder` is the folder chooser of a folderBrowser field. */
export type ListPicker = Exclude<PluginIndexPicker, "folder">;

/** How each picker reads its list's reply: the value field and the words the reader sees. */
const PICKERS: Readonly<
  Record<ListPicker, { value: string; label: readonly string[] }>
> = {
  sharedFolder: { value: "uuid", label: ["name"] },
  sslCertificate: { value: "uuid", label: ["comment", "name"] },
  sshCertificate: { value: "uuid", label: ["comment"] },
  user: { value: "name", label: ["name"] },
  networkInterface: { value: "devicename", label: ["devicename"] },
  group: { value: "name", label: ["name"] },
};

/** The choices of a picker from its contract read's reply (a list, or `{ total, data }`). */
export function pickerChoices(picker: ListPicker, reply: unknown): Choice[] {
  const how = PICKERS[picker];
  return (rowsOf(reply) ?? [])
    .map((row): Choice => {
      const value = textOfValue(readPath(row, how.value));
      const label =
        how.label
          .map((field) => textOfValue(readPath(row, field)).trim())
          .find((text) => text !== "") ?? value;
      return { value, label };
    })
    .filter((c) => c.value !== "")
    .sort((a, b) =>
      a.label.localeCompare(b.label, undefined, { numeric: true }),
    );
}
