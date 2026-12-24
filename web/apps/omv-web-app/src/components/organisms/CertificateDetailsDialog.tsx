// SPDX-License-Identifier: GPL-3.0-or-later
// A certificate's details (docs/design/redesign-system.md 7): OMV's own text of it (OpenSSL's report
// and the fingerprints), read when the dialog opens. OMV reads it from the certificate files written at
// the last apply and refuses while certificates are pending, so then the dialog says to apply first
// and reads nothing. The report is drawn by its labels and values (slice 17), with OpenSSL's own
// layout a press away; everything is text (UI-2).
import {
  useCertificateMgmtGetDetail,
  type SslCertificate,
} from "@atrium-ui/react-api-omv/generated";
import {
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  InlineAlert,
  Skeleton,
} from "@atrium-ui/react-ui-components";
import { useTranslation } from "react-i18next";
import { ConsoleReport } from "../molecules/ConsoleReport.tsx";
import { ReadFailed } from "../molecules/ReadFailed.tsx";

export function CertificateDetailsDialog({
  certificate,
  name,
  pending,
  onClose,
}: {
  /** The certificate to show, from the list; null while closed. */
  certificate: SslCertificate | null;
  name: string;
  /** Certificates wait for Apply: OMV refuses the details now. */
  pending: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Dialog
      open={certificate !== null}
      onOpenChange={(next) => {
        if (!next) {
          onClose();
        }
      }}
    >
      {certificate === null ? null : (
        <DialogContent className="w-[min(48rem,calc(100vw-2rem))]">
          <DialogHeader>
            <DialogTitle className="[overflow-wrap:anywhere]">
              {t("system.certificates.details.title", { name })}
            </DialogTitle>
          </DialogHeader>
          {pending ? (
            <InlineAlert tone="neutral">
              {t("system.certificates.details.notApplied")}
            </InlineAlert>
          ) : (
            <Report uuid={certificate.uuid} name={name} />
          )}
          <DialogFooter>
            <Button type="button" variant="neutral" onClick={onClose}>
              {t("system.certificates.details.close")}
            </Button>
          </DialogFooter>
        </DialogContent>
      )}
    </Dialog>
  );
}

function Report({ uuid, name }: { uuid: string; name: string }) {
  const { t } = useTranslation();
  const report = useCertificateMgmtGetDetail(
    { uuid },
    { query: { staleTime: 0, refetchOnWindowFocus: false } },
  );
  if (report.data === undefined && report.isError) {
    return (
      <ReadFailed
        error={report.error}
        onRetry={() => void report.refetch()}
        retrying={report.isFetching}
      >
        {t("system.certificates.details.loadFailed")}
      </ReadFailed>
    );
  }
  if (report.data === undefined) {
    return (
      <div aria-busy="true" className="flex flex-col gap-2">
        <p role="status" className="sr-only">
          {t("system.certificates.details.loading")}
        </p>
        <Skeleton shape="block" className="h-48 w-full" />
      </div>
    );
  }
  return (
    <ConsoleReport
      view="certificate"
      text={report.data}
      label={t("system.certificates.details.report", { name })}
      copyLabel={t("system.certificates.details.copy")}
      copiedLabel={t("common.copied")}
      selectedLabel={t("common.copySelected")}
      busy={report.isFetching}
    />
  );
}
