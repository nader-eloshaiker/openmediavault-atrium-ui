// SPDX-License-Identifier: GPL-3.0-or-later
// The Updates page's list (docs/design/redesign-system.md 8): one row per package the next install
// changes, its name with the summary under it, the installed and the new version ("New" for a package
// the install adds), where it comes from, and "Change log", which reads the change log as a task and
// opens it in the shared task dialog as text. A search over the rows shows on a longer list. There is
// no selection: openmediavault installs all updates together. Every field is the server's text and is
// rendered as text (UI-2).
import type { AptUpgradePackage } from "@atrium-ui/react-api-omv/generated";
import {
  Button,
  List,
  ListRow,
  RowControl,
  SearchField,
} from "@atrium-ui/react-ui-components";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { SEARCH_FROM, searchPackages } from "../../system/updatesModel.ts";

export function UpdatesList({
  packages,
  onChangeLog,
}: {
  packages: readonly AptUpgradePackage[];
  onChangeLog: (pkg: AptUpgradePackage) => void;
}) {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const shown = searchPackages(packages, search);
  return (
    <div className="flex flex-col gap-4">
      {packages.length >= SEARCH_FROM ? (
        <SearchField
          label={t("system.updates.list.search")}
          hint={t("system.updates.list.searchHint")}
          hintKind="rule"
          clearLabel={t("system.updates.list.clear")}
          value={search}
          onValueChange={setSearch}
          className="w-full max-w-sm"
        />
      ) : null}
      {shown.length === 0 ? (
        <p role="status" className="text-muted-foreground">
          {t("system.updates.list.noMatch")}
        </p>
      ) : (
        <List
          aria-label={t("system.updates.list.heading")}
          className="max-w-5xl"
        >
          {shown.map((pkg) => (
            <PackageRow
              key={`${pkg.name} ${pkg.version}`}
              pkg={pkg}
              onChangeLog={() => onChangeLog(pkg)}
            />
          ))}
        </List>
      )}
    </div>
  );
}

function PackageRow({
  pkg,
  onChangeLog,
}: {
  pkg: AptUpgradePackage;
  onChangeLog: () => void;
}) {
  const { t } = useTranslation();
  const added = pkg.oldversion === "";
  return (
    <ListRow className="flex-wrap items-start gap-y-2">
      <span className="flex min-w-0 flex-[1_1_18rem] flex-col gap-0.5">
        <span
          dir="ltr"
          className="font-mono font-medium text-foreground [overflow-wrap:anywhere]"
        >
          {pkg.name}
        </span>
        {pkg.summary.trim() === "" ? null : (
          <span
            dir="auto"
            className="text-sm text-muted-foreground [overflow-wrap:anywhere]"
          >
            {pkg.summary}
          </span>
        )}
      </span>
      <span className="flex min-w-0 flex-[1_1_14rem] flex-col gap-0.5 text-sm">
        {added ? (
          <span className="text-foreground">
            <span className="font-semibold">
              {t("system.updates.list.new")}
            </span>{" "}
            <span dir="ltr" className="font-mono [overflow-wrap:anywhere]">
              {pkg.version}
            </span>
          </span>
        ) : (
          <span
            dir="ltr"
            className="font-mono text-foreground [overflow-wrap:anywhere]"
          >
            <span className="sr-only">
              {t("system.updates.list.versions", {
                old: pkg.oldversion,
                new: pkg.version,
              })}
            </span>
            <span aria-hidden="true">
              {pkg.oldversion}
              <span className="px-1.5 text-muted-foreground">→</span>
              {pkg.version}
            </span>
          </span>
        )}
        {pkg.repository === "" ? null : (
          <span
            dir="auto"
            className="text-muted-foreground [overflow-wrap:anywhere]"
          >
            {pkg.repository}
          </span>
        )}
      </span>
      <RowControl className="shrink-0">
        <Button
          variant="neutral"
          size="sm"
          aria-label={t("system.updates.list.changelogNamed", {
            name: pkg.name,
          })}
          onClick={onChangeLog}
        >
          {t("system.updates.list.changelog")}
        </Button>
      </RowControl>
    </ListRow>
  );
}
