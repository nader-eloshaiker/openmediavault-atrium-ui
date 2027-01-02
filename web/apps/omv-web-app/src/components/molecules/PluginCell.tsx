// SPDX-License-Identifier: GPL-3.0-or-later
// One value of a plugin's table row, drawn by the column's kind (plugin contracts, section 3): text,
// on or off in words beside its mark, tags, a size, a template filled in as text, a time, a value to
// copy, a progress bar or a short list, the kind the row's value names (shapeShifter), or the text of
// an HTML value, a line for each break (html). Every value is text (UI-2); a template or an HTML value
// never becomes markup, and a link in one never becomes a link (UI-3).
import type { PluginIndexColumn } from "@atrium-ui/react-api-omv/generated";
import { CopyButton, StatusLabel } from "@atrium-ui/react-ui-components";
import { useTranslation } from "react-i18next";
import { dateTimeFormat } from "../../format/dateTime.ts";
import { isOn } from "../../plugins/constraint.ts";
import { htmlLines } from "../../plugins/htmlText.ts";
import { keyed } from "../../plugins/keyed.ts";
import {
  cellItems,
  cellValue,
  gaugeOf,
  shapeOf,
  type Row,
} from "../../plugins/tableModel.ts";
import { binaryUnit, textOf, textOfValue } from "../../plugins/template.ts";
import { PluginGauge } from "./PluginGauge.tsx";

/** An ISO 8601 date and time, as kubectl gives `creationTimestamp`. */
const ISO_DATE =
  /^\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)?$/u;

/**
 * A time as Unix seconds, read as OMV's date cells read it: a number or digits are Unix seconds, an
 * ISO 8601 date is a date. Anything else is no time.
 */
const seconds = (v: unknown): number | null => {
  const text = typeof v === "number" ? null : textOfValue(v).trim();
  if (text !== null && ISO_DATE.test(text)) {
    const ms = Date.parse(text);
    return Number.isFinite(ms) && ms > 0 ? ms / 1000 : null;
  }
  const n = typeof v === "number" ? v : Number(text);
  return Number.isFinite(n) && n > 0 ? n : null;
};

function relative(at: number, locale: string): string {
  const diff = Math.round(at - Date.now() / 1000);
  const steps: [Intl.RelativeTimeFormatUnit, number][] = [
    ["year", 31_536_000],
    ["month", 2_592_000],
    ["day", 86_400],
    ["hour", 3600],
    ["minute", 60],
  ];
  const format = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  for (const [unit, size] of steps) {
    if (Math.abs(diff) >= size) {
      return format.format(Math.round(diff / size), unit);
    }
  }
  return format.format(diff, "second");
}

