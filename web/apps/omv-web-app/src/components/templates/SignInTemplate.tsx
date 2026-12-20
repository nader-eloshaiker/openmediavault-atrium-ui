// SPDX-License-Identifier: GPL-3.0-or-later
// The frame of the sign-in screens, after openmediavault's own sign-in (owner, 2026-12-19): a bar
// across the top with the product's mark and name in its middle, the notice band under it when there
// is one (UI-12's), and below them the opened hard disk beside the card. Under 1024px the picture
// stands above the card; on a phone it is a short band that gives way to a notice in the card, so the
// form stays in view. The disk's tracks carry on across the page behind both, and each key typed in
// the card moves its head to another track (owner, 2026-12-20). The platter's sheen lights the page
// under the tracks, the hub turns with Debian's swirl on it, and the disk's lid lies under it with
// openmediavault's label (owner, 2026-12-20: "modern gradient … NAS themed and playful"). A backdrop slot sits behind the picture and the card: the page gives it the
// rain. Slots only. The stored appearance preference applies here too; it is chosen in the user menu
// once signed in.
import {
  OpenDiskPicture,
  TopBar,
  TopBarBrand,
} from "@atrium-ui/react-ui-components";
import { type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";

export function SignInTemplate({
  notices,
  backdrop,
  children,
}: {
  /** Bands under the top bar, such as the unencrypted-connection notice. */
  notices?: ReactNode;
  /** Behind the picture and the card, filling the space under the bands: the rain. */
  backdrop?: ReactNode;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  // Every key typed in the card moves the disk's head to another track (OpenDiskPicture's `seek`).
  const [keys, setKeys] = useState(0);
  return (
    <div className="flex min-h-dvh flex-col bg-page">
      <TopBar
        align="center"
        brand={
          <TopBarBrand
            layout="panel"
            productName={t("app.name")}
            render={<div />}
          />
        }
      />
      {notices}
      <main className="group/sign-in relative isolate flex flex-1 overflow-clip items-center justify-center px-4 py-6 sm:px-6 sm:py-10">
        {backdrop}
        <div className="grid w-full max-w-5xl items-center justify-items-center gap-6 sm:gap-8 lg:grid-cols-[minmax(0,1fr)_24rem] lg:gap-16">
          {/* On a phone the picture gives way to a notice in the card, so the form stays in view. */}
          <OpenDiskPicture
            field
            seek={keys}
            className="h-36 w-auto max-sm:group-has-[[data-slot=inline-alert]]/sign-in:hidden sm:h-56 lg:h-[32rem]"
          />
          <div
            className="flex w-full max-w-sm flex-col gap-6 rounded-card border border-border bg-surface p-6 shadow-raised lg:max-w-none"
            onInput={() => setKeys((n) => n + 1)}
          >
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}
