// SPDX-License-Identifier: GPL-3.0-or-later
// A plugin's page of tabs (plugin contracts, section 3, "tabs"): one choice of its parts, each part a
// form, a table or a text drawn by the same renderer. The choice is local to the page; it reads
// nothing until its part is shown.
import type {
  PluginIndexFormConfig,
  PluginIndexTableConfig,
  PluginIndexTabsConfig,
  PluginIndexTextConfig,
} from "@atrium-ui/react-api-omv/generated";
import { SegmentedChoice } from "@atrium-ui/react-ui-components";
import { useState } from "react";
import type { PluginPlace } from "../../plugins/pluginIndex.ts";
import { textOf } from "../../plugins/template.ts";
import { PluginForm } from "./PluginForm.tsx";
import { PluginTable } from "./PluginTable.tsx";
import { PluginText } from "./PluginText.tsx";

export function PluginTabs({
  place,
  config,
}: {
  place: PluginPlace;
  config: PluginIndexTabsConfig;
}) {
  const [shown, setShown] = useState("0");
  const tab = config.tabs[Number(shown)] ?? config.tabs[0];
  if (tab === undefined) {
    return null;
  }
  return (
    <div className="flex flex-col gap-section">
      {config.tabs.length < 2 ? null : (
        <SegmentedChoice
          aria-label={place.pageName}
          value={shown}
          onValueChange={setShown}
          options={config.tabs.map((t, i) => ({
            value: String(i),
            label: textOf(t.label, place.scope),
          }))}
        />
      )}
      {tab.kind === "form" ? (
        <PluginForm
          key={shown}
          place={place}
          config={tab.config as PluginIndexFormConfig}
        />
      ) : tab.kind === "table" ? (
        <PluginTable
          key={shown}
          place={place}
          config={tab.config as PluginIndexTableConfig}
        />
      ) : (
        <PluginText
          key={shown}
          place={place}
          config={tab.config as PluginIndexTextConfig}
        />
      )}
    </div>
  );
}
