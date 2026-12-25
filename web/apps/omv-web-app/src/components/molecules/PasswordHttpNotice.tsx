// SPDX-License-Identifier: GPL-3.0-or-later
// The line under a password field on a connection that is not encrypted (phase 5 users design 0.7,
// D9), beside UI-12's page notice: it says the password can be read on the network, with the link to
// the Web interface page, where HTTPS is turned on, in a new tab so the form in progress stays. The
// caller shows it only when the connection is not encrypted.
import { useTranslation } from "react-i18next";
import { NewTabPageLink } from "../atoms/NewTabPageLink.tsx";

export function PasswordHttpNotice() {
  const { t } = useTranslation();
  return (
    <>
      {t("password.notEncrypted")}{" "}
      <NewTabPageLink to="/system/workbench">
        {t("password.notEncryptedLink")}
      </NewTabPageLink>
    </>
  );
}
