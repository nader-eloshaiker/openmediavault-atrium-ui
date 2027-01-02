// SPDX-License-Identifier: GPL-3.0-or-later
// The NAS's HTTPS certificates (docs/design/redesign-system.md 7), one row each: the name (the
// subject's common name, else the tags), what uses it, "Not applied yet" for one made or imported this
// session, and the validity as a bar from start to end, filled to today. Expired is the critical
// label, within 30 days the warning label. The whole row opens the details; Delete asks first, and is
// unavailable while something uses the certificate, with what uses it beside the name. Names and tags
// are the server's text and are rendered as text (UI-2).
import type { SslCertificate } from "@atrium-ui/react-api-omv/generated";
import {
  Button,
  CapacityMeter,
  List,
  ListRow,
  RowControl,
  RowIcon,
  RowLink,
} from "@atrium-ui/react-ui-components";
import { FileBadge } from "lucide-react";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import { dateTimeFormat } from "../../format/dateTime.ts";
import {
  certificateTags,
  validityOf,
  type Validity,
} from "../../system/certificateModel.ts";

export interface TlsCertificateRow {
  certificate: SslCertificate;
  /** The name to show: the common name, the tags, or the words for one without either. */
  name: string;
  use: "web" | "other" | null;
  notApplied: boolean;
}

export function TlsCertificatesList({
  rows,
  now,
  onOpen,
  onDelete,
}: {
  rows: readonly TlsCertificateRow[];
  now: number;
  onOpen: (row: TlsCertificateRow) => void;
  onDelete: (row: TlsCertificateRow) => void;
}) {
  const { t } = useTranslation();
  return (
    <List aria-label={t("system.certificates.tab.ssl")}>
      {rows.map((row) => (
        <CertificateRow
          key={row.certificate.uuid}
          row={row}
          now={now}
          onOpen={() => onOpen(row)}
          onDelete={() => onDelete(row)}
        />
      ))}
    </List>
  );
}

function useValidityWords() {
  const { t } = useTranslation();
  const date = dateTimeFormat({ dateStyle: "medium" });
  return (v: Validity): string => {
    switch (v.kind) {
      case "unknown":
        return t("system.certificates.ssl.unknown");
      case "valid":
        return t("system.certificates.ssl.valid", { date: date.format(v.to) });
      case "soon":
        return t("system.certificates.ssl.soon", {
          date: date.format(v.to),
          count: Math.max(1, v.daysLeft),
        });
      case "expired":
        return t("system.certificates.ssl.expired", {
          date: date.format(v.to),
        });
      case "notYet":
        return t("system.certificates.ssl.notYet", {
          date: date.format(v.from),
        });
    }
  };
}

function CertificateRow({
  row,
  now,
  onOpen,
  onDelete,
}: {
  row: TlsCertificateRow;
  now: number;
  onOpen: () => void;
  onDelete: () => void;
}) {
  const { t } = useTranslation();
  const words = useValidityWords();
  const reasonId = useId();
  const { certificate, name, use, notApplied } = row;
  const tags = certificateTags(certificate);
  const validity = validityOf(certificate, now);
  const threshold =
    validity.kind === "expired"
      ? {
          status: "critical" as const,
          label: t("system.certificates.ssl.expiredLabel"),
        }
      : validity.kind === "soon"
        ? {
            status: "warning" as const,
            label: t("system.certificates.ssl.soonLabel"),
          }
        : undefined;
  return (
    <ListRow className="flex-wrap gap-y-2">
      <RowIcon>
        <FileBadge />
      </RowIcon>
      <span className="flex min-w-0 flex-[1_1_16rem] flex-col gap-1">
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <RowLink
            render={<button type="button" onClick={onOpen} />}
            className="text-start"
          >
            {name}
          </RowLink>
          {use === null ? null : (
            <span id={reasonId} className="text-sm text-muted-foreground">
              {use === "web"
                ? t("system.certificates.ssl.usedWeb")
                : t("system.certificates.ssl.usedOther")}
            </span>
          )}
        </span>
        {tags === "" ? null : (
          <span
            dir="auto"
            className="text-sm [overflow-wrap:anywhere] text-muted-foreground"
          >
            {tags}
          </span>
        )}
        {notApplied ? (
          <span className="text-sm font-semibold text-pending-label">
            {t("system.certificates.notApplied")}
          </span>
        ) : null}
        <CapacityMeter
          variant="compact"
          className="mt-1 max-w-md"
          label={t("system.certificates.ssl.validity", { name })}
          value={
            validity.kind === "unknown"
              ? null
              : Math.round(validity.passed * 1000)
          }
          max={1000}
          valueText={words(validity)}
          threshold={threshold}
        />
      </span>
      <RowControl className="shrink-0">
        <Button
          variant="neutral"
          size="sm"
          disabled={use !== null}
          focusableWhenDisabled
          aria-describedby={use === null ? undefined : reasonId}
          aria-label={t("system.certificates.ssl.deleteNamed", { name })}
          onClick={onDelete}
        >
          {t("system.certificates.ssl.delete")}
        </Button>
      </RowControl>
    </ListRow>
  );
}
