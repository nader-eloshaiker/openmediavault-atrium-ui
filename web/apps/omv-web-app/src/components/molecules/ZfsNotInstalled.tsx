// SPDX-License-Identifier: GPL-3.0-or-later
// What every ZFS address shows when the ZFS plugin is not installed (phase 5 ZFS design 0.11;
// redesign-zfs 2): the empty state's picture greyed, the words that say what is missing and where to
// install it, and the way to the Plugins page. No other call is made and no pool or file system is
// resolved.
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { routerLinkClass } from "../../shell/linkClass.ts";
import { ZfsGhostPicture } from "./ZfsGhostPicture.tsx";

export function ZfsNotInstalled() {
  const { t } = useTranslation();
  return (
    <div className="flex flex-wrap items-center gap-x-12 gap-y-group py-2">
      <ZfsGhostPicture muted />
      <div className="flex max-w-[34rem] flex-[1_1_18rem] flex-col items-start gap-pair">
        <p className="text-section text-foreground">
          {t("zfs.notInstalled.title")}
        </p>
        <p>{t("zfs.notInstalled.body")}</p>
        <p className="mt-pair">
          <Link to="/system/plugins" className={routerLinkClass}>
            {t("zfs.notInstalled.link")}
          </Link>
        </p>
      </div>
    </div>
  );
}
