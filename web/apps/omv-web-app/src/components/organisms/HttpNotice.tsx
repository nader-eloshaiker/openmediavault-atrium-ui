// SPDX-License-Identifier: GPL-3.0-or-later
// UI-12: on a page not served over HTTPS, a persistent notice says the connection is not encrypted.
// An administrator gets a fixed link to OMV's HTTPS setting on the Web interface page; a normal user
// is told who can change it.
import type { Role } from "@atrium-ui/react-api-omv/generated";
import { NoticeBanner } from "@atrium-ui/react-ui-components";
import { Link } from "@tanstack/react-router";
import { LockOpen } from "lucide-react";
import { useTranslation } from "react-i18next";
import { routerLinkClass } from "../../shell/linkClass.ts";

export function HttpNotice({ role }: { role: Role }) {
  const { t } = useTranslation();
  if (window.location.protocol === "https:") {
    return null;
  }
  return (
    <NoticeBanner
      label={t("httpNotice.label")}
      tone="warning"
      title={t("httpNotice.title")}
      icon={<LockOpen />}
      action={
        role === "admin" ? (
          <Link to="/system/workbench" className={routerLinkClass}>
            {t("httpNotice.adminLink")}
          </Link>
        ) : undefined
      }
    >
      {t("httpNotice.body")}
      {role === "admin" ? null : ` ${t("httpNotice.userBody")}`}
    </NoticeBanner>
  );
}
