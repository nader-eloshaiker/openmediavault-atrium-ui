// SPDX-License-Identifier: GPL-3.0-or-later
// The interface language, chosen from a menu (owner, 2026-12-20): a button that names the language in
// use, under the sign-in card and in the user menu's place for preferences. Each language is named in
// itself, so a reader finds their own whatever language the page is in.
import {
  Button,
  Menu,
  MenuContent,
  MenuGroup,
  MenuGroupLabel,
  MenuRadioGroup,
  MenuRadioItem,
  MenuTrigger,
} from "@atrium-ui/react-ui-components";
import { ChevronDown, Languages } from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  isLanguage,
  languageName,
  LANGUAGES,
  useLanguageStore,
} from "../../stores/useLanguageStore.ts";

export function LanguageMenu({ className }: { className?: string }) {
  const { t } = useTranslation();
  const language = useLanguageStore((s) => s.language);
  const setLanguage = useLanguageStore((s) => s.setLanguage);
  return (
    <Menu>
      <MenuTrigger
        render={
          <Button
            variant="neutral"
            size="md"
            className={className}
            aria-label={`${t("language.label")}: ${languageName(language)}`}
          />
        }
      >
        <Languages aria-hidden="true" />
        {languageName(language)}
        <ChevronDown aria-hidden="true" className="text-muted-foreground" />
      </MenuTrigger>
      <MenuContent align="end">
        <MenuGroup>
          <MenuGroupLabel>{t("language.label")}</MenuGroupLabel>
          <MenuRadioGroup
            value={language}
            onValueChange={(value) => {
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
        </MenuGroup>
      </MenuContent>
    </Menu>
  );
}
