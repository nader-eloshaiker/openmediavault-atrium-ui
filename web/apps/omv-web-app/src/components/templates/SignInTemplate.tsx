// SPDX-License-Identifier: GPL-3.0-or-later
// The frame of the sign-in screens. The notice band runs across the top when there is one (UI-12's);
// below it the opened hard disk stands beside the card. Under 1024px the picture stands above the
// card; on a phone it is a short band that gives way to a notice in the card, so the form stays in
// view. The disk's tracks and its platter's sheen carry on across the page behind both, and each key
// typed in the card moves its head to another track (owner, 2026-12-20).
//
// The card (owner, 2026-12-20, after the WheelHub sign-in): it carries the app's header itself, the
// product's mark and name over the form, so the page has no top bar; it sits in a hard disk's casing
// (DriveBezel: screws, the SATA connector, an activity light that blinks as keys are typed); and the
// language choice stands under it, at its end. A backdrop slot sits behind the picture and the card: the page gives it the rain.
// The stored appearance preference applies here too; it is chosen in the user menu once signed in.
import { OpenDiskPicture, ProductMark } from "@atrium-ui/react-ui-components";
import { type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";
import { DriveBezel } from "../molecules/DriveBezel.tsx";
import { LanguageMenu } from "../molecules/LanguageMenu.tsx";

export function SignInTemplate({
  notices,
  backdrop,
  children,
}: {
  /** Bands across the top, such as the unencrypted-connection notice. */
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
      {notices}
      <main className="group/sign-in relative isolate flex flex-1 overflow-clip items-center justify-center px-4 py-6 sm:px-6 sm:py-10">
        {backdrop}
        <div className="grid w-full max-w-5xl items-center justify-items-center gap-6 sm:gap-8 lg:grid-cols-[minmax(0,1fr)_27rem] lg:gap-16">
          {/* On a phone the picture gives way to a notice in the card, so the form stays in view. */}
          <OpenDiskPicture
            field
            seek={keys}
            className="h-36 w-auto max-sm:group-has-[[data-slot=inline-alert]]/sign-in:hidden sm:h-56 lg:h-[32rem]"
          />
          <div className="flex w-full max-w-[27rem] flex-col items-end gap-3">
            <DriveBezel activity={keys}>
              <div
                className="flex flex-col gap-6 rounded-lg border border-border bg-surface px-6 py-8 sm:px-8"
                onInput={() => setKeys((n) => n + 1)}
              >
                <div className="flex items-center justify-center gap-3">
                  <ProductMark className="size-10 [&_svg]:size-6" />
                  <span className="text-2xl font-semibold tracking-tight">
                    {t("app.name")}
                  </span>
                </div>
                {children}
              </div>
            </DriveBezel>
            <LanguageMenu />
          </div>
        </div>
      </main>
    </div>
  );
}
