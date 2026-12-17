// SPDX-License-Identifier: GPL-3.0-or-later
// What the Power page shows once the NAS took Restart, Shut down or Standby (docs/design/redesign-system.md
// 5), in place of the page. Restarting: the time waited, counting up, while the page asks every 5
// seconds whether the NAS answers (useRestartWatch); sign-in follows when it is back, with "The NAS
// restarted". Shutting down: what it means, and no check. Standby: what the NAS does, and a way back
// to the page once it is awake. Each state is announced once (a status region).
import {
  Button,
  ReconnectWatch,
  useElapsedSeconds,
} from "@atrium-ui/react-ui-components";
import { LoaderCircle, Moon, Power } from "lucide-react";
import type { ReactElement } from "react";
import { useTranslation } from "react-i18next";
import { useNetworkWords } from "../../hooks/useNetworkWords.ts";
import { useRestartWatch } from "../../hooks/useRestartWatch.ts";
import type { PowerAfter } from "./PowerActions.tsx";

export function PowerAfterView({
  after,
  onBack,
}: {
  after: PowerAfter;
  /** Show the page again (after standby, or a restart that kept the session). */
  onBack: () => void;
}) {
  const { t } = useTranslation();
  const shutDown = (
    <Statement
      icon={<Power />}
      title={t("system.power.after.shutdown.title")}
      text={t("system.power.after.shutdown.text")}
    />
  );
  switch (after.kind) {
    case "restart":
      return <Restarting onBack={onBack} />;
    case "shutdown":
      return shutDown;
    case "standby":
      return after.mode === "poweroff" ? (
        shutDown
      ) : (
        <Statement
          icon={<Moon />}
          title={t(`system.power.after.standby.title.${after.mode}`)}
          text={t("system.power.after.standby.text")}
          onBack={onBack}
        />
      );
  }
}

function Statement({
  icon,
  title,
  text,
  onBack,
}: {
  icon: ReactElement;
  title: string;
  text: string;
  onBack?: () => void;
}) {
  const { t } = useTranslation();
  return (
    <section
      role="status"
      className="flex max-w-2xl flex-col items-start gap-4"
    >
      <span
        aria-hidden="true"
        className="text-area [&_svg]:size-10 [&_svg]:fill-area-fill"
      >
        {icon}
      </span>
      <h2 className="text-section text-foreground">{title}</h2>
      <p className="text-body text-foreground">{text}</p>
      {onBack === undefined ? null : (
        <Button variant="neutral" onClick={onBack}>
          {t("system.power.after.backToPage")}
        </Button>
      )}
    </section>
  );
}

function Restarting({ onBack }: { onBack: () => void }) {
  const { t } = useTranslation();
  // The elapsed time in the network change's words: "18 seconds", "1 minute, 5 seconds".
  const words = useNetworkWords();
  const watch = useRestartWatch();
  const elapsed = useElapsedSeconds(watch.state.phase === "waiting");
  return (
    <section className="flex max-w-2xl flex-col items-start gap-4">
      <span
        aria-hidden="true"
        className="text-area [&_svg]:size-10 motion-safe:[&_svg]:animate-spin"
      >
        <LoaderCircle />
      </span>
      <h2 className="text-section text-foreground">
        {t("system.power.after.restart.title")}
      </h2>
      <p className="text-body text-foreground">
        {t("system.power.after.restart.text")}
      </p>
      {watch.state.phase === "waiting" ? (
        <ReconnectWatch
          state="waiting"
          className="w-full"
          elapsedSeconds={elapsed}
          waiting={(seconds) =>
            t("system.power.after.restart.waiting", {
              elapsed: words.elapsed(seconds),
            })
          }
          stopLabel={t("system.power.after.restart.stop")}
          onStop={watch.stop}
        />
      ) : null}
      {watch.state.phase === "stopped" ? (
        <div role="status" className="flex flex-col items-start gap-3">
          <p className="text-body text-foreground">
            {t("system.power.after.restart.stopped")}
          </p>
          <Button variant="neutral" onClick={watch.again}>
            {t("system.power.after.restart.again")}
          </Button>
        </div>
      ) : null}
      {watch.state.phase === "back" ? (
        <div role="status" className="flex flex-col items-start gap-3">
          <p className="text-body text-foreground">
            {t("system.power.after.restart.back")}
          </p>
          <Button variant="primary" onClick={onBack}>
            {t("system.power.after.backToPage")}
          </Button>
        </div>
      ) : null}
    </section>
  );
}
