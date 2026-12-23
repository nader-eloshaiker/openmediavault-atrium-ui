// SPDX-License-Identifier: GPL-3.0-or-later
// "Show help" (help margin pilot, proposal 4.4): whether the notes of a page stand under their owners
// where the page has no room for the help margin. One boolean, a non-sensitive preference like the
// theme, the only kind of thing browser storage may hold (UI-13). It holds across pages, reloads and
// tabs, so the reader never closes help again on each page.
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export const HELP_STORAGE_KEY = "atrium-ui.help";

interface HelpState {
  show: boolean;
  setShow: (show: boolean) => void;
}

export const useHelpStore = create<HelpState>()(
  persist(
    (set) => ({
      show: false,
      setShow: (show) => set({ show }),
    }),
    {
      name: HELP_STORAGE_KEY,
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ show: state.show }),
      // Whatever is stored is checked: help shows only when `true` was stored.
      merge: (stored, current) => ({
        ...current,
        show: (stored as { show?: unknown } | undefined)?.show === true,
      }),
    },
  ),
);

/** Another tab changed the choice: read it again, so two tabs stay the same. */
export function followHelpInOtherTabs(): () => void {
  const onStorage = (event: StorageEvent) => {
    if (event.key === HELP_STORAGE_KEY) {
      void useHelpStore.persist.rehydrate();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener("storage", onStorage);
  };
}
