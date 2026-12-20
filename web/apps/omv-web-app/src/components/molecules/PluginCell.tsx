// SPDX-License-Identifier: GPL-3.0-or-later
// One value of a plugin's table row, drawn by the column's kind (plugin contracts, section 3): text,
// on or off in words beside its mark, tags, a size, a template filled in as text, a time, a value to
// copy, a progress bar or a short list. Every value is text (UI-2); a template never becomes markup.
import type { PluginIndexColumn } from "@atrium-ui/react-api-omv/generated";
import {
  CopyButton,
  ProgressBar,
  StatusLabel,
} from "@atrium-ui/react-ui-components";
import { useTranslation } from "react-i18next";
import { isOn } from "../../plugins/constraint.ts";
import { cellItems, cellValue, type Row } from "../../plugins/tableModel.ts";
import { binaryUnit, textOf, textOfValue } from "../../plugins/template.ts";

const seconds = (v: unknown): number | null => {
  const n = typeof v === "number" ? v : Number(textOfValue(v));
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
      const items = cellItems(column, row);
      return items.length === 0 ? null : (
        <span className="inline-flex flex-wrap gap-1 align-baseline">
          {items.map((item, i) => (
            <span
              key={`${item}-${i}`}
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
          {items.map((item, i) => (
            <li key={`${item}-${i}`}>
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
          {new Intl.DateTimeFormat(i18n.language, {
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
    case "progressBar": {
      const n = Number(textOfValue(value));
      return Number.isFinite(n) ? (
        <ProgressBar
          value={Math.max(0, Math.min(100, n))}
          label={name}
          valueText={`${Math.round(n)} %`}
          size="compact"
          className="w-40"
        />
      ) : null;
    }
    case "text":
    default:
      return <bdi dir="auto">{textOfValue(value)}</bdi>;
  }
}