export function PluginCell({
  column,
  row,
}: {
  column: PluginIndexColumn;
  row: Row;
}) {
  const { t, i18n } = useTranslation();
  const value = cellValue(column, row);
  const name = textOf(column.name, row);
  switch (column.cell) {
    case "checkIcon": {
      const on = isOn(value);
      return (
        <StatusLabel status={on ? "ok" : "disabled"}>
          {on ? t("pluginPages.table.on") : t("pluginPages.table.off")}
        </StatusLabel>
      );
    }
    case "chip": {
      // The plugin's own words for a value (`map`: compose's UP reads "Up"), else the value.
      const map = column.cellConfig?.map;
      const items = cellItems(column, row).map((item) => {
        const own =
          map !== undefined && Object.hasOwn(map, item)
            ? textOf(map[item]?.value, row).trim()
            : "";
        return own === "" ? item : own;
      });
      return items.length === 0 ? null : (
        <span className="inline-flex flex-wrap gap-1 align-baseline">
          {keyed(items, (item) => item).map(({ item, key }) => (
            <span
              key={key}
              className="rounded-sm border border-border px-1.5 text-sm text-foreground"
            >
              <bdi dir="auto">{item}</bdi>
            </span>
          ))}
        </span>
      );
    }
    case "unsortedList": {
      const items = cellItems(column, row);
      return items.length === 0 ? null : (
        <ul className="m-0 flex list-none flex-col p-0">
          {keyed(items, (item) => item).map(({ item, key }) => (
            <li key={key}>
              <bdi dir="auto">{item}</bdi>
            </li>
          ))}
        </ul>
      );
    }
    case "binaryUnit":
      return (
        <span className="tabular-nums">
          {value === null || value === undefined || value === ""
            ? ""
            : binaryUnit(value)}
        </span>
      );
    case "template":
      return (
        <bdi dir="auto">
          {textOf(column.cellConfig?.template ?? column.cellConfig?.text, row)}
        </bdi>
      );
    case "relativeTime": {
      const at = seconds(value);
      return at === null ? null : (
        <time dateTime={new Date(at * 1000).toISOString()}>
          {relative(at, i18n.language)}
        </time>
      );
    }
    case "localeDateTime": {
      const at = seconds(value);
      return at === null ? null : (
        <time dateTime={new Date(at * 1000).toISOString()}>
          {dateTimeFormat({
            dateStyle: "medium",
            timeStyle: "short",
          }).format(at * 1000)}
        </time>
      );
    }
    case "copyToClipboard": {
      const text = textOfValue(value);
      return text === "" ? null : (
        <span className="inline-flex min-w-0 items-center gap-1">
          <code className="truncate font-mono text-sm" dir="ltr">
            {text}
          </code>
          <CopyButton
            text={text}
            size="icon-sm"
            label={t("pluginPages.table.copy", { column: name })}
            copiedLabel={t("pluginPages.table.copied")}
            selectedLabel={t("pluginPages.table.copySelected")}
          />
        </span>
      );
    }
    case "html": {
      const lines = htmlLines(value);
      return lines.length === 0 ? null : (
        <span className="inline-flex flex-col">
          {keyed(lines, (line) => line).map(({ item, key }) => (
            <bdi key={key} dir="auto">
              {item}
            </bdi>
          ))}
        </span>
      );
    }
    case "progressBar":
      // In a fact list, whose term names it: the gauge shows no caption of its own.
      return (
        <PluginGauge
          gauge={gaugeOf(column, value, row)}
          name={name}
          caption={false}
          className="w-48 max-w-full"
        />
      );
    case "shapeShifter":
      return <ShapedCell column={column} value={value} name={name} />;
    case "text":
    default:
      return <bdi dir="auto">{textOfValue(value)}</bdi>;
  }
}

/** A shapeShifter cell: drawn by the kind its value names, as OMV's cell is. */
function ShapedCell({
  column,
  value,
  name,
}: {
  column: PluginIndexColumn;
  value: unknown;
  name: string;
}) {
  const { t, i18n } = useTranslation();
  const shape = shapeOf(value);
  const text = textOfValue(
    Array.isArray(shape.value)
      ? shape.value.map(textOfValue).join(", ")
      : shape.value,
  );
  switch (shape.kind) {
    case "bold":
      return (
        <strong className="font-semibold">
          <bdi dir="auto">{text}</bdi>
        </strong>
      );
    case "placeholder":
      return <bdi dir="auto">{text === "" ? "-" : text}</bdi>;
    case "notAvailable":
      return (
        <bdi dir="auto">
          {text === "" ? t("pluginPages.table.notAvailable") : text}
        </bdi>
      );
    case "checkIcon": {
      const on = isOn(shape.value);
      return (
        <StatusLabel status={on ? "ok" : "disabled"}>
          {on ? t("pluginPages.table.on") : t("pluginPages.table.off")}
        </StatusLabel>
      );
    }
    case "progressBar": {
      // The row's own words for it, as OMV's cell shows them; no threshold comes with the value.
      const gauge = gaugeOf(
        { ...column, cellConfig: undefined },
        shape.value,
        {},
      );
      return (
        <PluginGauge
          gauge={{ ...gauge, text: shape.text || gauge.text }}
          name={name}
          caption={false}
          className="w-48 max-w-full"
        />
      );
    }
    case "localeDateTime":
    case "relativeTime": {
      const at = seconds(shape.value);
      return at === null ? null : (
        <time dateTime={new Date(at * 1000).toISOString()}>
          {shape.kind === "relativeTime"
            ? relative(at, i18n.language)
            : dateTimeFormat({
                dateStyle: "medium",
                timeStyle: "short",
              }).format(at * 1000)}
        </time>
      );
    }
    default:
      return <bdi dir="auto">{text}</bdi>;
  }
}
