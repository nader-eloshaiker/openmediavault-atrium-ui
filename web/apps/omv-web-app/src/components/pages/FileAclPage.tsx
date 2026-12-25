// SPDX-License-Identifier: GPL-3.0-or-later
// A shared folder's file permissions (slice 23), for administrators: the owner, the group, their and
// everyone else's permissions and the entries of named users and groups, on the disk (POSIX ACL),
// read with ShareMgmt.getFileACL and saved with setFileACL as a background task. Its own page under
// the folder's, because its save is not the folder page's: it takes effect at once, through one
// confirmation and the task's output, with no pending change.
//
// `address` is the folder's UUID from the route, already checked against the pattern (null when it
// failed): a null address makes no call (UI-4). Otherwise the page finds the row in ShareMgmt.getList
// with an exact match and reads the file permissions of that row's UUID only. A folder on a file
// system that is not mounted or is missing cannot be read, and one on a file system without POSIX
// ACLs cannot take entries (the stock interface offers nothing there either): the page says so and
// reads nothing more. A normal user gets the "only administrators" page, and nothing is called first.
import type { SharedFolder } from "@atrium-ui/react-api-omv/generated";
import {
  BreadcrumbItem,
  Breadcrumbs,
  EmptyState,
  Page,
  PageHeader,
  PageSection,
  Skeleton,
} from "@atrium-ui/react-ui-components";
import { Link, useParams } from "@tanstack/react-router";
import { Trans, useTranslation } from "react-i18next";
import { inertBidi } from "../../format/isolate.ts";
import {
  useShareFileSystems,
  useSharedFoldersAll,
  useSharesSystem,
} from "../../hooks/useSharesReads.ts";
import { useSession } from "../../session/sessionContext.ts";
import { folderFs, folderState } from "../../sharedFolders/shareActions.ts";
import { routerLinkClass } from "../../shell/linkClass.ts";
import { FolderNameText } from "../atoms/FolderNameText.tsx";
import { IdentifierText } from "../atoms/IdentifierText.tsx";
import { PageTitle } from "../atoms/PageTitle.tsx";
import { FileAclSkeleton } from "../molecules/FileAclSkeleton.tsx";
import { ReadFailed } from "../molecules/ReadFailed.tsx";
import { FileAclEditor } from "../organisms/FileAclEditor.tsx";
import { AdminOnlyPage } from "./AdminOnlyPage.tsx";

export function FileAclRoutePage() {
  const { folder } = useParams({
    from: "/_signedIn/storage/shared-folders/$folder/permissions",
  });
  return <FileAclPage address={folder} />;
}

export function FileAclPage({ address }: { address: string | null }) {
  const { t } = useTranslation();
  const session = useSession();
  if (session.status !== "signedIn") {
    return null;
  }
  if (session.role !== "admin") {
    return <AdminOnlyPage title={t("fileAcl.title")} />;
  }
  // A value that failed the address pattern never reaches a call (UI-4).
  return address === null ? <NotFound /> : <Found address={address} />;
}

function Crumbs({ folder }: { folder?: SharedFolder }) {
  const { t } = useTranslation();
  return (
    <Breadcrumbs aria-label={t("app.breadcrumb")}>
      <BreadcrumbItem render={<Link to="/storage/shared-folders" />}>
        {t("sharedFolders.title")}
      </BreadcrumbItem>
      {folder === undefined ? null : (
        <BreadcrumbItem
          render={
            <Link
              to="/storage/shared-folders/$folder"
              params={{ folder: folder.uuid }}
            />
          }
        >
          <bdi dir="auto">{inertBidi(folder.name)}</bdi>
        </BreadcrumbItem>
      )}
      {folder === undefined ? null : (
        <BreadcrumbItem current>{t("fileAcl.title")}</BreadcrumbItem>
      )}
    </Breadcrumbs>
  );
}

