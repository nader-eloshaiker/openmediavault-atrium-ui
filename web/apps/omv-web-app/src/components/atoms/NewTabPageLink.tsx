// SPDX-License-Identifier: GPL-3.0-or-later
// A link in running text to one of this interface's own pages, opened in a new tab so a form in
// progress here stays as it is. It looks and reads like the library's ExternalLink: the new-tab mark
// for the eye and "(opens in a new tab)" for assistive technology. The route is a literal (UI-3).
import { Link } from "@tanstack/react-router";
import { ExternalLink as ExternalMark } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

export function NewTabPageLink({
  to,
  children,
}: {
  to: "/network/general" | "/system/certificate" | "/system/workbench";
  children: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <Link
      to={to}
      target="_blank"
      rel="noopener noreferrer"
      className="rounded-sm text-link underline underline-offset-2 hover:no-underline"
    >
      {children}
      <ExternalMark
        aria-hidden="true"
        className="ms-1 inline size-3.5 align-[-0.125em]"
      />
      <span className="sr-only">{t("app.newTab")}</span>
    </Link>
  );
}
