// SPDX-License-Identifier: GPL-3.0-or-later
// The top bar's one way to the classic interface (slice 10): the page the reader is on, in a new tab,
// always beside the account menu. Under 640px the bar hides it and the account menu offers it.
import { TopBarClassicLink } from "@atrium-ui/react-ui-components";
import { useTranslation } from "react-i18next";
import { useClassicPage } from "../../hooks/useClassicPage.ts";

export function ClassicPageLink() {
  const { t } = useTranslation();
  const { href, thisPage } = useClassicPage();
  return (
    <TopBarClassicLink
      href={href}
      word={t("classic.word")}
      label={`${t(thisPage ? "classic.thisPage" : "classic.startPage")} ${t("app.newTab")}`}
      hint={t(thisPage ? "classic.thisPageHint" : "classic.startPageHint")}
    />
  );
}
