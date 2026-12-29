// SPDX-License-Identifier: GPL-3.0-or-later
// i18next with the English catalogue bundled, so the first paint is already in words and nothing is
// fetched (UI-7). Every user-facing string comes from src/locales; keys are typed (i18next.d.ts).
// Interpolated values are rendered by React as text (UI-2), so i18next does not escape them again.
import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import common from "../../locales/en/common.json";
import { LANGUAGES, useLanguageStore } from "../../stores/useLanguageStore.ts";

export const defaultNS = "common";
export const resources = { en: { common } } as const;

void i18n.use(initReactI18next).init({
  lng: useLanguageStore.getState().language,
  fallbackLng: "en",
  supportedLngs: [...LANGUAGES],
  ns: [defaultNS],
  defaultNS,
  resources,
  initAsync: false,
  interpolation: { escapeValue: false },
  returnNull: false,
  // Some strings are empty on purpose (a term that needs no gloss). i18next 27 made `false` the
  // default, which shows the key in their place.
  returnEmptyString: true,
});

// The language preference (useLanguageStore) is the language: a change applies at once, and the
// page's own `lang` follows it, so a screen reader reads it in the right voice.
const applyLanguage = (language: string) => {
  void i18n.changeLanguage(language);
  document.documentElement.lang = language;
};
applyLanguage(useLanguageStore.getState().language);
useLanguageStore.subscribe((state, previous) => {
  if (state.language !== previous.language) {
    applyLanguage(state.language);
  }
});

export { i18n };
