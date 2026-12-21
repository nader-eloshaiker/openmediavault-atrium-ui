// SPDX-License-Identifier: GPL-3.0-or-later
// A plugin's text page (plugin contracts, section 3): what one of its calls answers, such as a
// service's status, shown as it is in code type, with a button to read it again and one to copy it.
// A code page (OMV's code editor page, such as a manifest in YAML) is drawn the same way, read-only,
// and says its language. The text is never markup, and code is never run (UI-2).
import type { PluginIndexTextConfig } from "@atrium-ui/react-api-omv/generated";
import { usePluginRead } from "@atrium-ui/react-api-omv/plugins";
import {
  Button,
  CopyButton,
  EmptyState,
  Skeleton,
} from "@atrium-ui/react-ui-components";
import { RefreshCw } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { PluginPlace } from "../../plugins/pluginIndex.ts";
import { paramsOf, textOf, textOfValue } from "../../plugins/template.ts";
import { isObject } from "../../plugins/values.ts";
import { ReadFailed } from "../molecules/ReadFailed.tsx";

export function PluginText({
  place,
  config,
}: {
  place: PluginPlace;
  config: PluginIndexTextConfig;
}) {
  const { t } = useTranslation();
  const read = usePluginRead(
    place.plugin.id,
    config.get.call,
    paramsOf(config.get.params, place.scope),
    {
      refetchInterval:
        typeof config.autoReload === "number" && config.autoReload >= 1000
          ? config.autoReload
          : undefined,
    },
  );
  if (read.data === undefined) {
    if (read.isError) {
      return (
        <ReadFailed
          error={read.error}
          onRetry={() => void read.refetch()}
          retrying={read.isFetching}
        >
          {t("pluginPages.loadFailed")}
        </ReadFailed>
      );
    }
    return (
      <div aria-busy="true" className="flex max-w-4xl flex-col gap-2">
        <p role="status" className="sr-only">
          {t("pluginPages.loading")}
        </p>
        <Skeleton shape="block" className="h-48 w-full" />
      </div>
    );
  }
  const reply = read.data;
  const text =
    config.get.format !== undefined
      ? textOf(config.get.format, isObject(reply) ? reply : { value: reply })
      : typeof reply === "string"
        ? reply
        : isObject(reply) || Array.isArray(reply)
          ? JSON.stringify(reply, null, 2)
          : textOfValue(reply);
  return (
    <div className="flex max-w-5xl flex-col gap-group">
      <div className="flex flex-wrap items-center gap-2">
        {config.reload === false ? null : (
          <Button
            variant="neutral"
            loading={read.isFetching}
            onClick={() => void read.refetch()}
          >
            <RefreshCw aria-hidden="true" className="size-4" />
            {t("pluginPages.text.reload")}
          </Button>
        )}
        {config.copy === false || text.trim() === "" ? null : (
          <CopyButton
            text={text}
            size="md"
            variant="neutral"
            label={t("pluginPages.text.copy")}
            copiedLabel={t("pluginPages.text.copied")}
            selectedLabel={t("pluginPages.text.copySelected")}
          >
            {t("pluginPages.text.copy")}
          </CopyButton>
        )}
      </div>
      {text.trim() === "" ? (
        <EmptyState className="max-w-4xl">
          {textOf(config.emptyText, place.scope) || t("pluginPages.text.empty")}
        </EmptyState>
      ) : (
        <pre
          aria-label={
            config.code === undefined || config.code === "none"
              ? t("pluginPages.text.output", { page: place.pageName })
              : t("pluginPages.text.code", {
                  page: place.pageName,
                  language: t(`pluginPages.text.languages.${config.code}`),
                })
          }
          tabIndex={0}
          className="m-0 max-h-[70vh] overflow-auto rounded-card border border-border bg-surface p-4 font-mono text-sm leading-relaxed whitespace-pre-wrap text-foreground [overflow-wrap:anywhere]"
        >
          {text}
        </pre>
      )}
    </div>
  );
}
