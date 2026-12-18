// SPDX-License-Identifier: GPL-3.0-or-later
// How the NAS tells the reader about a failing disk (phase 5 disks design 4.4, the Email row; 7.3 E):
// whether email is set up, with the links to set it up and to the notification events on the
// Notifications page. The address is the reply's, rendered as text.
import type { EmailNotificationSettings } from "@atrium-ui/react-api-omv/generated";
import { Skeleton } from "@atrium-ui/react-ui-components";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { emailSetUp } from "../../disks/smartSettingsForm.ts";
import { routerLinkClass } from "../../shell/linkClass.ts";
import { Slotted } from "../atoms/Slotted.tsx";

export interface SmartEmailLineProps {
  /** EmailNotification.get's reply, once read. */
  email: EmailNotificationSettings | undefined;
  /** The read failed: say so, and keep the classic link. */
  failed: boolean;
}

export function SmartEmailLine({ email, failed }: SmartEmailLineProps) {
  const { t } = useTranslation();
  const emailLink = (
    <Link to="/system/notification" className={routerLinkClass}>
      {t("smart.overview.emailLink")}
    </Link>
  );
  if (failed) {
    return (
      <div className="flex flex-col gap-1">
        <p>{t("smart.overview.emailFailed")}</p>
        <p>{emailLink}</p>
      </div>
    );
  }
  if (email === undefined) {
    return <Skeleton className="w-64" />;
  }
  return (
    <div className="flex flex-col gap-1">
      <p>
        {emailSetUp(email) ? (
          <Slotted
            sentence={(tokens) => t("smart.overview.emailOn", tokens)}
            values={{ address: email.primaryemail.trim() }}
          />
        ) : (
          t("smart.overview.emailOff")
        )}
      </p>
      <p>{emailLink}</p>
      <p className="text-sm text-muted-foreground">
        {t("smart.overview.eventsNote")}{" "}
        <Link
          to="/system/notification"
          hash="events"
          className={routerLinkClass}
        >
          {t("smart.overview.eventsLink")}
        </Link>
      </p>
    </div>
  );
}
