// SPDX-License-Identifier: GPL-3.0-or-later
// One list of the Plugins page (docs/design/redesign-system.md 9): a row per plugin with its name, its
// own description under it (cut to two lines until "Details" opens), the version on offer and its
// section, "Installed" for an installed one, and the one action that fits: "Remove…" or "Install…".
// "Details" also shows the maintainer, home page, download size, processors and source under the row.
// Every field is the server's text and is rendered as text (UI-2); the home page is text too, never a
// link, since an address from the server is never followed (UI-3).
import type { PluginPackage } from "@atrium-ui/react-api-omv/generated";
import {
  Button,
  Disclosure,
  DisclosurePanel,
  DisclosureTrigger,
  FactList,
  FactListItem,
  FactListLabel,
  FactListValue,
  List,
  ListRow,
  RowControl,
  StatusLabel,
  cn,
} from "@atrium-ui/react-ui-components";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { formatBytes } from "../../format/format.ts";
import { sectionWord } from "../../system/pluginsModel.ts";

export interface PluginsListProps {
  /** The list's accessible name: "Installed plugins". */
  label: string;
  plugins: readonly PluginPackage[];
  /** The plugin being installed or removed now; null when nothing runs. */
  busy: string | null;
  onInstall: (plugin: PluginPackage) => void;
  onRemove: (plugin: PluginPackage) => void;
}

export function PluginsList({
  label,
  plugins,
  busy,
  onInstall,
  onRemove,
}: PluginsListProps) {
  const reasonId = useId();
  const { t } = useTranslation();
  return (
    <>
      {busy === null ? null : (
        <p id={reasonId} className="sr-only">
          {t("system.plugins.busy", { name: busy })}
        </p>
      )}
      <List aria-label={label} className="max-w-5xl">
        {plugins.map((plugin) => (
          <PluginRow
            key={plugin.name}
            plugin={plugin}
            busy={busy}
            reasonId={reasonId}
            onInstall={() => onInstall(plugin)}
            onRemove={() => onRemove(plugin)}
          />
        ))}
      </List>
    </>
  );
}

function PluginRow({
  plugin,
  busy,
  reasonId,
  onInstall,
  onRemove,
}: {
  plugin: PluginPackage;
  busy: string | null;
  reasonId: string;
  onInstall: () => void;
  onRemove: () => void;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const section = sectionWord(plugin.pluginsection);
  const description = describe(plugin);
  const blocked = busy !== null;
  const mine = busy === plugin.name;
  return (
    <ListRow className="items-start">
      <Disclosure
        open={open}
        onOpenChange={setOpen}
        className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-start gap-x-4 gap-y-2 @2xl:grid-cols-[minmax(0,1fr)_8rem_14rem]"
      >
        <span className="col-span-2 flex min-w-0 flex-col items-start gap-0.5 @2xl:col-span-1">
          <span
            dir="ltr"
            className="font-mono font-medium text-foreground [overflow-wrap:anywhere]"
          >
            {plugin.name}
          </span>
          {description === "" ? null : (
            <span
              dir="auto"
              className={cn(
                "max-w-prose text-sm whitespace-pre-line text-muted-foreground [overflow-wrap:anywhere]",
                !open && "line-clamp-2",
              )}
            >
              {description}
            </span>
          )}
          <DisclosureTrigger
            variant="inline"
            className="mt-1"
            aria-label={t("system.plugins.list.detailsNamed", {
              name: plugin.name,
            })}
          >
            {t("system.plugins.list.details")}
          </DisclosureTrigger>
        </span>
        <span className="flex min-w-0 flex-col gap-0.5 text-sm">
          <span
            dir="ltr"
            className="font-mono text-foreground [overflow-wrap:anywhere]"
          >
            <span className="sr-only">{t("system.plugins.list.version")} </span>
            {plugin.version}
          </span>
          {section === null ? null : (
            <span dir="auto" className="text-muted-foreground">
              {section}
            </span>
          )}
        </span>
        <RowControl className="flex flex-wrap items-center justify-end gap-x-3 gap-y-2 justify-self-end">
          {plugin.installed ? (
            <>
              <StatusLabel status="ok">
                {t("system.plugins.list.installed")}
              </StatusLabel>
              <Button
                variant="neutral"
                size="sm"
                aria-label={t("system.plugins.list.removeNamed", {
                  name: plugin.name,
                })}
                aria-describedby={blocked && !mine ? reasonId : undefined}
                disabled={blocked}
                focusableWhenDisabled
                loading={mine}
                onClick={onRemove}
              >
                {t("system.plugins.list.remove")}
              </Button>
            </>
          ) : (
            <Button
              variant="neutral"
              size="sm"
              aria-label={t("system.plugins.list.installNamed", {
                name: plugin.name,
              })}
              aria-describedby={blocked && !mine ? reasonId : undefined}
              disabled={blocked}
              focusableWhenDisabled
              loading={mine}
              onClick={onInstall}
            >
              {t("system.plugins.list.install")}
            </Button>
          )}
        </RowControl>
        <DisclosurePanel className="col-span-full">
          <PluginDetails plugin={plugin} />
        </DisclosurePanel>
      </Disclosure>
    </ListRow>
  );
}

/**
 * What the row says about the plugin: its long description, or the summary when there is none. The
 * summary of a plugin mostly repeats its name ("openmediavault FTP-Server plugin").
 */
const describe = (plugin: PluginPackage): string => {
  const long = plugin.extendeddescription.trim();
  return long === "" ? plugin.summary.trim() : long;
};

function PluginDetails({ plugin }: { plugin: PluginPackage }) {
  const { t } = useTranslation();
  const architectures = plugin.pluginarchitecture ?? [];
  return (
    <FactList className="max-w-4xl pb-2">
      {plugin.maintainer === undefined ||
      plugin.maintainer.trim() === "" ? null : (
        <FactListItem>
          <FactListLabel>{t("system.plugins.facts.maintainer")}</FactListLabel>
          <FactListValue>{plugin.maintainer}</FactListValue>
        </FactListItem>
      )}
      {plugin.homepage === undefined ||
      plugin.homepage === null ||
      plugin.homepage.trim() === "" ? null : (
        <FactListItem>
          <FactListLabel>{t("system.plugins.facts.homepage")}</FactListLabel>
          <FactListValue variant="identifier" dir="ltr">
            {plugin.homepage}
          </FactListValue>
        </FactListItem>
      )}
      {plugin.size === undefined ? null : (
        <FactListItem>
          <FactListLabel>{t("system.plugins.facts.size")}</FactListLabel>
          <FactListValue>{formatBytes(plugin.size)}</FactListValue>
        </FactListItem>
      )}
      {architectures.length === 0 ? null : (
        <FactListItem>
          <FactListLabel>
            {t("system.plugins.facts.architectures")}
          </FactListLabel>
          <FactListValue variant="identifier" dir="ltr">
            {architectures.join(", ")}
          </FactListValue>
        </FactListItem>
      )}
      {plugin.repository.trim() === "" ? null : (
        <FactListItem>
          <FactListLabel>{t("system.plugins.facts.repository")}</FactListLabel>
          <FactListValue>{plugin.repository}</FactListValue>
        </FactListItem>
      )}
    </FactList>
  );
}
