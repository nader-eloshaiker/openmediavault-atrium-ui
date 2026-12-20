// SPDX-License-Identifier: GPL-3.0-or-later
// The one line a generated plugin page carries under its title, and the Add-ons page beside the
// plugin (plugin contracts, section 8): the page was built from the plugin's own settings pages, so
// the reader knows where its words and its layout come from.
import { cn } from "@atrium-ui/react-ui-components";
import { Layers } from "lucide-react";
import { useTranslation } from "react-i18next";

export function PluginBuiltLine({ className }: { className?: string }) {
  const { t } = useTranslation();
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 text-sm text-muted-foreground",
        className,
      )}
    >
      <Layers aria-hidden="true" className="size-4 shrink-0" />
      {t("pluginPages.builtFrom")}
    </span>
  );
}
