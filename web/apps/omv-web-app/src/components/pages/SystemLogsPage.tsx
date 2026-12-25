// SPDX-License-Identifier: GPL-3.0-or-later
// Diagnostics > System logs (phase 5 design 2), for administrators: what the NAS has recorded, and
// whether the system log is also sent to another computer (remote logging, slice 23). Downloading
// and clearing a log stay in the classic interface (owner). A normal user who types the address gets
// the "only administrators" page, and nothing is called first (UI-4).
import { Page, PageHeader, PageSection } from "@atrium-ui/react-ui-components";
import { useTranslation } from "react-i18next";
import { useSession } from "../../session/sessionContext.ts";
import { PageTitle } from "../atoms/PageTitle.tsx";
import { LogViewer } from "../organisms/LogViewer.tsx";
import { RemoteLoggingSection } from "../organisms/RemoteLoggingSection.tsx";
import { AdminOnlyPage } from "./AdminOnlyPage.tsx";

export function SystemLogsPage() {
  const { t } = useTranslation();
  const session = useSession();
  if (session.status !== "signedIn") {
    return null;
  }
  if (session.role !== "admin") {
    return <AdminOnlyPage title={t("logs.title")} />;
  }
  return (
    <Page>
      <PageHeader
        title={<PageTitle>{t("logs.title")}</PageTitle>}
        subtitle={t("logs.intro")}
      />
      <PageSection>
        <LogViewer />
      </PageSection>
      <RemoteLoggingSection />
      <footer className="text-sm text-muted-foreground">
        <p>{t("logs.classicNote")}</p>
      </footer>
    </Page>
  );
}
