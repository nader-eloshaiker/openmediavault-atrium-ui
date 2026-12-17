// SPDX-License-Identifier: GPL-3.0-or-later
// What every RAID address shows when the RAID plugin is not installed (phase 5 RAID design 0.10;
// redesign-raid 2): the empty state's picture greyed, the words that say what is missing and where to
// install it, and the way to the Plugins page. No other call is made and no array is resolved.
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { routerLinkClass } from "../../shell/linkClass.ts";
import { RaidGhostPicture } from "./RaidGhostPicture.tsx";

export function RaidNotInstalled() {
  const { t } = useTranslation();
  return (
    <div className="flex flex-wrap items-center gap-x-12 gap-y-group py-2">
      <RaidGhostPicture muted />
      <div className="flex max-w-[34rem] flex-[1_1_18rem] flex-col items-start gap-pair">
        <p className="text-section text-foreground">
          {t("raid.notInstalled.title")}
        </p>
        <p>{t("raid.notInstalled.body")}</p>
        <p className="mt-pair">
          <Link to="/system/plugins" className={routerLinkClass}>
            {t("raid.notInstalled.link")}
          </Link>
        </p>
      </div>
    </div>
  );
}
