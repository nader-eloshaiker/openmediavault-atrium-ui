// SPDX-License-Identifier: GPL-3.0-or-later
// Diagnostics > Report, for administrators: OMV's diagnostic report (omv-sysinfo) as text, to copy or
// save for a forum post or a support request. System.getDiagnosticReport runs the command on the
// server for each call and answers when it ends, which can take many seconds, so nothing is called
// when the page opens (UI-4): "Make the report" asks for it, and "Make it again" asks once more. The
// caution comes before the button because the report masks nothing. The report is drawn by its
// sections (slice 17): labels and values and tables where a part reads so, the other parts as their
// lines in code type; "Show as text" shows it on the terminal pair, unwrapped because much of it is
// printed in columns. Everything is text nodes (UI-2). Copy and "Save as file" take the text as it
// came; the file is a blob made in the browser, not the download endpoint. The report stays in the query cache (memory) only. A normal user who types the address
// gets the "only administrators" page, and nothing is called first.
import { useSystemGetDiagnosticReport } from "@atrium-ui/react-api-omv/generated";
import {
  Button,
  InlineAlert,
  Page,
  PageHeader,
  PageSection,
} from "@atrium-ui/react-ui-components";
import { useTranslation } from "react-i18next";
import { useFormat } from "../../format/useFormat.ts";
import { useSystemInformation } from "../../hooks/useSystemInformation.ts";
import { reportFileName, reportLines } from "../../report/reportFile.ts";
import { useSession } from "../../session/sessionContext.ts";
import { PageTitle } from "../atoms/PageTitle.tsx";
import { ConsoleReport } from "../molecules/ConsoleReport.tsx";
import { ReadFailed } from "../molecules/ReadFailed.tsx";
import { AdminOnlyPage } from "./AdminOnlyPage.tsx";

export function ReportPage() {
  const { t } = useTranslation();
  const session = useSession();
  if (session.status !== "signedIn") {
    return null;
  }
  if (session.role !== "admin") {
    return <AdminOnlyPage title={t("report.title")} />;
  }
  return <Report />;
}

/** Where the report will be, while the first one is made: the terminal ground with placeholder lines. */
function OutputPlaceholder() {
  return (
    <div
      aria-hidden="true"
      className="flex flex-col gap-2 rounded-card border border-terminal-edge bg-terminal p-3.5"
    >
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <span
          key={i}
          className={`block h-3 rounded-sm bg-terminal-muted/30 ${i % 2 === 0 ? "w-2/3" : "w-1/2"}`}
        />
      ))}
    </div>
  );
}

function Report() {
  const { t } = useTranslation();
  const format = useFormat();
  const info = useSystemInformation();
  const report = useSystemGetDiagnosticReport({
    query: {
      // Only on request: the command runs on the server for every call.
      enabled: false,
      staleTime: Number.POSITIVE_INFINITY,
      // A failed report is not asked for again on its own: "Try again" does it.
      retry: false,
    },
  });
  const make = () => {
    if (!report.isFetching) {
      void report.refetch();
    }
  };

  const text = report.data;
  const running = report.isFetching;
  const failed = report.isError && !running;

  let output;
  if (failed) {
    output = (
      <ReadFailed error={report.error} onRetry={make}>
        {t("report.failed")}
      </ReadFailed>
    );
  } else if (text === undefined) {
    output = running ? <OutputPlaceholder /> : null;
  } else if (text.trim() === "") {
    output = <p>{t("report.empty")}</p>;
  } else {
    const madeAt = new Date(report.dataUpdatedAt);
    output = (
      <ConsoleReport
        view="diagnosticReport"
        text={text}
        lines={reportLines(text)}
        label={t("report.outputLabel")}
        copyLabel={t("report.copy")}
        copiedLabel={t("report.copied")}
        selectedLabel={t("report.selected")}
        download={{
          label: t("report.save"),
          fileName: reportFileName(info.data?.hostname, madeAt),
        }}
        busy={running}
        headingLevel={2}
      />
    );
  }

  return (
    <Page>
      <PageHeader
        title={<PageTitle>{t("report.title")}</PageTitle>}
        about={t("report.intro")}
      />
      <PageSection>
        <p className="max-w-prose">{t("report.holds")}</p>
        <InlineAlert
          tone="neutral"
          icon="warning"
          role="note"
          title={t("report.cautionTitle")}
          className="max-w-prose"
        >
          <p>{t("report.caution")}</p>
        </InlineAlert>
        {failed ? null : (
          // One button in one place through every state, so focus stays on it while the report is
          // made: "Make the report" first, then "Make it again" above the report it replaces.
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <Button
              variant={text === undefined ? "primary" : "neutral"}
              loading={running}
              onClick={make}
            >
              {text === undefined ? t("report.make") : t("report.again")}
            </Button>
            <p
              role="status"
              className="text-sm text-muted-foreground tabular-nums"
            >
              {running
                ? t("report.busy")
                : text === undefined
                  ? ""
                  : t("report.madeAt", {
                      time: format.clock(report.dataUpdatedAt),
                    })}
            </p>
          </div>
        )}
        {output}
      </PageSection>
    </Page>
  );
}
