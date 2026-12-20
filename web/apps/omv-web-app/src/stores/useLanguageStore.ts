// SPDX-License-Identifier: GPL-3.0-or-later
// The interface language (owner, 2026-12-20: the sign-in card has a language choice). A non-sensitive
// preference like the theme, which UI-13 names: one language code and nothing else. Only the
// languages the app carries a catalogue for can be chosen (src/locales); today that is English.
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export const LANGUAGES = ["en"] as const;
export type Language = (typeof LANGUAGES)[number];

export const LANGUAGE_STORAGE_KEY = "atrium-ui.language";

export const isLanguage = (value: unknown): value is Language =>
  typeof value === "string" && (LANGUAGES as readonly string[]).includes(value);

/** A language's name in that language ("English", "Deutsch"), as the browser knows it. */
export function languageName(language: Language): string {
  return (
    new Intl.DisplayNames([language], { type: "language" }).of(language) ??
    language
  );
}

interface LanguageState {
  language: Language;
  setLanguage: (language: Language) => void;
}

export const useLanguageStore = create<LanguageState>()(
  persist(
    (set) => ({
      language: "en",
      setLanguage: (language) => set({ language }),
    }),
    {
      name: LANGUAGE_STORAGE_KEY,
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ language: state.language }),
      // Whatever is stored is checked: anything but a language the app carries is ignored.
      merge: (stored, current) => {
        const language = (stored as { language?: unknown } | undefined)
          ?.language;
        return isLanguage(language) ? { ...current, language } : current;
      },
    },
  ),
);
