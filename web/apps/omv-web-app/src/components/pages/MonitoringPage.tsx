// SPDX-License-Identifier: GPL-3.0-or-later
// System > Monitoring (docs/design/redesign-system.md 1 and 3), for administrators: whether the NAS
// collects performance statistics, the data behind the graphs of Diagnostics > Performance statistics.
// The header says it once (On or Off, and where the graphs are), draws the NAS sending samples to its
// graphs (still, with "Off", while off), and holds the one switch. Turning it off says in the save bar
// what stops; the data already collected stays (read from source). The save reads the setting just
// before and writes it; it goes to the pending band. The dashboard's live figures do not depend on it:
// the page samples those itself (A7). A normal user who types the address gets the "only
// administrators" page, and nothing is called (UI-4).
import {
  getPerfStatsGetQueryKey,
  usePerfStatsSet,
} from "@atrium-ui/react-api-omv/generated";
import {
  FlowPicture,
  Icon,
  Page,
  PageHeader,
  Skeleton,
  Switch,
  useToast,
} from "@atrium-ui/react-ui-components";
import { useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ChartLine } from "lucide-react";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import { useAtriumForm } from "../../forms/useAtriumForm.ts";
import { useServiceSaveFlow } from "../../hooks/useServiceSaveFlow.ts";
import { useSystemInformation } from "../../hooks/useSystemInformation.ts";
import { usePerfStats } from "../../hooks/useSystemReads.ts";
import { pendingModules } from "../../pending/modules.ts";
import { useSession } from "../../session/sessionContext.ts";
import { useMemoryStore } from "../../shell/memoryStore.ts";
import {
  perfStatsPending,
  recordPerfStatsSaved,
  systemSession,
} from "../../system/systemSession.ts";
import { PageTitle } from "../atoms/PageTitle.tsx";
import { LeaveGuard } from "../molecules/LeaveGuard.tsx";
import { ReadFailed } from "../molecules/ReadFailed.tsx";
import { ServiceAnswer } from "../molecules/ServiceAnswer.tsx";
import {
  SETTING_FORM,
  ServiceSettingRow,
} from "../molecules/ServiceSettingRow.tsx";
import { ServiceSaveBar } from "../organisms/ServiceSaveBar.tsx";
import { AdminOnlyPage } from "./AdminOnlyPage.tsx";

export function MonitoringPage() {
  const { t } = useTranslation();
  const session = useSession();
  if (session.status !== "signedIn") {
    return null;
  }
  if (session.role !== "admin") {
    return <AdminOnlyPage title={t("system.monitoring.title")} />;
  }
  return <Monitoring />;
}

const NO_CHANGE: { enable: boolean | null } = { enable: null };

function Monitoring() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const toast = useToast();
  // The one switch's draft on the form layer (docs/design/forms.md): null until it is pressed.
  const form = useAtriumForm<{ enable: boolean | null }>({
    defaultValues: NO_CHANGE,
    isDirty: (d) => d.enable !== null,
  });
  const draft = form.values.enable;
  const switchId = useId();
  const stats = usePerfStats({ focus: !form.dirty });
  const info = useSystemInformation();
  const memory = useMemoryStore(systemSession);
  const pending = perfStatsPending(
    memory,
    pendingModules(info.data?.dirtyModules),
  );
  const setStats = usePerfStatsSet();
  const save = useServiceSaveFlow();
  const stored = stats.data?.enable;
  const value = draft ?? stored ?? false;
  const count = stored !== undefined && value !== stored ? 1 : 0;
  const nasName = info.data?.hostname ?? t("system.time.picture.nas");

  const onSave = () => {
    void save.save({
      problems: [],
      steps: [{ id: "perfstats", label: t("system.monitoring.save.step") }],
      write: async () => {
        await setStats.mutateAsync({ data: { enable: value } });
        recordPerfStatsSaved();
        await queryClient
          .invalidateQueries({ queryKey: getPerfStatsGetQueryKey() })
          .catch(() => undefined);
      },
      onSaved: () => {
        form.discard();
        toast.show({ title: t("services.save.saved") });
      },
    });
  };

  let answer;
  if (stored === undefined && stats.isError) {
    answer = (
      <ReadFailed
        error={stats.error}
        onRetry={() => void stats.refetch()}
        retrying={stats.isFetching}
      >
        {t("system.monitoring.loadFailed")}
      </ReadFailed>
    );
  } else if (stored === undefined) {
    answer = (
      <div aria-busy="true" className="flex flex-col gap-3">
        <p role="status" className="sr-only">
          {t("system.monitoring.loading")}
        </p>
        <Skeleton className="w-40" />
        <Skeleton shape="block" className="h-6 w-56" />
      </div>
    );
  } else {
    answer = (
      <>
        <ServiceAnswer
          status={stored ? "ok" : "disabled"}
          word={stored ? t("services.switch.on") : t("services.switch.off")}
          pending={pending}
          after={
            <p className="text-sm text-muted-foreground">
              {stored
                ? t("system.monitoring.answer.on")
                : t("system.monitoring.answer.off")}
            </p>
          }
        />
      </>
    );
  }
  // The switch in a settings row, as on every other settings page: its state is said once, by the
  // answer above, so the switch has no On or Off word of its own.
  const setting =
    stored === undefined ? null : (
      <div className={SETTING_FORM}>
        <ServiceSettingRow
          label={t("system.monitoring.switch")}
          labelFor={switchId}
        >
          <Switch
            id={switchId}
            checked={value}
            onCheckedChange={(next) => {
              save.reset();
              form.set({ enable: next });
            }}
          />
        </ServiceSettingRow>
      </div>
    );

  const graphs = {
    id: "graphs",
    icon: <ChartLine />,
    name: t("system.monitoring.picture.graphs"),
  };
  const nas = {
    id: "nas",
    icon: <Icon name="nas" size={24} motion="none" />,
    name: nasName,
    current: true,
  };

  return (
    <Page
      help="auto"
      helpLabel={t("help.landmark", { page: t("system.monitoring.title") })}
      header={
        <PageHeader
          title={<PageTitle>{t("system.monitoring.title")}</PageTitle>}
          about={t("system.monitoring.about")}
          aside={
            stored === undefined ? null : stored ? (
              <FlowPicture
                steps={[nas, graphs]}
                joins={[t("system.monitoring.picture.samples")]}
                live
                size="compact"
                label={t("system.monitoring.picture.labelOn", { nas: nasName })}
              />
            ) : (
              <FlowPicture
                steps={[nas, graphs]}
                joins={[t("system.time.picture.off")]}
                live={false}
                size="compact"
                label={t("system.monitoring.picture.labelOff", {
                  nas: nasName,
                })}
              />
            )
          }
        >
          <div className="flex flex-col gap-4">{answer}</div>
        </PageHeader>
      }
    >
      <LeaveGuard when={count > 0} />
      {setting}
      <ServiceSaveBar
        count={count}
        words={
          value
            ? t("system.monitoring.save.on")
            : t("system.monitoring.save.off")
        }
        cuts={
          count > 0 && !value
            ? [{ id: "off", text: t("system.monitoring.save.offCut") }]
            : []
        }
        flow={save.flow}
        onSave={onSave}
        onDiscard={() => {
          save.reset();
          form.discard();
        }}
      />
      <footer className="text-sm text-muted-foreground">
        <Link
          to="/diagnostics/performance-statistics/cpu"
          className="text-link underline underline-offset-2 hover:no-underline"
        >
          {t("system.monitoring.graphsLink")}
        </Link>
      </footer>
    </Page>
  );
}
