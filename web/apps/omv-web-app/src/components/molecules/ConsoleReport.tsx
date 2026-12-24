// SPDX-License-Identifier: GPL-3.0-or-later
// A command's output on a page (slice 17): drawn as the report it prints when it reads as one
// (TextReportView, the look of the ZFS plugin's ARC Stats), with "Show as text" for the text as it
// came on the terminal pair (TaskLog), and Copy (and Save, where the page offers it) always taking
// the text as it came. Text that does not read as a report is the terminal block alone, as before.
// The reader's choice is kept per kind of report for this visit only (useConsoleViewStore).
import {
  Button,
  CopyButton,
  TaskLog,
  type TaskLogLimit,
} from "@atrium-ui/react-ui-components";
import { Download } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { parseTextReport, type TextReport } from "../../console/textReport.ts";
import {
  useConsoleViewStore,
  type ConsoleView,
} from "../../stores/useConsoleViewStore.ts";
import { ShowTextToggle } from "../atoms/ShowTextToggle.tsx";
import { TextReportView } from "./TextReportView.tsx";

/** The output's lines for the terminal block: one line end for all, no empty last line. */
function consoleLines(text: string): string[] {
  const lines = text.split(/\r\n|\n\r|\n|\r/u);
  if (lines.length > 1 && lines.at(-1) === "") {
    lines.pop();
  }
  return lines;
}

/**
 * Save the text as a file: a real link with a `download` attribute, given a blob of the text on
 * demand, as the terminal block's own control does. Nothing leaves the page and no address is
 * navigated to; React renders the link, so no code assigns an address (UI-3).
 */
function SaveButton({
  text,
  label,
  fileName,
}: {
  text: string;
  label: string;
  fileName: string;
}) {
  const linkRef = useRef<HTMLAnchorElement>(null);
  const [url, setUrl] = useState<string | undefined>();
  useEffect(() => {
    if (url === undefined) {
      return undefined;
    }
    linkRef.current?.click();
    return () => URL.revokeObjectURL(url);
  }, [url]);
  return (
    <>
      <Button
        variant="neutral"
        onClick={() =>
          setUrl(
            URL.createObjectURL(
              new Blob([text], { type: "text/plain;charset=utf-8" }),
            ),
          )
        }
      >
        <Download aria-hidden="true" className="size-4" />
        {label}
      </Button>
      <a
        ref={linkRef}
        href={url}
        download={fileName}
        hidden
        tabIndex={-1}
        aria-hidden="true"
      />
    </>
  );
}

export function ConsoleReport({
  view,
  text,
  lines,
  report: given,
  label,
  copyLabel,
  copiedLabel,
  selectedLabel,
  download,
  limit,
  busy,
  headingLevel = 3,
}: {
  /** Which kind of report, for remembering "Show as text". */
  view: ConsoleView;
  /** The text as it came: what Copy and Save take and "Show as text" shows. */
  text: string;
  /** The text's lines for the terminal block, when the page prepares them (backspaces replayed). */
  lines?: readonly string[];
  /** The report read from the text by a reader of its own (SSH, NFS); else parseTextReport's. */
  report?: TextReport | null;
  /** The output's name, for the report and the terminal block alike: "Full S.M.A.R.T. report of sda". */
  label: string;
  copyLabel: string;
  copiedLabel: string;
  selectedLabel: string;
  /** Save, where the page offers it: its words and the file's name. */
  download?: { label: string; fileName: string };
  /** Show only the first lines of a long text in the terminal block. */
  limit?: TaskLogLimit;
  /** A read of the output is under way: the output stays readable. */
  busy?: boolean;
  /** The report's section headings: 2 as the page's own sections, 3 inside one, 4 inside a part. */
  headingLevel?: 2 | 3 | 4;
}) {
  const { t } = useTranslation();
  const asText = useConsoleViewStore((s) => s.asText[view] === true);
  const setAsText = useConsoleViewStore((s) => s.setAsText);
  const report = given === undefined ? parseTextReport(text) : given;
  const terminal = (
    <TaskLog
      lines={lines ?? consoleLines(text)}
      label={label}
      copyLabel={copyLabel}
      copiedLabel={copiedLabel}
      selectedLabel={selectedLabel}
      download={download}
      wrap={false}
      size="page"
      follow={false}
      busy={busy}
      limit={limit}
    />
  );
  if (report === null) {
    return terminal;
  }
  return (
    <div data-slot="console-report" className="flex min-w-0 flex-col gap-group">
      <div className="flex flex-wrap items-center gap-2">
        <ShowTextToggle
          pressed={asText}
          onPressedChange={(next) => setAsText(view, next)}
          label={t("consoleReport.showText")}
        />
        {asText ? null : (
          <>
            <CopyButton
              text={text}
              size="md"
              variant="neutral"
              label={copyLabel}
              copiedLabel={copiedLabel}
              selectedLabel={selectedLabel}
            >
              {t("consoleReport.copy")}
            </CopyButton>
            {download === undefined ? null : (
              <SaveButton
                text={text}
                label={download.label}
                fileName={download.fileName}
              />
            )}
          </>
        )}
      </div>
      {asText ? (
        terminal
      ) : (
        <div aria-busy={busy || undefined} className="min-w-0">
          <TextReportView
            report={report}
            label={label}
            headingLevel={headingLevel}
          />
        </div>
      )}
    </div>
  );
}
