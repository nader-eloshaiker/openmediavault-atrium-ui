// SPDX-License-Identifier: GPL-3.0-or-later
// The language preference: one language code and nothing else (UI-13), checked when read back, and
// the interface follows it at once.
import { afterEach, describe, expect, it } from "vitest";
import { i18n } from "../services/i18n/index.ts";
import { clearStorage, storageSnapshot } from "./storageSnapshot.ts";
import {
  LANGUAGE_STORAGE_KEY,
  languageName,
  useLanguageStore,
} from "./useLanguageStore.ts";

afterEach(() => {
  useLanguageStore.setState({ language: "en" });
  clearStorage();
});

describe("useLanguageStore", () => {
  it("stores the one code, and nothing else", () => {
    useLanguageStore.getState().setLanguage("en");
    const { local, session } = storageSnapshot();
    expect(Object.keys(local)).toEqual([LANGUAGE_STORAGE_KEY]);
    expect(JSON.parse(local[LANGUAGE_STORAGE_KEY] ?? "")).toEqual({
      state: { language: "en" },
      version: 1,
    });
    expect(session).toEqual({});
  });

  it("ignores a language the app does not carry when read back", async () => {
    const storage = useLanguageStore.persist.getOptions().storage;
    await storage?.setItem(LANGUAGE_STORAGE_KEY, {
      state: { language: "xx" as "en" },
      version: 1,
    });
    await useLanguageStore.persist.rehydrate();
    expect(useLanguageStore.getState().language).toBe("en");
  });

  it("names each language in itself, and the page speaks it", () => {
    expect(languageName("en")).toBe("English");
    expect(i18n.language).toBe("en");
    expect(document.documentElement.lang).toBe("en");
  });
});
