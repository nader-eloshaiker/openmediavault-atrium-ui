// SPDX-License-Identifier: GPL-3.0-or-later
// What OMV's out-of-date entry for the system file system means and how it is put right, in the same
// words on the dashboard's attention row and on the File systems page. The plugin's package name
// stays on one line, so it is never broken at its hyphen.
import { Trans, useTranslation } from "react-i18next";
import type { SystemEntryFix } from "../../dashboard/dashboard.ts";

export function SystemEntryText({ fix }: { fix: SystemEntryFix }) {
  const { t } = useTranslation();
  return (
    <>
      {t("systemEntry.cause")}{" "}
      <Trans
        i18nKey={`systemEntry.fix.${fix}`}
        components={{ plugin: <span className="whitespace-nowrap" /> }}
      />
    </>
  );
}
