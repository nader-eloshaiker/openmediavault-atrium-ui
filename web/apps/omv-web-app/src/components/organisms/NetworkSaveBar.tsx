// SPDX-License-Identifier: GPL-3.0-or-later
// The one save bar of a network page (docs/design/redesign-network.md 2.4), in the look of a service
// page's (ServiceSaveBar): sticky at the foot of the page while anything on it is changed. It counts
// the changes and names them, then says what the change does to this page in its class's words
// (network 0.5: nothing more, a short stop, Moves or May cut in the warning shape, Refused in the
// critical shape with its reason), then what it does to other computers (at most three lines, then
// "and 2 more" that opens the rest). Its button says what the save will do: "Save the change", or
// "Review the change…" for a change that moves this page or may cut it off, which opens the change
// flow in a dialog (the page's own). A Refused change keeps the button unavailable, with the reason as
// its description. Before the buttons: what the save needs typed again (a stored password, 2.4).
import { Button } from "@atrium-ui/react-ui-components";
import { useState, type ReactNode, type Ref } from "react";
import { useTranslation } from "react-i18next";
import { useReviewButton } from "../../hooks/useNetworkWords.ts";
import type { PageLocation } from "../../network/connection.ts";
import type { Impact } from "../../network/impact.ts";
import { NetworkImpactLine } from "../molecules/NetworkImpactLine.tsx";

const SHOWN_OTHERS = 3;

export function NetworkSaveBar({
  count,
  words,
  impact,
  location,
  refusal,
  others = [],
  saving = false,
  onSave,
  onDiscard,
  saveRef,
  extra,
  blocked,
  notice,
}: {
  /** How many changes the page holds; the bar is not shown at 0. */
  count: number;
  /** What changed, as one sentence. */
  words: ReactNode;
  /** What the change does to this page (impact.ts). */
  impact: Impact;
  location: PageLocation;
  /** A Refused change's reason, in the page's words. */
  refusal?: ReactNode;
  /** What the change does to other computers, one line each. */
  others?: readonly { id: string; text: ReactNode }[];
  saving?: boolean;
  /** Save, or open the change flow when the class asks for it. */
  onSave: () => void;
  onDiscard: () => void;
  saveRef?: Ref<HTMLButtonElement>;
  /** Before the buttons: fields the save needs typed again. */
  extra?: ReactNode;
  /** Why Save cannot start yet, other than a refusal (a stored password not answered). */
  blocked?: ReactNode;
  /** A line after a save attempt: a server's refusal, "No changes". */
  notice?: ReactNode;
}) {
  const { t } = useTranslation();
  const review = useReviewButton(impact);
  const [allOthers, setAllOthers] = useState(false);
  if (count === 0 && notice === undefined) {
    return null;
  }
  const refused = review.refused;
  const shown = allOthers ? others : others.slice(0, SHOWN_OTHERS);
  const hidden = others.length - shown.length;
  return (
    <div
      role="region"
      aria-label={t("services.save.region")}
      data-refused={refused || undefined}
      data-slot="network-save-bar"
      className={`sticky bottom-3 z-10 flex flex-col gap-3 rounded-lg border bg-surface px-4 py-3 shadow-raised animate-slot-in ${refused ? "border-critical-stroke" : "border-border-control"}`}
    >
      {notice}
      {count > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5">
          <div className="flex min-w-0 max-w-[62ch] flex-col gap-0.5">
            <span className="font-semibold text-foreground">
              {t("services.save.count", { count })}
            </span>
            <span className="text-sm text-muted-foreground">{words}</span>
            <NetworkImpactLine
              id={review.impactLineId}
              impact={impact}
              location={location}
              refusal={refusal}
              className="mt-1.5"
            />
            {others.length > 0 ? (
              <ul className="mt-1 flex list-disc flex-col gap-1 ps-5 text-sm text-muted-foreground">
                {shown.map((o) => (
                  <li key={o.id}>{o.text}</li>
                ))}
                {hidden > 0 ? (
                  <li className="list-none">
                    <button
                      type="button"
                      className="text-link underline underline-offset-2"
                      onClick={() => setAllOthers(true)}
                    >
                      {t("network.save.more", { count: hidden })}
                    </button>
                  </li>
                ) : null}
              </ul>
            ) : null}
            {blocked ? (
              <span className="mt-1 text-sm text-foreground">{blocked}</span>
            ) : null}
          </div>
          {extra ? (
            <div className="min-w-0 flex-[1_1_16rem]">{extra}</div>
          ) : null}
          <div className="ms-auto flex flex-wrap justify-end gap-2">
            <Button variant="neutral" disabled={saving} onClick={onDiscard}>
              {t("services.save.discard")}
            </Button>
            <Button
              ref={saveRef}
              variant={review.opensFlow ? "destructive" : "primary"}
              loading={saving}
              disabled={refused || blocked !== undefined}
              focusableWhenDisabled
              aria-describedby={review.impactLineId}
              onClick={onSave}
            >
              {saving
                ? t("services.save.saving")
                : review.opensFlow
                  ? review.label
                  : t("services.save.save", { count })}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
