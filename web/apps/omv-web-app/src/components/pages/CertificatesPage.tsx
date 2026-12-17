// SPDX-License-Identifier: GPL-3.0-or-later
// System > Certificates (docs/design/redesign-system.md 1 and 7), for administrators. The header says
// whether every HTTPS certificate is valid and how many certificates and SSH keys the NAS keeps; its
// picture shows what each is for (browsers check the NAS by its certificate, the NAS signs in to other
// computers with its keys). Two tabs follow: the HTTPS certificates and the SSH keys, each a list with
// Create and Import.
//
// There are no settings and no save bar: each dialog makes one write when the reader presses its
// button (create, import, new tags, delete), and every write goes to the pending band, where Apply
// writes it to the system. A certificate or key made here is marked "Not applied yet" until then.
// Delete is offered only for what nothing uses, and asks for the name to be typed, because the private
// key is lost (UI-8). Nothing is written on opening (UI-4); a private key is never shown, stored or
// kept (UI-6, useCertificateWrites). A normal user gets the "only administrators" page, and nothing is
// called.
import { isRpcError } from "@atrium-ui/react-api-omv/transport";
import {
  Button,
  ExternalLink,
  FlowPicture,
  Icon,
  Page,
  PageHeader,
  PageSection,
  PageTab,
  PageTabs,
  ServerMessage,
  Skeleton,
  TypeToConfirmDialog,
  useToast,
} from "@atrium-ui/react-ui-components";
import { AppWindow, KeyRound, LockKeyhole, Monitor } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useCertificateWrites } from "../../hooks/useCertificateWrites.ts";
import { useRsyncJobs, useSshKeys } from "../../hooks/useJobsReads.ts";
import { useWebPortsSettings } from "../../hooks/useNetworkReads.ts";
import { useNow } from "../../hooks/useNow.ts";
import { useSystemInformation } from "../../hooks/useSystemInformation.ts";
import { useSslCertificates } from "../../hooks/useSystemReads.ts";
import { CLASSIC } from "../../navigation/navigation.ts";
import { pendingModules } from "../../pending/modules.ts";
import { useSession } from "../../session/sessionContext.ts";
import { useMemoryStore } from "../../shell/memoryStore.ts";
import {
  CERTIFICATE_MODULE,
  certificateName,
  certificatesAnswer,
  shortKey,
  sshUse,
  sslUse,
} from "../../system/certificateModel.ts";
import {
  addedNotApplied,
  certificatesPending,
  systemSession,
} from "../../system/systemSession.ts";
import { PageTitle } from "../atoms/PageTitle.tsx";
import { ReadFailed } from "../molecules/ReadFailed.tsx";
import { ServiceAnswer } from "../molecules/ServiceAnswer.tsx";
import { CertificateCreateDialog } from "../organisms/CertificateCreateDialog.tsx";
import { CertificateDetailsDialog } from "../organisms/CertificateDetailsDialog.tsx";
import { CertificateImportDialog } from "../organisms/CertificateImportDialog.tsx";
import {
  NasSshKeysList,
  type SshKeyRow,
} from "../organisms/NasSshKeysList.tsx";
import { SshKeyDialog, type SshKeyTarget } from "../organisms/SshKeyDialog.tsx";
import {
  TlsCertificatesList,
  type TlsCertificateRow,
} from "../organisms/TlsCertificatesList.tsx";
import { AdminOnlyPage } from "./AdminOnlyPage.tsx";

export function CertificatesPage() {
  const { t } = useTranslation();
  const session = useSession();
  if (session.status !== "signedIn") {
    return null;
  }
  if (session.role !== "admin") {
    return <AdminOnlyPage title={t("system.certificates.title")} />;
  }
  return <Certificates />;
}

type Tab = "ssl" | "ssh";

/** The validity is judged once a minute: a day boundary is all that changes it. */
const MINUTE = 60_000;

