// SPDX-License-Identifier: GPL-3.0-or-later
// How many programs and ports the dashboard's "what uses it now" lists show (owner, 2026-12-30: "top 3
// might not be enough, can this value be configurable?"). A non-sensitive preference like the
// density, the only kind of thing browser storage may hold (UI-13): it stores one number and nothing
// else.
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import {
  BUSIEST_COUNT,
  BUSIEST_COUNTS,
  type BusiestCount,
} from "../dashboard/busiest.ts";

export const BUSIEST_COUNT_STORAGE_KEY = "atrium-ui.busiest-count";

export const isBusiestCount = (value: unknown): value is BusiestCount =>
  typeof value === "number" &&
  (BUSIEST_COUNTS as readonly number[]).includes(value);

interface BusiestCountState {
  count: BusiestCount;
  setCount: (count: BusiestCount) => void;
}

export const useBusiestCountStore = create<BusiestCountState>()(
  persist(
    (set) => ({
      count: BUSIEST_COUNT,
      setCount: (count) => set({ count }),
    }),
    {
      name: BUSIEST_COUNT_STORAGE_KEY,
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ count: state.count }),
      // Whatever is stored is checked: anything but one of the offered numbers is ignored.
      merge: (stored, current) => {
        const count = (stored as { count?: unknown } | undefined)?.count;
        return isBusiestCount(count) ? { ...current, count } : current;
      },
    },
  ),
);
