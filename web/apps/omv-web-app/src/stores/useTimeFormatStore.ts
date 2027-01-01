// SPDX-License-Identifier: GPL-3.0-or-later
// The time format (GitHub #222: a 24-hour clock while the interface is in English): Automatic takes
// the browser's region, or the owner picks 24-hour or 12-hour. A non-sensitive preference like the
// theme, the only kind of thing browser storage may hold (UI-13): one word and nothing else.
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export const TIME_FORMATS = ["auto", "h24", "h12"] as const;
export type TimeFormat = (typeof TIME_FORMATS)[number];

export const TIME_FORMAT_STORAGE_KEY = "atrium-ui.time-format";

export const isTimeFormat = (value: unknown): value is TimeFormat =>
  typeof value === "string" &&
  (TIME_FORMATS as readonly string[]).includes(value);

interface TimeFormatState {
  timeFormat: TimeFormat;
  setTimeFormat: (timeFormat: TimeFormat) => void;
}

export const useTimeFormatStore = create<TimeFormatState>()(
  persist(
    (set) => ({
      timeFormat: "auto",
      setTimeFormat: (timeFormat) => set({ timeFormat }),
    }),
    {
      name: TIME_FORMAT_STORAGE_KEY,
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ timeFormat: state.timeFormat }),
      // Whatever is stored is checked: anything but one of the three words is ignored.
      merge: (stored, current) => {
        const timeFormat = (stored as { timeFormat?: unknown } | undefined)
          ?.timeFormat;
        return isTimeFormat(timeFormat) ? { ...current, timeFormat } : current;
      },
    },
  ),
);
