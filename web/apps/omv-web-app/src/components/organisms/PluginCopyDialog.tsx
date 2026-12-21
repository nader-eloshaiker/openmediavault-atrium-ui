// SPDX-License-Identifier: GPL-3.0-or-later
// The text a plugin's action gives to copy (OMV's successCopyToClipboard; plugin contracts, section
// 3). OMV copies it at once; here it opens in a dialog first, drawn as text (UI-2), so the user sees
// what they copy, and the Copy button copies it with their press. The dialog is never the whole
// screen: a long text scrolls inside it.
import {
  Button,
  CopyButton,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@atrium-ui/react-ui-components";
import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import {
  ShowCopyTextContext,
  type CopyText,
} from "../../hooks/pluginCopyText.ts";

export function PluginCopyTextProvider({ children }: { children: ReactNode }) {
  const [shown, setShown] = useState<CopyText | null>(null);
  return (
    <ShowCopyTextContext value={setShown}>
      {children}
      <PluginCopyDialog shown={shown} onClose={() => setShown(null)} />
    </ShowCopyTextContext>
  );
}

export function PluginCopyDialog({
  shown,
  onClose,
}: {
  shown: CopyText | null;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Dialog
      open={shown !== null}
      onOpenChange={(next) => {
        if (!next) {
          onClose();
        }
      }}
    >
      {shown === null ? null : (
        <DialogContent className="w-[min(40rem,calc(100vw-2rem))]">
          <div className="flex min-h-0 flex-col gap-5">
            <DialogHeader>
              <DialogTitle>{t("pluginPages.copyText.title")}</DialogTitle>
              <DialogDescription>
                {t("pluginPages.copyText.text", { page: shown.page })}
              </DialogDescription>
            </DialogHeader>
            {shown.text.trim() === "" ? (
              <p className="text-foreground">
                {t("pluginPages.copyText.empty")}
              </p>
            ) : (
              <pre
                aria-label={t("pluginPages.copyText.output", {
                  page: shown.page,
                })}
                tabIndex={0}
                className="m-0 max-h-[50vh] overflow-auto rounded-card border border-border bg-surface p-4 font-mono text-sm leading-relaxed whitespace-pre-wrap text-foreground [overflow-wrap:anywhere]"
              >
                {shown.text}
              </pre>
            )}
            <DialogFooter>
              <DialogClose render={<Button variant="neutral" />}>
                {t("pluginPages.copyText.close")}
              </DialogClose>
              {shown.text.trim() === "" ? null : (
                <CopyButton
                  text={shown.text}
                  size="md"
                  variant="primary"
                  label={t("pluginPages.copyText.copy")}
                  copiedLabel={t("pluginPages.text.copied")}
                  selectedLabel={t("pluginPages.text.copySelected")}
                >
                  {t("pluginPages.copyText.copy")}
                </CopyButton>
              )}
            </DialogFooter>
          </div>
        </DialogContent>
      )}
    </Dialog>
  );
}
