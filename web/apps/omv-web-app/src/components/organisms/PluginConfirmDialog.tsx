// SPDX-License-Identifier: GPL-3.0-or-later
// The confirmation of a plugin's action (UI-8; plugin contracts, section 5). A call that removes
// settings or ends access asks plainly, naming the object and what is lost in the index's words; a
// call that may erase data asks the reader to type the object's name. The confirm button says the
// act in words, and the dialog's warning shape carries it too, never colour alone. A failure shows
// the backend's message only (UI-9).
import { isRpcError } from "@atrium-ui/react-api-omv/transport";
import {
  ConfirmDialog,
  ServerMessage,
  TypeToConfirmDialog,
} from "@atrium-ui/react-ui-components";
import { useTranslation } from "react-i18next";
import type { Confirmation } from "../../plugins/confirmModel.ts";

export interface PendingConfirm {
  confirmation: Exclude<Confirmation, { kind: "none" }>;
  /** The act's own words: "Delete", "Run". */
  action: string;
  /** Deleting a row: "Delete the Shares entry media?". */
  deleting: boolean;
  /** The action runs on a row; else on the plugin as a whole (a form's button). */
  onRow: boolean;
  /** The page's name in the menu: "Shares". */
  pageName: string;
  pluginName: string;
}

export function PluginConfirmDialog({
  pending,
  running,
  error,
  onClose,
  onConfirm,
}: {
  pending: PendingConfirm | null;
  running: boolean;
  error: unknown;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const { t } = useTranslation();
  const c = pending?.confirmation;
  const name = c?.object ?? "";
  // A plugin's own words can start in lower case (compose's "stop"); a title and a button do not.
  const action =
    pending === null
      ? ""
      : pending.action.charAt(0).toLocaleUpperCase() + pending.action.slice(1);
  const title =
    pending === null
      ? ""
      : !pending.onRow
        ? t("pluginPages.confirm.pluginTitle", {
            action,
            plugin: pending.pluginName,
          })
        : pending.deleting
          ? t("pluginPages.confirm.deleteTitle", {
              page: pending.pageName,
              name,
            })
          : t("pluginPages.confirm.actionTitle", {
              action,
              page: pending.pageName,
              name,
            });
  // The plugin's own question when it asks one; else what is lost, in the index's words.
  const sentence =
    pending === null || pending.deleting || c?.lost
      ? ""
      : t("pluginPages.confirm.actionBody", { action: pending.action });
  const first = c?.message || sentence;
  const description = (
    <span className="flex flex-col gap-2">
      {first === "" ? null : <span>{first}</span>}
      {c?.lost ? (
        <span className="font-medium text-foreground">{c.lost}</span>
      ) : null}
    </span>
  );
  const failure =
    error === null || error === undefined ? undefined : (
      <span className="flex flex-col gap-1">
        <span>{t("pluginPages.confirm.failed")}</span>
        {isRpcError(error) ? (
          <ServerMessage label={t("app.serverMessage")}>
            {error.message}
          </ServerMessage>
        ) : null}
      </span>
    );
  const common = {
    open: pending !== null,
    onOpenChange: (open: boolean) => {
      if (!open && !running) {
        onClose();
      }
    },
    title,
    description,
    confirmLabel:
      pending?.deleting === true
        ? t("pluginPages.confirm.confirmDelete")
        : action,
    cancelLabel: t("pluginPages.confirm.cancel"),
    pending: running,
    error: failure,
    onConfirm,
  };
  if (c?.kind === "typed") {
    return (
      <TypeToConfirmDialog
        {...common}
        confirmText={c.typeName}
        prompt={t("pluginPages.confirm.type", { name: c.typeName })}
      />
    );
  }
  return (
    <ConfirmDialog
      {...common}
      variant={c?.kind === "plain" && !c.danger ? "default" : "destructive"}
    />
  );
}
