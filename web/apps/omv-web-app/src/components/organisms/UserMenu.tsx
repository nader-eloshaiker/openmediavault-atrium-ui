// SPDX-License-Identifier: GPL-3.0-or-later
// The user menu: who is signed in, the appearance preference (UI-13: a preference only), About, and
// Sign out. On a phone, where the top bar has no room for "Classic", it also opens this page in the
// classic interface (hooks/useClassicPage.ts).
import {
  Button,
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  IconButton,
  Menu,
  MenuContent,
  MenuGroup,
  MenuGroupLabel,
  MenuItem,
  MenuLinkItem,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuSubmenu,
  MenuSubmenuContent,
  MenuSubmenuTrigger,
  MenuTrigger,
  ServerMessage,
} from "@atrium-ui/react-ui-components";
import { useNavigate } from "@tanstack/react-router";
import { ExternalLink as ExternalIcon, UserRound } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useClassicPage } from "../../hooks/useClassicPage.ts";
import { PHONE_QUERY, useMediaQuery } from "../../hooks/useMediaQuery.ts";
import { useSession } from "../../session/sessionContext.ts";
import { useSignOut } from "../../session/useSignOut.ts";
import { askShowAround } from "../../shell/showAround.ts";
import {
  isLanguage,
  languageName,
  LANGUAGES,
  useLanguageStore,
} from "../../stores/useLanguageStore.ts";
import {
  isThemePreference,
  THEME_PREFERENCES,
  useThemeStore,
} from "../../stores/useThemeStore.ts";

export function UserMenu({ username }: { username: string | null }) {
  const { t } = useTranslation();
  const session = useSession();
  const navigate = useNavigate();
  // "Show me around" replays the dashboard's first visit, which only an administrator's has.
  const admin = session.status === "signedIn" && session.role === "admin";
  const preference = useThemeStore((s) => s.preference);
  const setPreference = useThemeStore((s) => s.setPreference);
  const language = useLanguageStore((s) => s.language);
  const setLanguage = useLanguageStore((s) => s.setLanguage);
  const { signOut, failure } = useSignOut();
  const [failureShown, setFailureShown] = useState(false);
  // One place at each width: the top bar's control from 640px, this item under it.
  const phone = useMediaQuery(PHONE_QUERY);
  const classic = useClassicPage();

  return (
    <>
      <Menu>
        <MenuTrigger
          render={
            <IconButton
              label={
                username === null
                  ? t("user.menuNoName")
                  : t("user.menu", { name: username })
              }
              icon={<UserRound />}
              variant="plain"
            />
          }
        />
        <MenuContent align="end">
          <MenuGroup>
            <MenuGroupLabel>
              {username === null
                ? t("user.signedIn")
                : t("user.signedInAs", { name: username })}
            </MenuGroupLabel>
          </MenuGroup>
          <MenuSeparator />
          <MenuGroup>
            <MenuGroupLabel>{t("theme.label")}</MenuGroupLabel>
            <MenuRadioGroup
              value={preference}
              onValueChange={(value: unknown) => {
                if (isThemePreference(value)) {
                  setPreference(value);
                }
              }}
            >
              {THEME_PREFERENCES.map((value) => (
                <MenuRadioItem key={value} value={value}>
                  {t(`theme.${value}`)}
                </MenuRadioItem>
              ))}
            </MenuRadioGroup>
          </MenuGroup>
          <MenuSeparator />
          {/* The language is a selector: its row names the language in use and opens the list. */}
          <MenuSubmenu>
            <MenuSubmenuTrigger
              value={languageName(language)}
              aria-label={`${t("language.label")}: ${languageName(language)}`}
            >
              {t("language.label")}
            </MenuSubmenuTrigger>
            <MenuSubmenuContent>
              <MenuRadioGroup
                value={language}
                onValueChange={(value: unknown) => {
                  if (isLanguage(value)) {
                    setLanguage(value);
                  }
                }}
              >
                {LANGUAGES.map((code) => (
                  <MenuRadioItem key={code} value={code} lang={code}>
                    {languageName(code)}
                  </MenuRadioItem>
                ))}
              </MenuRadioGroup>
            </MenuSubmenuContent>
          </MenuSubmenu>
          <MenuSeparator />
          {admin ? (
            <MenuItem
              onClick={() => {
                // Asked first, so the dashboard plays it whether it is on screen or about to be.
                askShowAround();
                void navigate({ to: "/" });
              }}
            >
              {t("dashboard.facts.showAround")}
            </MenuItem>
          ) : null}
          {phone ? (
            <MenuLinkItem
              href={classic.href}
              target="_blank"
              rel="noopener noreferrer"
            >
              {t(
                classic.thisPage
                  ? "classic.thisPageHint"
                  : "classic.startPageHint",
              )}
              <ExternalIcon aria-hidden="true" />
              <span className="sr-only">{t("app.newTab")}</span>
            </MenuLinkItem>
          ) : null}
          <MenuItem onClick={() => void navigate({ to: "/about" })}>
            {t("user.about")}
          </MenuItem>
          <MenuSeparator />
          <MenuItem
            onClick={() => {
              setFailureShown(true);
              void signOut();
            }}
          >
            {t("user.signOut")}
          </MenuItem>
        </MenuContent>
      </Menu>
      <Dialog
        open={failure !== null && failureShown}
        onOpenChange={(open) => !open && setFailureShown(false)}
      >
        <DialogContent role="alertdialog">
          <DialogHeader>
            <DialogTitle>{t("signOut.failedTitle")}</DialogTitle>
          </DialogHeader>
          <p>{t("signOut.failedBody")}</p>
          {failure?.message ? (
            <ServerMessage label={t("app.serverMessage")}>
              {failure.message}
            </ServerMessage>
          ) : null}
          <DialogFooter>
            <DialogClose render={<Button variant="neutral" />}>
              {t("tasks.close")}
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
