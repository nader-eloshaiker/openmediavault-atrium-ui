// SPDX-License-Identifier: GPL-3.0-or-later
// The frame of the sign-in screens. The notice band runs across the top when there is one (UI-12's);
// below it the opened hard disk stands beside the card. Under 1024px the picture stands above the
// card; on a phone it is a short band that gives way to a notice in the card, so the form stays in
// view. The disk's tracks and its platter's sheen carry on across the page behind both, and each key
// typed in the card moves its head to another track (owner, 2026-12-20).
//
// The card (owner, 2026-12-20, after the WheelHub sign-in): it carries the app's header itself, the
// product's mark and name over the form, so the page has no top bar; it takes a hard disk's cues
// (DriveCard: a screw in each corner, the SATA connector at its lower edge, an activity light that
// blinks as keys are typed); and the language choice stands under it, at its end. A backdrop slot sits behind the picture and the card: the page gives it the rain.
// The stored appearance preference applies here too; it is chosen in the user menu once signed in.
//
// The loading screen stands on the same stage (slice 16): the same ground, picture, mark and card in
// the same places, so moving between the two never jumps. Then the card is `busy` (its light blinks
// while the interface reads), the head seeks one track for each step done (`seek`), and a picture
// that stands in for the sign-in page's own (`settled`) does not swing its arm in again.
import { OpenDiskPicture, ProductMark } from "@atrium-ui/react-ui-components";
import { type CSSProperties, type ReactNode, type Ref, useState } from "react";
import { useTranslation } from "react-i18next";
import { DriveCard } from "../molecules/DriveCard.tsx";
import { LanguageMenu } from "../molecules/LanguageMenu.tsx";

export function SignInTemplate({
  notices,
  backdrop,
  children,
  busy = false,
  seek,
  settled = false,
  cardStyle,
  cardClassName,
  onSeek,
  footer,
  cardRef,
}: {
  /** Bands across the top, such as the unencrypted-connection notice. */
  notices?: ReactNode;
  /** Behind the picture and the card, filling the space under the bands: the rain. */
  backdrop?: ReactNode;
  children: ReactNode;
  /** The interface is loading: the card's light blinks while it lasts. */
  busy?: boolean;
  /** The head's track, from outside (the loading screen); otherwise each key typed moves it. */
  seek?: number;
  /** The picture stands in for one already on screen: its arm is already on its track. */
  settled?: boolean;
  /** The card's size as geometry (the loading screen keeps the sign-in card's height), via the CSSOM. */
  cardStyle?: CSSProperties;
  /** The card's size as a class: the loading screen on load takes the sign-in card's usual height. */
  cardClassName?: string;
  /** Told of each key typed, with the head's track. */
  onSeek?: (seek: number) => void;
  /** Under the card, at its end: the language menu, unless the screen gives one of its own. */
  footer?: ReactNode;
  /** The card, so the sign-in page can hand its height to the loading screen. */
  cardRef?: Ref<HTMLDivElement>;
}) {
  const { t } = useTranslation();
  // Every key typed in the card moves the disk's head to another track (OpenDiskPicture's `seek`).
  const [keys, setKeys] = useState(0);
  return (
    <div
      className="flex min-h-dvh flex-col bg-page"
      data-settled={settled ? "" : undefined}
    >
      {notices}
      <main className="group/sign-in relative isolate flex flex-1 overflow-clip items-center justify-center px-4 py-6 sm:px-6 sm:py-10">
        {backdrop}
        <div className="grid w-full max-w-5xl items-center justify-items-center gap-6 sm:gap-8 lg:grid-cols-[minmax(0,1fr)_27rem] lg:gap-16">
          {/* On a phone the picture gives way to a notice in the card, so the form stays in view. */}
          <OpenDiskPicture
            field
            seek={seek ?? keys}
            className="h-36 w-auto max-sm:group-has-[[data-slot=inline-alert]]/sign-in:hidden sm:h-56 lg:h-[32rem]"
          />
          <div className="flex w-full max-w-[27rem] flex-col items-end gap-3">
            <DriveCard
              ref={cardRef}
              activity={keys}
              busy={busy}
              style={cardStyle}
              className={cardClassName}
              onInput={() => {
                setKeys((n) => n + 1);
                onSeek?.(keys + 1);
              }}
            >
              <div className="flex items-center justify-center gap-3">
                <ProductMark className="size-10 [&_svg]:size-6" />
                <span className="text-2xl font-semibold tracking-tight">
                  {t("app.name")}
                </span>
              </div>
              {children}
            </DriveCard>
            {footer === undefined ? <LanguageMenu /> : footer}
          </div>
        </div>
      </main>
    </div>
  );
}
