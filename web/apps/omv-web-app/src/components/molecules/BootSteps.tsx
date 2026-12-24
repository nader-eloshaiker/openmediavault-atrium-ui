// SPDX-License-Identifier: GPL-3.0-or-later
// What the loading screen's card says where the sign-in form sits (slice 16): what it is doing, the
// NAS's name once the NAS has said it, and the three steps, each ticked when the interface has really
// heard back (boot/bootSteps.ts). The steps are the library's run checklist, in Racing blue's
// selected ring, not the accent: loading is not the screen's one action. Where it is, is announced
// politely (RunSteps' status). The name is text, never markup (UI-2).
import { RunSteps } from "@atrium-ui/react-ui-components";
import { useTranslation } from "react-i18next";
import { bootSteps, type BootSignals } from "../../boot/bootSteps.ts";

export function BootSteps({
  signals,
  nasName,
  landing,
}: {
  signals: BootSignals;
  nasName: string | null;
  landing: "dashboard" | "page";
}) {
  const { t } = useTranslation();
  const label = (id: "session" | "system" | "page") =>
    id === "page"
      ? landing === "dashboard"
        ? t("boot.steps.dashboard")
        : t("boot.steps.page")
      : t(`boot.steps.${id}`);
  return (
    <section aria-labelledby="boot-title" className="flex flex-col gap-4">
      <div className="flex flex-col items-center gap-1 text-center">
        <h1 id="boot-title" className="text-xl font-semibold">
          {t("boot.title")}
        </h1>
        {/* One line either way, so the steps do not move when the name arrives. */}
        <p className="min-h-6 text-muted-foreground [overflow-wrap:anywhere]">
          {nasName === null ? (
            t("boot.connecting")
          ) : (
            <>
              {t("boot.nas")}{" "}
              <span className="font-mono text-foreground">{nasName}</span>
            </>
          )}
        </p>
      </div>
      <RunSteps
        aria-label={t("boot.stepsLabel")}
        ring="selected"
        stepMs={600}
        stateWords={{
          waiting: t("boot.state.waiting"),
          running: t("boot.state.running"),
          done: t("boot.state.done"),
          failed: t("boot.state.failed"),
        }}
        steps={bootSteps(signals).map(({ id, state }) => ({
          id,
          label: label(id),
          state,
        }))}
      />
    </section>
  );
}
