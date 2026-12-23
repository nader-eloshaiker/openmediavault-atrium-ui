// SPDX-License-Identifier: GPL-3.0-or-later
// The guidance preferences every screen sits in (rethink decisions 3 and 8): "Animations" for the
// library's motion (MotionProvider, and the reduced tokens on <html> so every transition reads them),
// "Show tips" with this browser's first-time flags (TipsProvider), and "Show help" for the notes of a
// page with no room for its help margin (HelpPreferenceProvider). All come from the preference stores
// (UI-13); the library reads no store itself.
import {
  applyReducedMotion,
  HelpPreferenceProvider,
  MotionProvider,
  TipsProvider,
} from "@atrium-ui/react-ui-components";
import { useEffect, type ReactNode } from "react";
import { useMotionPreference } from "../hooks/useMotionPreference.ts";
import { useTipsPreference } from "../hooks/useTipsPreference.ts";
import { followHelpInOtherTabs, useHelpStore } from "../stores/useHelpStore.ts";

export function PreferenceProviders({ children }: { children: ReactNode }) {
  const reduced = useMotionPreference();
  const tips = useTipsPreference();
  const showHelp = useHelpStore((s) => s.show);
  const setShowHelp = useHelpStore((s) => s.setShow);
  useEffect(() => {
    applyReducedMotion(document.documentElement, reduced);
  }, [reduced]);
  useEffect(followHelpInOtherTabs, []);
  return (
    <MotionProvider reduced={reduced}>
      <TipsProvider {...tips}>
        <HelpPreferenceProvider shown={showHelp} onShownChange={setShowHelp}>
          {children}
        </HelpPreferenceProvider>
      </TipsProvider>
    </MotionProvider>
  );
}
