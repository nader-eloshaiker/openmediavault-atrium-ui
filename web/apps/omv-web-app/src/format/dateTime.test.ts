// SPDX-License-Identifier: GPL-3.0-or-later
// The one date and time formatter (GitHub #222): the words in the interface language, the clock as
// the time format preference says, Automatic taking the browser's region.
import { afterEach, describe, expect, it, vi } from "vitest";
import { useTimeFormatStore } from "../stores/useTimeFormatStore.ts";
import { formatDateTime, formatLocale, twelveHour } from "./dateTime.ts";

const plain = (text: string) => text.replace(/[\u202f\u00a0]/gu, " ");
const afternoon = new Date(2024, 0, 1, 15, 5);
const browser = (languages: string[]) =>
  vi.spyOn(navigator, "languages", "get").mockReturnValue(languages);

afterEach(() => {
  vi.restoreAllMocks();
  useTimeFormatStore.setState({ timeFormat: "auto" });
});

describe("dateTimeFormat", () => {
  it("shows 24 hours when chosen, even for a US browser", () => {
    browser(["en-US"]);
    useTimeFormatStore.setState({ timeFormat: "h24" });
    expect(
      formatDateTime(afternoon, { hour: "2-digit", minute: "2-digit" }),
    ).toBe("15:05");
    expect(formatDateTime(afternoon, { timeStyle: "short" })).toBe("15:05");
  });

  it("shows 12 hours when chosen, with no leading zero", () => {
    browser(["en-GB"]);
    useTimeFormatStore.setState({ timeFormat: "h12" });
    expect(
      plain(formatDateTime(afternoon, { hour: "2-digit", minute: "2-digit" })),
    ).toMatch(/^3:05 pm$/iu);
  });

  it("takes the browser region's clock on Automatic, in the interface language", () => {
    browser(["fr-FR"]);
    expect(twelveHour()).toBe(false);
    expect(formatLocale("en")).toBe("en");
    expect(
      formatDateTime(afternoon, { hour: "2-digit", minute: "2-digit" }),
    ).toBe("15:05");
    browser(["en-US"]);
    expect(twelveHour()).toBe(true);
  });

  it("uses the browser's own English, so a British browser reads dates its way", () => {
    browser(["en-GB", "en"]);
    expect(formatLocale("en")).toBe("en-GB");
    expect(formatDateTime(afternoon, { dateStyle: "short" })).toBe(
      "01/01/2024",
    );
  });

  it("leaves options with no hour as they are", () => {
    browser(["en-US"]);
    useTimeFormatStore.setState({ timeFormat: "h24" });
    expect(formatDateTime(afternoon, { weekday: "long" })).toBe("Monday");
  });
});
