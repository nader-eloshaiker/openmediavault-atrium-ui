// SPDX-License-Identifier: GPL-3.0-or-later
// A plugin's level (a `progressBar` cell: a fan's power, a temperature against its limit, a CPU's
// load) as a meter against 0 to 100 (style guide 5.6): the plugin's own words for the figure, and
// past the plugin's warning threshold a Warning label with the amount in the warning stroke. The
// column's name shows once: as the gauge's caption when the gauge has a place of its own in the row,
// or not at all when the row's fact list already names it (`caption={false}`), and then only as the
// meter's spoken name. Text only (UI-2).
import { CapacityMeter } from "@atrium-ui/react-ui-components";
import { useTranslation } from "react-i18next";
import type { Gauge } from "../../plugins/tableModel.ts";

export function PluginGauge({
  gauge,
  name,
  caption = true,
  className,
}: {
  gauge: Gauge;
  /** The column's name: "Level", "CPU %". */
  name: string;
  /** Whether the name shows above the bar; else the fact list beside it names the gauge. */
  caption?: boolean;
  className?: string;
}) {
  const { t } = useTranslation();
  const text =
    gauge.value === null
      ? gauge.text || t("pluginPages.table.noReading")
      : gauge.text;
  return (
    <CapacityMeter
      label={
        caption ? (
          <span className="text-sm font-normal text-muted-foreground">
            <bdi dir="auto">{name}</bdi>
          </span>
        ) : (
          name
        )
      }
      value={gauge.value}
      max={100}
      valueText={text}
      threshold={
        gauge.warning
          ? { status: "warning", label: t("pluginPages.table.warning") }
          : undefined
      }
      variant={caption ? "default" : "compact"}
      className={className}
    />
  );
}