function Header({ folder }: { folder?: SharedFolder }) {
  const { t } = useTranslation();
  return (
    <PageHeader
      before={<Crumbs folder={folder} />}
      title={
        folder === undefined ? (
          <PageTitle>{t("fileAcl.title")}</PageTitle>
        ) : (
          <PageTitle
            documentTitle={t("fileAcl.docTitle", {
              folder: inertBidi(folder.name),
            })}
          >
            {t("fileAcl.title")}
          </PageTitle>
        )
      }
      subtitle={
        folder === undefined || !folder.absdirpath ? undefined : (
          <p className="[overflow-wrap:anywhere]">
            <Trans
              i18nKey="fileAcl.path"
              components={{
                path: <IdentifierText value={inertBidi(folder.absdirpath)} />,
              }}
            />
          </p>
        )
      }
    >
      {folder === undefined ? null : (
        <p className="max-w-prose text-foreground">{t("fileAcl.lead")}</p>
      )}
    </PageHeader>
  );
}

function NotFound() {
  const { t } = useTranslation();
  return (
    <Page header={<Header />}>
      <PageSection>
        <EmptyState
          action={
            <Link to="/storage/shared-folders" className={routerLinkClass}>
              {t("sharedFolder.toList")}
            </Link>
          }
        >
          {t("sharedFolder.notFound")}
        </EmptyState>
      </PageSection>
    </Page>
  );
}

function Loading() {
  const { t } = useTranslation();
  return (
    <Page aria-busy="true">
      <p role="status" className="sr-only">
        {t("fileAcl.loading")}
      </p>
      <div aria-hidden="true" className="flex flex-col gap-pair">
        <Skeleton className="w-40" />
        <Skeleton shape="block" className="h-8 w-56" />
        <Skeleton className="w-80 max-w-full" />
        <Skeleton className="mt-4 h-5 w-[36rem] max-w-full" />
      </div>
      <FileAclSkeleton />
    </Page>
  );
}

function Found({ address }: { address: string }) {
  const { t } = useTranslation();
  const folders = useSharedFoldersAll();
  const fileSystems = useShareFileSystems();
  const system = useSharesSystem();

  if (folders.data === undefined) {
    if (folders.isError) {
      return (
        <Page header={<Header />}>
          <PageSection>
            <ReadFailed
              error={folders.error}
              retrying={folders.isFetching}
              onRetry={() => void folders.refetch()}
            >
              {t("fileAcl.foldersFailed")}
            </ReadFailed>
          </PageSection>
        </Page>
      );
    }
    return <Loading />;
  }
  const row = folders.data.data.find((f) => f.uuid === address);
  if (row === undefined) {
    return <NotFound />;
  }
  // Wait for the file systems, so a folder on one that is not mounted never starts a read.
  if (fileSystems.data === undefined && fileSystems.isPending) {
    return <Loading />;
  }
  const fs =
    fileSystems.data === undefined
      ? undefined
      : folderFs(row, fileSystems.data.data);
  const state = folderState(row, fs, system.pending ?? []);
  // A folder that is not there on the disk cannot be read; one on a file system without POSIX ACLs
  // cannot take entries.
  const blocked =
    state.pill === "critical"
      ? state.reason
      : row.mntent?.posixacl === false
        ? "noAcl"
        : null;

  if (blocked !== null) {
    const toFolder = (
      <Link
        to="/storage/shared-folders/$folder"
        params={{ folder: row.uuid }}
        className={routerLinkClass}
      >
        {t("fileAcl.toFolder", { folder: inertBidi(row.name) })}
      </Link>
    );
    const folderName = { folder: <FolderNameText value={row.name} /> };
    return (
      <Page header={<Header folder={row} />}>
        <PageSection>
          <EmptyState
            action={
              blocked === "fsNotMounted" || blocked === "fsMissing" ? (
                <Link to="/storage/filesystems" className={routerLinkClass}>
                  {t("fileAcl.toFileSystems")}
                </Link>
              ) : (
                toFolder
              )
            }
          >
            {blocked === "noAcl" ||
            blocked === "fsNotMounted" ||
            blocked === "fsMissing" ? (
              <Trans i18nKey={`fileAcl.${blocked}`} components={folderName} />
            ) : (
              <>
                <Trans i18nKey="fileAcl.cannotRead" components={folderName} />{" "}
                {t(`sharedFolders.reason.${blocked}`)}
              </>
            )}
          </EmptyState>
        </PageSection>
      </Page>
    );
  }
  return <FileAclEditor folder={row} header={<Header folder={row} />} />;
}