function Certificates() {
  const { t } = useTranslation();
  const toast = useToast();
  const now = useNow(MINUTE);
  const [tab, setTab] = useState<Tab>("ssl");
  const certificates = useSslCertificates({ focus: true });
  const keys = useSshKeys({ focus: true });
  const web = useWebPortsSettings();
  const info = useSystemInformation();
  const memory = useMemoryStore(systemSession);
  const writes = useCertificateWrites();
  const pendingList = pendingModules(info.data?.dirtyModules);
  const certificatesWait = pendingList.includes(CERTIFICATE_MODULE);
  const anyKeyUsed = (keys.data?.data ?? []).some((k) => k._used === true);
  const jobs = useRsyncJobs({ enabled: anyKeyUsed });

  const [creating, setCreating] = useState(false);
  const [importing, setImporting] = useState(false);
  const [details, setDetails] = useState<TlsCertificateRow | null>(null);
  const [sshTarget, setSshTarget] = useState<SshKeyTarget | null>(null);
  const [deleting, setDeleting] = useState<
    | { kind: "ssl"; uuid: string; name: string }
    | { kind: "ssh"; uuid: string; name: string }
    | null
  >(null);
  const [deleteRunning, setDeleteRunning] = useState(false);
  const [deleteFailure, setDeleteFailure] = useState<{
    error: unknown;
  } | null>(null);

  const unnamed = t("system.certificates.ssl.unnamed");
  const sslRows: TlsCertificateRow[] = (certificates.data?.data ?? []).map(
    (c) => ({
      certificate: c,
      name: certificateName(c) ?? unnamed,
      use: sslUse(c, web.data?.sslcertificateref),
      notApplied: addedNotApplied(memory, pendingList, c.uuid),
    }),
  );
  const sshRows: SshKeyRow[] = (keys.data?.data ?? []).map((k) => ({
    key: k,
    name: k.comment.trim() === "" ? shortKey(k.publickey) : k.comment.trim(),
    use: sshUse(k, jobs.data?.data),
    notApplied: addedNotApplied(memory, pendingList, k.uuid),
  }));

  const nasName = info.data?.hostname ?? t("system.web.picture.nas");
  const title = <PageTitle>{t("system.certificates.title")}</PageTitle>;

  const confirmDelete = async () => {
    if (deleting === null || deleteRunning) {
      return;
    }
    setDeleteRunning(true);
    setDeleteFailure(null);
    try {
      if (deleting.kind === "ssl") {
        await writes.deleteCertificate(deleting.uuid);
        toast.show({ title: t("system.certificates.delete.done") });
      } else {
        await writes.deleteSshKey(deleting.uuid);
        toast.show({
          title: t("system.certificates.ssh.deleteDialog.done"),
        });
      }
      setDeleting(null);
    } catch (error) {
      setDeleteFailure({ error });
    } finally {
      setDeleteRunning(false);
    }
  };

  const deleteError: ReactNode =
    deleteFailure === null || deleting === null ? undefined : (
      <>
        {deleting.kind === "ssl"
          ? t("system.certificates.delete.failed")
          : t("system.certificates.ssh.deleteDialog.failed")}{" "}
        {isRpcError(deleteFailure.error) ? (
          <ServerMessage label={t("app.serverMessage")}>
            {deleteFailure.error.message}
          </ServerMessage>
        ) : null}
      </>
    );

  if (certificates.data === undefined) {
    return (
      <Page>
        <PageHeader title={title} about={t("system.certificates.about")}>
          {certificates.isError ? null : (
            <div aria-busy="true" className="flex flex-col gap-3">
              <Skeleton className="w-56" />
            </div>
          )}
        </PageHeader>
        <PageSection>
          {certificates.isError ? (
            <ReadFailed
              error={certificates.error}
              onRetry={() => void certificates.refetch()}
              retrying={certificates.isFetching}
            >
              {t("system.certificates.ssl.loadFailed")}
            </ReadFailed>
          ) : (
            <RowsLoading label={t("system.certificates.loading")} />
          )}
        </PageSection>
      </Page>
    );
  }

  const answer = certificatesAnswer(certificates.data.data, now);
  const word =
    answer.status === "unknown"
      ? t("system.certificates.answer.none")
      : answer.expired > 0
        ? t("system.certificates.answer.expired", { count: answer.expired })
        : answer.soon > 0
          ? t("system.certificates.answer.soon", { count: answer.soon })
          : t("system.certificates.answer.ok");
  const counts =
    keys.data === undefined
      ? t("system.certificates.answer.certificates", {
          count: certificates.data.data.length,
        })
      : t("system.certificates.answer.both", {
          certificates: t("system.certificates.answer.certificates", {
            count: certificates.data.data.length,
          }),
          keys: t("system.certificates.answer.keys", {
            count: keys.data.data.length,
          }),
        });

  return (
    <Page>
      <PageHeader
        title={title}
        about={t("system.certificates.about")}
        aside={
          <FlowPicture
            steps={[
              {
                id: "browser",
                icon: <AppWindow />,
                name: t("system.certificates.picture.browser"),
              },
              {
                id: "nas",
                icon: <Icon name="nas" size={24} motion="none" />,
                name: nasName,
                current: true,
              },
              {
                id: "other",
                icon: <Monitor />,
                name: t("system.certificates.picture.other"),
              },
            ]}
            joins={[
              <span key="https" className="inline-flex items-center gap-1">
                <LockKeyhole aria-hidden="true" className="size-3.5" />
                {t("system.certificates.picture.https")}
              </span>,
              <span key="ssh" className="inline-flex items-center gap-1">
                <KeyRound aria-hidden="true" className="size-3.5" />
                {t("system.certificates.picture.ssh")}
              </span>,
            ]}
            size="compact"
            label={t("system.certificates.picture.label", { nas: nasName })}
          />
        }
      >
        <ServiceAnswer
          status={answer.status}
          word={word}
          pending={certificatesPending(memory, pendingList)}
        >
          {counts}
        </ServiceAnswer>
      </PageHeader>

      <PageSection>
        <div className="flex min-w-0 flex-col gap-group">
          <PageTabs aria-label={t("system.certificates.tabs")}>
            {(["ssl", "ssh"] as const).map((each) => (
              <PageTab
                key={each}
                current={each === tab}
                render={<button type="button" onClick={() => setTab(each)} />}
              >
                {t(`system.certificates.tab.${each}`)}
              </PageTab>
            ))}
          </PageTabs>

          {tab === "ssl" ? (
            <div className="flex flex-col items-start gap-4">
              <Actions
                create={t("system.certificates.ssl.create")}
                import={t("system.certificates.ssl.import")}
                empty={sslRows.length === 0}
                onCreate={() => setCreating(true)}
                onImport={() => setImporting(true)}
              />
              {sslRows.length === 0 ? (
                <p className="max-w-prose text-muted-foreground">
                  {t("system.certificates.ssl.none")}
                </p>
              ) : (
                <div className="w-full">
                  <TlsCertificatesList
                    rows={sslRows}
                    now={now}
                    onOpen={setDetails}
                    onDelete={(row) => {
                      setDeleteFailure(null);
                      setDeleting({
                        kind: "ssl",
                        uuid: row.certificate.uuid,
                        name: row.name,
                      });
                    }}
                  />
                </div>
              )}
            </div>
          ) : (
            <div className="flex flex-col items-start gap-4">
              <Actions
                create={t("system.certificates.ssh.create")}
                import={t("system.certificates.ssh.import")}
                empty={keys.data !== undefined && sshRows.length === 0}
                onCreate={() => setSshTarget({ mode: "create" })}
                onImport={() => setSshTarget({ mode: "import" })}
              />
              {keys.data === undefined && keys.isError ? (
                <ReadFailed
                  error={keys.error}
                  onRetry={() => void keys.refetch()}
                  retrying={keys.isFetching}
                >
                  {t("system.certificates.ssh.loadFailed")}
                </ReadFailed>
              ) : keys.data === undefined ? (
                <RowsLoading label={t("system.certificates.loading")} />
              ) : sshRows.length === 0 ? (
                <p className="max-w-prose text-muted-foreground">
                  {t("system.certificates.ssh.none")}
                </p>
              ) : (
                <div className="w-full">
                  <NasSshKeysList
                    rows={sshRows}
                    onOpen={(row) =>
                      setSshTarget({
                        mode: "tags",
                        key: row.key,
                        name: row.name,
                      })
                    }
                    onDelete={(row) => {
                      setDeleteFailure(null);
                      setDeleting({
                        kind: "ssh",
                        uuid: row.key.uuid,
                        name: row.name,
                      });
                    }}
                  />
                </div>
              )}
            </div>
          )}
        </div>
      </PageSection>

      <footer className="text-sm text-muted-foreground">
        <ExternalLink
          href={
            tab === "ssl" ? CLASSIC.sslCertificates : CLASSIC.sshCertificates
          }
          newTabLabel={t("app.newTab")}
        >
          {t("system.certificates.classicLink")}
        </ExternalLink>
      </footer>

      <CertificateCreateDialog
        open={creating}
        hostname={info.data?.hostname ?? ""}
        onClose={() => setCreating(false)}
      />
      <CertificateImportDialog
        open={importing}
        onClose={() => setImporting(false)}
      />
      <CertificateDetailsDialog
        certificate={details?.certificate ?? null}
        name={details?.name ?? ""}
        pending={certificatesWait}
        onClose={() => setDetails(null)}
      />
      <SshKeyDialog target={sshTarget} onClose={() => setSshTarget(null)} />

      <TypeToConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => {
          if (!open && !deleteRunning) {
            setDeleting(null);
          }
        }}
        title={
          deleting === null
            ? ""
            : deleting.kind === "ssl"
              ? t("system.certificates.delete.title", { name: deleting.name })
              : t("system.certificates.ssh.deleteDialog.title", {
                  name: deleting.name,
                })
        }
        description={
          deleting?.kind === "ssh"
            ? t("system.certificates.ssh.deleteDialog.text")
            : t("system.certificates.delete.text")
        }
        confirmText={deleting?.name ?? ""}
        prompt={t("system.certificates.delete.typed", {
          text: deleting?.name ?? "",
        })}
        confirmLabel={
          deleting?.kind === "ssh"
            ? t("system.certificates.ssh.deleteDialog.confirm")
            : t("system.certificates.delete.confirm")
        }
        cancelLabel={t("system.certificates.delete.cancel")}
        pending={deleteRunning}
        error={deleteError}
        onConfirm={() => void confirmDelete()}
      />
    </Page>
  );
}

/** Create and Import. Create is the accent only while the list is empty: then it is the next step. */
function Actions({
  create,
  import: importLabel,
  empty,
  onCreate,
  onImport,
}: {
  create: string;
  import: string;
  empty: boolean;
  onCreate: () => void;
  onImport: () => void;
}) {
  return (
    <div className="flex flex-wrap gap-3">
      <Button variant={empty ? "primary" : "neutral"} onClick={onCreate}>
        {create}
      </Button>
      <Button variant="neutral" onClick={onImport}>
        {importLabel}
      </Button>
    </div>
  );
}

function RowsLoading({ label }: { label: string }) {
  return (
    <div aria-busy="true" className="flex w-full max-w-4xl flex-col gap-3">
      <p role="status" className="sr-only">
        {label}
      </p>
      {[0, 1, 2].map((i) => (
        <Skeleton key={i} shape="block" className="h-14 w-full" />
      ))}
    </div>
  );
}
