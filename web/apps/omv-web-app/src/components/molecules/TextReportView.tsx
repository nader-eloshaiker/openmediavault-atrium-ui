// SPDX-License-Identifier: GPL-3.0-or-later
// A plugin's text page drawn as the report it prints (slice 16; plugins/textReport.ts): each section
// under its heading, each row's label beside its figures, a percentage with a small meter in the usage
// blue (an amount, not a status, so never a status colour), and nested rows indented under their
// row. Every part is the plugin's text, rendered as text (UI-2). On a wide page the sections flow
// into two columns, so the figures stay near their labels.
import { PageSection } from "@atrium-ui/react-ui-components";
import type { ReactNode } from "react";
import type {
  ReportRow,
  ReportSection,
  ReportValue,
  TextReport,
} from "../../plugins/textReport.ts";

/** The indent of a row by its depth: one step per level, up to MAX_DEPTH. */
const DEPTH = ["", "ps-5", "ps-10", "ps-15"] as const;
const depthClass = (depth: number) =>
  DEPTH[Math.max(0, Math.min(DEPTH.length - 1, depth))];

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

function Figures({ figures }: { figures: readonly string[] }) {
  return (
    <span className="inline-flex flex-wrap justify-end gap-x-4 text-end">
      {figures.map((figure, i) => (
        <span key={`${String(i)}:${figure}`} className={figureClass}>
          {figure}
        </span>
      ))}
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

/** Label and value rows: the label on the left, the percentage and the figures in aligned columns. */
function PairList({ rows }: { rows: readonly Pair[] }) {
  return (
    <dl className="m-0 flex flex-col @lg:grid @lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,max-content)] @lg:gap-x-5">
      {rows.map((row, i) => (
        <div
          key={`${String(i)}:${row.label}`}
          className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 border-t border-border py-1.5 first:border-t-0 @lg:col-span-3 @lg:grid @lg:grid-cols-subgrid @lg:items-center"
        >
          <dt
            className={`min-w-0 text-body text-muted-foreground [overflow-wrap:anywhere] ${depthClass(row.depth)}`}
          >
            {row.label}
          </dt>
          <dd className="m-0 ms-auto flex min-w-0 flex-wrap items-center justify-end gap-x-4 gap-y-0.5 @lg:col-span-2 @lg:ms-0 @lg:grid @lg:grid-cols-subgrid">
            {row.value.percent === null ? (
              <span aria-hidden="true" className="hidden @lg:block" />
            ) : (
              <Percent percent={row.value.percent} />
            )}
            <Figures figures={row.value.figures} />
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** A section's rows: runs of label and value rows as one list, other lines as text between them. */
function Rows({ rows }: { rows: readonly ReportRow[] }) {
  const parts: ReactNode[] = [];
  let run: Pair[] = [];
  const flush = () => {
    if (run.length > 0) {
      parts.push(<PairList key={`dl:${String(parts.length)}`} rows={run} />);
      run = [];
    }
  };
  rows.forEach((row, i) => {
    if (row.kind === "pair") {
      run.push(row);
      return;
    }
    flush();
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

function Section({ section }: { section: ReportSection }) {
  const body = section.rows.length > 0 ? <Rows rows={section.rows} /> : null;
  return (
    // Its own container, so its rows lay out by the width of the column it stands in.
    <div className="@container mb-section break-inside-avoid-column last:mb-0">
      {section.title === null ? (
        body
      ) : (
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
      )}
    </div>
  );
}

/** The report, named for assistive technology by `label` ("ARC Stats report"). */
export function TextReportView({
  report,
  label,
}: {
  report: TextReport;
  label: string;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      data-slot="text-report"
      className="@container min-w-0"
    >
      <div className="@4xl:columns-2 @4xl:gap-x-12">
        {report.sections.map((section, i) => (
          <Section
            key={`${String(i)}:${section.title ?? ""}`}
            section={section}
          />
        ))}
      </div>
    </div>
  );
}
