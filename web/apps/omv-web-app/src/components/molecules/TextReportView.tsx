// SPDX-License-Identifier: GPL-3.0-or-later
// A command's text drawn as the report it prints (slice 16, widened in slice 17; console/textReport.ts):
// each section under its heading, each row's label beside its figures, a percentage with a small
// meter in the usage blue (an amount, not a status, so never a status colour), nested rows indented
// under their row, column tables as tables (a pool's tree indented by depth), a state word as a status
// label (its icon beside the word, console/statusWords.ts), and a part that reads as neither as its
// lines in code type. Every part is the command's text, rendered as text (UI-2). A report of only
// labels and values flows into two columns on a wide page, so the figures stay near their labels.
import { PageSection, StatusLabel } from "@atrium-ui/react-ui-components";
import { useId, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { statusOfWord } from "../../console/statusWords.ts";
import {
  isProse,
  type ReportRow,
  type ReportSection,
  type ReportTable,
  type ReportValue,
  type TextReport,
} from "../../console/textReport.ts";

/** The indent of a row by its depth: one step per level, up to MAX_DEPTH. */
const DEPTH = ["", "ps-5", "ps-10", "ps-15"] as const;
const depthClass = (depth: number) =>
  DEPTH[Math.max(0, Math.min(DEPTH.length - 1, depth))];
/** The indent of a tree's name by its level (a pool, its mirror, its disks). */
const LEVEL = ["", "ps-7", "ps-11", "ps-15", "ps-19"] as const;
const levelClass = (level: number) =>
  LEVEL[Math.max(0, Math.min(LEVEL.length - 1, level))];

/** A small meter beside a percentage: the amount in the usage blue, the rest in its empty slate. */
function PercentMeter({ value }: { value: number }) {
  return (
    <span
      aria-hidden="true"
      data-slot="report-meter"
      className="relative block h-1.5 w-14 shrink-0 overflow-hidden rounded-full bg-usage-empty @lg:w-20"
    >
      <span
        className="block h-full rounded-full bg-usage"
        // The amount is geometry from data, set through the DOM's style API (UI-1 allows it).
        style={{ inlineSize: `${String(Math.max(0, Math.min(100, value)))}%` }}
      />
    </span>
  );
}

const figureClass =
  "font-mono text-sm text-foreground tabular-nums [overflow-wrap:anywhere]";

function Percent({
  percent,
}: {
  percent: NonNullable<ReportValue["percent"]>;
}) {
  return (
    <span className="inline-flex items-center justify-end gap-2">
      <PercentMeter value={percent.value} />
      <span className={`${figureClass} min-w-[7ch] text-end`}>
        {percent.text}
      </span>
    </span>
  );
}

/** A printed state word as a status label; any other text as it is. */
function Word({ text, className }: { text: string; className?: string }) {
  const status = statusOfWord(text);
  if (status !== null) {
    return <StatusLabel status={status}>{text}</StatusLabel>;
  }
  return className === undefined ? (
    text
  ) : (
    <span className={className}>{text}</span>
  );
}

function Figures({
  figures,
  note,
}: {
  figures: readonly string[];
  note?: string;
}) {
  return (
    <span className="inline-flex flex-wrap items-baseline justify-end gap-x-4 text-end">
      {figures.map((figure, i) => (
        <Word
          key={`${String(i)}:${figure}`}
          text={figure}
          className={figureClass}
        />
      ))}
      {note === undefined ? null : (
        <span className="text-sm text-muted-foreground">{note}</span>
      )}
    </span>
  );
}

/** A heading's own value, on the heading's line. */
function HeadingValue({ value }: { value: ReportValue }) {
  return (
    <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
      {value.percent === null ? null : <Percent percent={value.percent} />}
      {value.figures.length === 0 ? null : <Figures figures={value.figures} />}
    </span>
  );
}

type Pair = Extract<ReportRow, { kind: "pair" }>;

/** A value that is one sentence reads as words under its label, not as a figure beside it. */
const proseOf = (row: Pair): string | null => {
  const [only, ...rest] = row.value.figures;
  return row.value.percent === null &&
    rest.length === 0 &&
    only !== undefined &&
    isProse(only)
    ? only
    : null;
};

const rowClass = "border-t border-border py-1.5 first:border-t-0";

/** Label and value rows: the label on the left, the percentage and the figures in aligned columns. */
function PairList({ rows }: { rows: readonly Pair[] }) {
  return (
    <dl className="m-0 flex max-w-3xl flex-col @lg:grid @lg:grid-cols-[minmax(9rem,1fr)_auto_minmax(0,max-content)] @lg:gap-x-5">
      {rows.map((row, i) => {
        const prose = proseOf(row);
        const key = `${String(i)}:${row.label}`;
        const label = (
          <dt
            className={`min-w-0 text-body text-muted-foreground [overflow-wrap:anywhere] ${depthClass(row.depth)}`}
          >
            {row.label}
          </dt>
        );
        if (prose !== null) {
          return (
            <div
              key={key}
              className={`flex flex-col gap-0.5 @lg:col-span-3 ${rowClass}`}
            >
              {label}
              <dd
                className={`m-0 max-w-prose text-body text-foreground ${depthClass(row.depth)}`}
              >
                {prose}
                {row.note === undefined ? null : (
                  <span className="ms-3 text-sm text-muted-foreground">
                    {row.note}
                  </span>
                )}
              </dd>
            </div>
          );
        }
        return (
          <div
            key={key}
            className={`flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 @lg:col-span-3 @lg:grid @lg:grid-cols-subgrid @lg:items-center ${rowClass}`}
          >
            {label}
            <dd className="m-0 ms-auto flex min-w-0 flex-wrap items-center justify-end gap-x-4 gap-y-0.5 @lg:col-span-2 @lg:ms-0 @lg:grid @lg:grid-cols-subgrid">
              {row.value.percent === null ? (
                <span aria-hidden="true" className="hidden @lg:block" />
              ) : (
                <Percent percent={row.value.percent} />
              )}
              <Figures figures={row.value.figures} note={row.note} />
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

/** The column that names each row, drawn a little stronger: its names, else its first column of words. */
function titleColumn(table: ReportTable): number {
  const named = table.columns.findIndex(
    (c) => !c.numeric && /name|service|user|filesystem/iu.test(c.name),
  );
  if (named >= 0) {
    return named;
  }
  const words = table.columns.findIndex((c) => !c.numeric);
  return words >= 0 ? words : 0;
}

/**
 * A column table as the command printed it: a real table with its header row, figures right-aligned
 * in tabular figures, a tree's names indented by depth. Cells keep to one line, as in the terminal,
 * and a table wider than its place scrolls sideways in its own frame, never the page. It does not
 * stack on a phone as the data tables do: a console table is read across, column by column.
 */
function ReportTableView({
  table,
  label,
}: {
  table: ReportTable;
  label: string;
}) {
  const { t } = useTranslation();
  const title = titleColumn(table);
  // An untitled table is named by its section and its first columns, so two in one report differ.
  const name =
    table.title ??
    t("consoleReport.tableOf", {
      label,
      columns: table.columns
        .slice(0, 3)
        .map((c) => c.name)
        .filter((n) => n !== "")
        .join(", "),
    });
  return (
    <div className="flex min-w-0 flex-col gap-pair">
      {table.title === null ? null : (
        <p className="m-0 text-body font-medium text-foreground">
          {table.title}
        </p>
      )}
      <div
        role="region"
        aria-label={name}
        tabIndex={0}
        data-slot="report-table"
        className="relative max-w-full min-w-0 self-start overflow-x-auto rounded-card surface-raised"
      >
        <table className="border-collapse font-mono text-sm text-foreground tabular-nums">
          <thead className="bg-muted">
            <tr>
              {table.columns.map((c, i) => (
                <th
                  key={`${String(i)}:${c.name}`}
                  scope="col"
                  className={`px-3 py-1.5 font-sans font-normal whitespace-nowrap text-muted-foreground ${c.numeric ? "text-end" : "text-start"}`}
                >
                  {c.name === "" ? (
                    <span className="sr-only">
                      {t("consoleReport.column", { n: i + 1 })}
                    </span>
                  ) : (
                    c.name
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row, r) => (
              <tr
                key={`${String(r)}:${row.cells.join(" ")}`}
                className="border-t border-border"
              >
                {row.cells.map((cell, i) => (
                  <td
                    key={`${String(i)}:${cell}`}
                    className={`px-3 py-1.5 align-baseline ${
                      table.columns[i]?.wraps === true
                        ? "whitespace-normal"
                        : "whitespace-nowrap"
                    } ${
                      table.columns[i]?.numeric ? "text-end" : "text-start"
                    } ${i === title ? `font-medium ${levelClass(row.level)}` : ""}`}
                  >
                    <Word text={cell} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {table.notes === undefined ? null : (
        <pre className="m-0 overflow-x-auto font-mono text-xs leading-relaxed whitespace-pre text-muted-foreground">
          {table.notes.join("\n")}
        </pre>
      )}
    </div>
  );
}

/** A run this long, of flat short values, splits into two lists side by side on a wide section. */
const SPLIT_AT = 16;

/**
 * A run of labels and values. A long flat one (zfs get's hundred properties) reads down two lists
 * side by side where the section is wide, so the page is not one thin column with an empty half;
 * narrow, the two lists stand one under the other as one list.
 */
function PairRun({ rows }: { rows: readonly Pair[] }) {
  if (
    rows.length < SPLIT_AT ||
    rows.some((row) => row.depth > 0 || proseOf(row) !== null)
  ) {
    return <PairList rows={rows} />;
  }
  const half = Math.ceil(rows.length / 2);
  return (
    <div className="grid min-w-0 @4xl:grid-cols-2 @4xl:gap-x-12">
      <PairList rows={rows.slice(0, half)} />
      <div className="border-t border-border @4xl:border-t-0">
        <PairList rows={rows.slice(half)} />
      </div>
    </div>
  );
}

/** Lines that read as neither labels nor a table, in code type, scrolling sideways in their own frame. */
function Block({ lines, label }: { lines: readonly string[]; label: string }) {
  const { t } = useTranslation();
  return (
    <div
      role="group"
      aria-label={t("consoleReport.lines", { label })}
      tabIndex={0}
      className="min-w-0 overflow-x-auto rounded-card border border-border bg-muted px-3.5 py-3"
    >
      <pre className="m-0 font-mono text-sm leading-relaxed whitespace-pre text-foreground">
        {lines.join("\n")}
      </pre>
    </div>
  );
}

/** A section's rows: runs of label and value rows as one list; tables, blocks and lines between them. */
function Rows({ rows, label }: { rows: readonly ReportRow[]; label: string }) {
  const parts: ReactNode[] = [];
  let run: Pair[] = [];
  const flush = () => {
    if (run.length > 0) {
      parts.push(<PairRun key={`dl:${String(parts.length)}`} rows={run} />);
      run = [];
    }
  };
  rows.forEach((row, i) => {
    if (row.kind === "pair") {
      run.push(row);
      return;
    }
    flush();
    if (row.kind === "table") {
      parts.push(
        <div key={`t:${String(i)}`} className="py-2 first:pt-0 last:pb-0">
          <ReportTableView table={row.table} label={label} />
        </div>,
      );
      return;
    }
    if (row.kind === "block") {
      parts.push(
        <div key={`b:${String(i)}`} className="py-2 first:pt-0 last:pb-0">
          <Block lines={row.lines} label={label} />
        </div>,
      );
      return;
    }
    parts.push(
      <p
        key={`p:${String(i)}`}
        className={`m-0 border-t border-border py-1.5 text-body first:border-t-0 [overflow-wrap:anywhere] ${
          row.kind === "label"
            ? "font-medium text-foreground"
            : "text-muted-foreground"
        } ${depthClass(row.depth)}`}
      >
        {row.kind === "label" ? row.label : row.text}
      </p>,
    );
  });
  flush();
  return <div className="flex min-w-0 flex-col">{parts}</div>;
}

type Level = 2 | 3 | 4;

/** A heading of a report inside a page's section, or of a part of a section, a step smaller. */
function Heading({
  level,
  sub,
  id,
  children,
}: {
  level: Level | 5;
  sub: boolean;
  id: string;
  children: string;
}) {
  const H = (["h2", "h3", "h4", "h5"] as const)[level - 2] ?? "h5";
  return (
    <H
      id={id}
      className={
        sub
          ? "text-sm font-semibold text-muted-foreground"
          : "text-body font-semibold text-foreground"
      }
    >
      {children}
    </H>
  );
}

function Section({
  section,
  headingLevel,
  label,
}: {
  section: ReportSection;
  headingLevel: Level;
  label: string;
}) {
  const id = useId();
  const sub = section.sub === true;
  const body =
    section.rows.length > 0 ? (
      <Rows rows={section.rows} label={section.title ?? label} />
    ) : null;
  if (section.title === null) {
    return body;
  }
  if (headingLevel === 2 && !sub) {
    return (
      <PageSection
        className="gap-pair"
        heading={section.title}
        besideHeading={
          section.value === null ? undefined : (
            <HeadingValue value={section.value} />
          )
        }
      >
        {body}
      </PageSection>
    );
  }
  return (
    <section aria-labelledby={id} className="flex min-w-0 flex-col gap-pair">
      <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1">
        <Heading
          level={sub ? ((headingLevel + 1) as Level | 5) : headingLevel}
          sub={sub}
          id={id}
        >
          {section.title}
        </Heading>
        {section.value === null ? null : <HeadingValue value={section.value} />}
      </div>
      {body}
    </section>
  );
}

/** A report with nothing but labels and values flows into two columns on a wide page. */
const flows = (report: TextReport) =>
  report.sections.every(
    (s) =>
      s.sub !== true &&
      s.rows.every((r) => r.kind !== "table" && r.kind !== "block"),
  );

/**
 * The report, named for assistive technology by `label` ("ARC Stats report"). Its sections' headings
 * are at `headingLevel`: 2 on a page of their own, 3 inside a page's section, 4 inside a part of one;
 * the parts of a section one level under it.
 */
export function TextReportView({
  report,
  label,
  headingLevel = 2,
}: {
  report: TextReport;
  label: string;
  headingLevel?: Level;
}) {
  const flowing = flows(report);
  return (
    <div
      role="group"
      aria-label={label}
      data-slot="text-report"
      className="@container min-w-0"
    >
      <div
        className={
          flowing
            ? "@4xl:columns-2 @4xl:gap-x-12"
            : "flex min-w-0 flex-col gap-group"
        }
      >
        {report.sections.map((section, i) => (
          // Its own container, so its rows lay out by the width of the column it stands in.
          <div
            key={`${String(i)}:${section.title ?? ""}`}
            className={
              flowing
                ? "@container mb-section break-inside-avoid-column last:mb-0"
                : `@container min-w-0 ${section.sub === true || i === 0 ? "" : "mt-group"}`
            }
          >
            <Section
              section={section}
              headingLevel={headingLevel}
              label={label}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
