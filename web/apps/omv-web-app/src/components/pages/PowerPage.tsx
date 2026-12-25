// SPDX-License-Identifier: GPL-3.0-or-later
// System > Power (docs/design/redesign-system.md 1 and 5), for administrators. The header says how long
// the NAS has run and, when OMV reports it, that a restart is needed after updates; it holds Restart,
// Shut down and Standby, each behind a confirmation that says what happens (PowerActions); and its
// picture is the week strip of the scheduled jobs. Then three settings rows (what the power button
// does, what standby means on this NAS, the CPU speed) and the scheduled jobs, each opened in a dialog
// and deleted after a question.
//
// One save bar counts the settings and the job changes together. Saving is a list of writes in a fixed
// order: the settings (PowerMgmt.get just before, then PowerMgmt.set with only the changed fields
// replaced and the standby mode always sent), then each new, changed and deleted job (a changed job is
// read just before with getScheduledJob). A job is only ever changed or deleted by a UUID the list
// returned. Everything goes to the pending band. After Restart, Shut down or Standby the page shows
// what follows in place of itself (PowerAfterView). A normal user who types the address gets the
// "only administrators" page, and nothing is called (UI-4).
import {
  getPowerMgmtGetQueryKey,
  getPowerMgmtGetQueryOptions,
  getPowerMgmtGetScheduledJobQueryOptions,
  getPowerMgmtGetScheduleListQueryKey,
  usePowerMgmtDeleteScheduledJob,
  usePowerMgmtSet,
  usePowerMgmtSetScheduledJob,
  type PowerMgmtSettings,
  type PowerScheduledJobStored,
} from "@atrium-ui/react-api-omv/generated";
import {
  Button,
  ConfirmDialog,
  Page,
  PageHeader,
  PageSection,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  selectWidthFor,
  Skeleton,
  StatusLabel,
  useToast,
} from "@atrium-ui/react-ui-components";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useId, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useFormat } from "../../format/useFormat.ts";
import { useAtriumForm } from "../../forms/useAtriumForm.ts";
import { usePowerWords } from "../../hooks/usePowerWords.ts";
import {
  ServiceSaveRefused,
  useServiceSaveFlow,
} from "../../hooks/useServiceSaveFlow.ts";
import { useSystemInformation } from "../../hooks/useSystemInformation.ts";
import {
  useCpuGovernors,
  usePowerJobs,
  usePowerSettings,
  useStandbyModes,
  useTimeSettings,
} from "../../hooks/useSystemReads.ts";
import { pendingModules } from "../../pending/modules.ts";
import { useSession } from "../../session/sessionContext.ts";
import { useMemoryStore } from "../../shell/memoryStore.ts";
import {
  ALL_POWER_JOBS,
  changedJobRequest,
  draftSchedule,
  governorChoices,
  isStandbyMode,
  jobChangeCount,
  jobTypeOf,
  newJobRequest,
  NO_JOB_CHANGES,
  POWER_BUTTONS,
  powerChanges,
  powerRequest,
  powerSaveSteps,
  RECOMMENDED_GOVERNOR,
  runsAt,
  standbyChoices,
  standbyDoes,
  toPowerDraft,
  weekMarks,
  withChanged,
  withoutStep,
  type PowerDraft,
  type PowerField,
  type PowerJobDraft,
  type PowerJobsDraft,
  type PowerSaveStep,
} from "../../system/powerModel.ts";
import {
  powerPending,
  recordPowerSaved,
  recordRestarting,
  systemSession,
} from "../../system/systemSession.ts";
import { PageTitle } from "../atoms/PageTitle.tsx";
import { LeaveGuard } from "../molecules/LeaveGuard.tsx";
import { PowerWeekPicture } from "../molecules/PowerWeekPicture.tsx";
import { ReadFailed } from "../molecules/ReadFailed.tsx";
import { ServiceAnswer } from "../molecules/ServiceAnswer.tsx";
import {
  ServiceSettingRow,
  SETTING_FORM,
} from "../molecules/ServiceSettingRow.tsx";
import { PowerActions, type PowerAfter } from "../organisms/PowerActions.tsx";
import { PowerAfterView } from "../organisms/PowerAfterView.tsx";
import {
  PowerJobDialog,
  type PowerJobTarget,
} from "../organisms/PowerJobDialog.tsx";
import { PowerJobsList } from "../organisms/PowerJobsList.tsx";
import { ServiceSaveBar } from "../organisms/ServiceSaveBar.tsx";
import { AdminOnlyPage } from "./AdminOnlyPage.tsx";

export function PowerPage() {
  const { t } = useTranslation();
  const session = useSession();
  if (session.status !== "signedIn") {
    return null;
  }
  if (session.role !== "admin") {
    return <AdminOnlyPage title={t("system.power.title")} />;
  }
  return <PowerView />;
}

function PowerView() {
  const { t } = useTranslation();
  const [after, setAfter] = useState<PowerAfter | null>(null);
  const [dirty, setDirty] = useState(false);
  const focus = !dirty && after === null;
  const settings = usePowerSettings({ focus });
  const stored = settings.data;

  const title = <PageTitle>{t("system.power.title")}</PageTitle>;
  if (after !== null) {
    return (
      <Page>
        <PageHeader title={title} />
        <PowerAfterView after={after} onBack={() => setAfter(null)} />
      </Page>
    );
  }
  if (stored === undefined) {
    return (
      <Page>
        <PageHeader title={title}>
          {settings.isError ? null : (
            <div aria-busy="true" className="flex flex-col gap-3">
              <Skeleton className="w-40" />
              <Skeleton shape="block" className="h-9 w-72" />
            </div>
          )}
        </PageHeader>
        <PageSection>
          {settings.isError ? (
            <ReadFailed
              error={settings.error}
              onRetry={() => void settings.refetch()}
              retrying={settings.isFetching}
            >
              {t("system.power.loadFailed")}
            </ReadFailed>
          ) : (
            <div aria-busy="true" className="flex max-w-3xl flex-col gap-5">
              <p role="status" className="sr-only">
                {t("system.power.loading")}
              </p>
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  aria-hidden="true"
                  className="flex items-center justify-between gap-4"
                >
                  <Skeleton className="w-32" />
                  <Skeleton shape="block" className="h-9 w-56" />
                </div>
              ))}
            </div>
          )}
        </PageSection>
      </Page>
    );
  }
  return (
    <PowerLoaded
      key={`${stored.powerbtn}|${stored.standbymode}|${stored.cpufreqgovernor}`}
      stored={stored}
      focus={focus}
      onDirtyChange={setDirty}
      onAfter={(next) => {
        if (next.kind === "restart") {
          recordRestarting();
        }
        setAfter(next);
      }}
    />
  );
}

/** The CPU speed choice for "" (not managed): a select holds no empty value. */
const NOT_MANAGED = "-";

const SETTING_WORD = {
  powerbtn: "system.power.save.powerbtn",
  standbymode: "system.power.save.standbymode",
  cpufreqgovernor: "system.power.save.cpufreqgovernor",
} as const satisfies Record<PowerField, string>;

function PowerLoaded({
  stored: read,
  focus,
  onDirtyChange,
  onAfter,
}: {
  stored: PowerMgmtSettings;
  focus: boolean;
  onDirtyChange: (dirty: boolean) => void;
  onAfter: (after: PowerAfter) => void;
}) {
  const { t, i18n } = useTranslation();
  const format = useFormat();
  const queryClient = useQueryClient();
  const toast = useToast();
  const info = useSystemInformation();
  const time = useTimeSettings();
  const jobs = usePowerJobs({ focus });
  const modes = useStandbyModes();
  const governors = useCpuGovernors();
  const memory = useMemoryStore(systemSession);
  const words = usePowerWords(time.data?.timezone);
  const setPower = usePowerMgmtSet();
  const setJob = usePowerMgmtSetScheduledJob();
  const deleteJob = usePowerMgmtDeleteScheduledJob();
  const save = useServiceSaveFlow();

  // The settings as stored: as read, or as the save's first write returned them.
  const [savedSettings, setSavedSettings] = useState<PowerMgmtSettings | null>(
    null,
  );
  const stored = savedSettings ?? read;
  // The settings in the form layer (a choice from each list, so no field can hold a refusal); the
  // scheduled jobs are a list's pending changes beside it, counted by the same save.
  const form = useAtriumForm<PowerDraft>({
    defaultValues: toPowerDraft(stored),
    isDirty: (draft) => powerChanges(stored, draft).length > 0,
  });
  const [jobsDraft, setJobsDraft] = useState<PowerJobsDraft>(NO_JOB_CHANGES);
  const [dialog, setDialog] = useState<PowerJobTarget | null>(null);
  const [deleting, setDeleting] = useState<PowerScheduledJobStored | null>(
    null,
  );
  const [nextKey, setNextKey] = useState(1);

  const values = form.values;
  const changed = powerChanges(stored, values);
  const rows = useMemo(() => jobs.data?.data ?? [], [jobs.data]);
  const jobCount = jobChangeCount(jobsDraft, rows);
  const count = changed.length + jobCount;
  const notApplied = pendingModules(info.data?.dirtyModules).length > 0;
  const pending = powerPending(memory, pendingModules(info.data?.dirtyModules));
  const standby = standbyDoes(stored.standbymode, modes.data);
  const draftStandby = standbyDoes(values.standbymode, modes.data);

  useEffect(() => {
    onDirtyChange(count > 0);
  }, [count, onDirtyChange]);

  const edit = (change: Partial<PowerDraft>) => {
    save.reset();
    form.edit(change);
  };
  const editJobs = (next: (d: PowerJobsDraft) => PowerJobsDraft) => {
    save.reset();
    setJobsDraft(next);
  };

  // The jobs as they will be once saved: the stored ones not deleted, as changed here, and the new.
  const planned = [
    ...rows
      .filter((row) => !jobsDraft.deleted.includes(row.uuid))
      .map((row) => {
        const job = jobsDraft.changed[row.uuid];
        return job === undefined
          ? {
              type: jobTypeOf(row),
              enable: row.enable,
              schedule: runsAt(row),
              name: words.name(jobTypeOf(row), words.when(row), ""),
            }
          : {
              type: job.type,
              enable: job.enable,
              schedule: draftSchedule(job, row),
              name: words.name(job.type, words.draftWhen(job, row), ""),
            };
      }),
    ...jobsDraft.added.map(({ job }) => ({
      type: job.type,
      enable: job.enable,
      schedule: draftSchedule(job),
      name: words.name(job.type, words.draftWhen(job), ""),
    })),
  ];
  const week = weekMarks(planned);

  const jobName = (job: PowerJobDraft, row?: PowerScheduledJobStored) =>
    words.name(job.type, words.draftWhen(job, row), job.comment);
  const rowName = (row: PowerScheduledJobStored) =>
    words.name(jobTypeOf(row), words.when(row), row.comment);

  const stepLabel = (step: PowerSaveStep): string => {
    switch (step.kind) {
      case "settings":
        return t("system.power.save.step");
      case "add":
        return t("system.power.save.addStep", { name: jobName(step.job) });
      case "change":
        return t("system.power.save.changeStep", {
          name: jobName(step.job, step.stored),
        });
      case "delete":
        return t("system.power.save.deleteStep", {
          name: rowName(step.stored),
        });
    }
  };

  const invalidateJobs = () =>
    queryClient
      .invalidateQueries({
        queryKey: getPowerMgmtGetScheduleListQueryKey(ALL_POWER_JOBS),
      })
      .catch(() => undefined);

  const write = async (step: PowerSaveStep) => {
    switch (step.kind) {
      case "settings": {
        // Read just before the write: only the fields changed here are replaced.
        const now = await queryClient.fetchQuery({
          ...getPowerMgmtGetQueryOptions(),
          staleTime: 0,
          retry: false,
        });
        const data = powerRequest(now, stored, values);
        if (data === null) {
          throw new ServiceSaveRefused({
            id: "settings",
            message: t("system.power.save.cannotSend"),
          });
        }
        const reply = await setPower.mutateAsync({ data });
        recordPowerSaved();
        setSavedSettings(reply);
        form.discard();
        return;
      }
      case "add":
        await setJob.mutateAsync({ data: newJobRequest(step.job) });
        break;
      case "change": {
        // Read just before the write, by the UUID the list returned.
        const now = await queryClient.fetchQuery({
          ...getPowerMgmtGetScheduledJobQueryOptions({
            uuid: step.stored.uuid,
          }),
          staleTime: 0,
          retry: false,
        });
        const data = changedJobRequest(now, step.stored, step.job);
        if (data === null) {
          throw new ServiceSaveRefused({
            id: step.id,
            message: t("system.power.save.cannotSend"),
          });
        }
        await setJob.mutateAsync({ data });
        break;
      }
      case "delete":
        await deleteJob.mutateAsync({ data: { uuid: step.stored.uuid } });
        break;
    }
    recordPowerSaved();
    setJobsDraft((d) => withoutStep(d, step));
    await invalidateJobs();
  };

  const onSave = () => {
    const steps = powerSaveSteps(changed.length > 0, jobsDraft, rows).map(
      (step) => ({ ...step, label: stepLabel(step) }),
    );
    void save.save({
      problems: [],
      steps,
      write,
      onSaved: () => {
        form.discard();
        setJobsDraft(NO_JOB_CHANGES);
        toast.show({ title: t("services.save.saved") });
        void queryClient
          .invalidateQueries({ queryKey: getPowerMgmtGetQueryKey() })
          .catch(() => undefined);
      },
    });
  };

  const onDiscard = () => {
    save.reset();
    form.discard();
    setJobsDraft(NO_JOB_CHANGES);
  };

  // The save bar's sentence: what changed, in the page's order.
  const parts = changed.map((field) => t(SETTING_WORD[field]));
  if (jobsDraft.added.length > 0) {
    parts.push(
      t("system.power.save.jobsAdded", { count: jobsDraft.added.length }),
    );
  }
  const changedJobs = rows.filter(
    (r) =>
      jobsDraft.changed[r.uuid] !== undefined &&
      !jobsDraft.deleted.includes(r.uuid),
  ).length;
  if (changedJobs > 0) {
    parts.push(t("system.power.save.jobsChanged", { count: changedJobs }));
  }
  const deletedJobs = rows.filter((r) =>
    jobsDraft.deleted.includes(r.uuid),
  ).length;
  if (deletedJobs > 0) {
    parts.push(t("system.power.save.jobsDeleted", { count: deletedJobs }));
  }
  const list = new Intl.ListFormat(i18n.language, {
    style: "long",
    type: "conjunction",
  }).format(parts);
  const sentence =
    list === "" ? "" : `${list.charAt(0).toUpperCase()}${list.slice(1)}.`;
  const shutsDown = [
    ...jobsDraft.added.map((a) => a.job),
    ...rows
      .filter((r) => !jobsDraft.deleted.includes(r.uuid))
      .flatMap((r) => {
        const job = jobsDraft.changed[r.uuid];
        return job === undefined ? [] : [job];
      }),
  ].some(
    (job) =>
      job.enable &&
      (job.type === "shutdown" ||
        (job.type === "standby" && draftStandby === "poweroff")),
  );
  const cuts = shutsDown
    ? [{ id: "shutdown", text: t("system.power.save.shutdownCut") }]
    : [];

  const uptime = info.data?.uptime;
  const restartNeeded = info.data?.rebootRequired === true;

  return (
    <Page
      help="auto"
      helpLabel={t("help.landmark", { page: t("system.power.title") })}
      header={
        <PageHeader
          title={<PageTitle>{t("system.power.title")}</PageTitle>}
          aside={
            jobs.data === undefined ? null : (
              <PowerWeekPicture
                week={week}
                jobs={planned.filter((j) => j.enable).map((j) => j.name)}
              />
            )
          }
        >
          <div className="flex flex-col gap-5">
            <ServiceAnswer
              status="ok"
              word={
                uptime === undefined
                  ? t("system.power.answer.running")
                  : t("system.power.answer.up", {
                      time: format.duration(uptime),
                    })
              }
              pending={pending}
            >
              {restartNeeded ? (
                <StatusLabel status="warning">
                  {t("system.power.answer.restartNeeded")}
                </StatusLabel>
              ) : null}
            </ServiceAnswer>
            <PowerActions
              restartNeeded={restartNeeded}
              notApplied={notApplied}
              standby={standby}
              onStarted={onAfter}
            />
          </div>
        </PageHeader>
      }
    >
      <LeaveGuard when={count > 0} />
      <PageSection>
        <form
          noValidate
          aria-label={t("system.power.settings")}
          className={SETTING_FORM}
          onSubmit={(event) => {
            event.preventDefault();
            onSave();
          }}
        >
          <SettingSelect
            label={t("system.power.powerButton")}
            value={values.powerbtn}
            options={POWER_BUTTONS.map((v) => ({
              value: v,
              label: t(`system.power.powerButtonOption.${v}`),
            }))}
            readOnly={save.running}
            onChange={(powerbtn) => edit({ powerbtn })}
          />
          <SettingSelect
            label={t("system.power.standby")}
            about={t("system.power.standbyAbout")}
            value={values.standbymode}
            options={standbyChoices(stored.standbymode, modes.data).map(
              (mode) => ({ value: mode, label: words.mode(mode) }),
            )}
            warning={
              draftStandby !== values.standbymode &&
              isStandbyMode(values.standbymode)
                ? t("system.power.standbyFallback", {
                    mode: words.mode(values.standbymode),
                  })
                : undefined
            }
            readOnly={save.running}
            onChange={(standbymode) => edit({ standbymode })}
          />
          {governors.data !== undefined &&
          governors.data.length === 0 &&
          values.cpufreqgovernor === "" ? (
            <ServiceSettingRow
              label={t("system.power.cpu")}
              about={t("system.power.cpuAbout")}
            >
              <p className="flex min-h-control items-center text-muted-foreground">
                {t("system.power.cpuNone")}
              </p>
            </ServiceSettingRow>
          ) : (
            <SettingSelect
              label={t("system.power.cpu")}
              about={t("system.power.cpuAbout")}
              value={values.cpufreqgovernor || NOT_MANAGED}
              mono={values.cpufreqgovernor !== ""}
              options={[
                { value: NOT_MANAGED, label: t("system.power.cpuNotManaged") },
                ...governorChoices(stored.cpufreqgovernor, governors.data).map(
                  (g) => ({
                    value: g,
                    label:
                      g === RECOMMENDED_GOVERNOR
                        ? t("system.power.cpuRecommended", { governor: g })
                        : g,
                  }),
                ),
              ]}
              readOnly={save.running}
              onChange={(governor) =>
                edit({
                  cpufreqgovernor: governor === NOT_MANAGED ? "" : governor,
                })
              }
            />
          )}
        </form>
      </PageSection>

      <PageSection
        heading={t("system.power.jobs.heading")}
        lead={t("system.power.jobs.lead")}
      >
        {jobs.data === undefined && jobs.isError ? (
          <ReadFailed
            error={jobs.error}
            onRetry={() => void jobs.refetch()}
            retrying={jobs.isFetching}
          >
            {t("system.power.jobs.loadFailed")}
          </ReadFailed>
        ) : jobs.data === undefined ? (
          <div aria-busy="true" className="flex flex-col gap-3">
            <p role="status" className="sr-only">
              {t("system.power.jobs.loading")}
            </p>
            <Skeleton shape="block" className="h-12 w-full" />
            <Skeleton shape="block" className="h-12 w-full" />
          </div>
        ) : (
          <div className="flex flex-col items-start gap-4">
            {rows.length === 0 && jobsDraft.added.length === 0 ? (
              <p className="text-muted-foreground">
                {t("system.power.jobs.none")}
              </p>
            ) : (
              <div className="w-full">
                <PowerJobsList
                  rows={rows}
                  draft={jobsDraft}
                  words={words}
                  saving={save.running}
                  onOpenStored={(row) =>
                    setDialog({
                      mode: "change",
                      stored: row,
                      job: jobsDraft.changed[row.uuid],
                    })
                  }
                  onOpenAdded={(key, job) =>
                    setDialog({ mode: "added", key, job })
                  }
                  onDelete={setDeleting}
                  onKeep={(row) =>
                    editJobs((d) => ({
                      ...d,
                      deleted: d.deleted.filter((u) => u !== row.uuid),
                    }))
                  }
                  onDropAdded={(key) =>
                    editJobs((d) => ({
                      ...d,
                      added: d.added.filter((a) => a.key !== key),
                    }))
                  }
                />
              </div>
            )}
            <Button
              variant="neutral"
              disabled={save.running}
              onClick={() => setDialog({ mode: "add" })}
            >
              {t("system.power.jobs.add")}
            </Button>
          </div>
        )}
      </PageSection>

      <ServiceSaveBar
        count={count}
        words={sentence}
        cuts={cuts}
        flow={save.flow}
        onSave={onSave}
        onDiscard={onDiscard}
      />

      <PowerJobDialog
        target={dialog}
        nasZone={time.data?.timezone}
        standby={draftStandby}
        onClose={() => setDialog(null)}
        onDone={(job) => {
          const target = dialog;
          setDialog(null);
          if (target === null) {
            return;
          }
          if (target.mode === "add") {
            const key = String(nextKey);
            setNextKey((n) => n + 1);
            editJobs((d) => ({ ...d, added: [...d.added, { key, job }] }));
          } else if (target.mode === "added") {
            editJobs((d) => ({
              ...d,
              added: d.added.map((a) =>
                a.key === target.key ? { key: a.key, job } : a,
              ),
            }));
          } else {
            editJobs((d) => withChanged(d, target.stored, job));
          }
        }}
      />

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => {
          if (!open) {
            setDeleting(null);
          }
        }}
        title={
          deleting === null
            ? ""
            : t("system.power.deleteJob.title", { name: rowName(deleting) })
        }
        description={t("system.power.deleteJob.text")}
        confirmLabel={t("system.power.deleteJob.confirm")}
        cancelLabel={t("system.power.confirm.cancel")}
        variant="destructive"
        onConfirm={() => {
          const row = deleting;
          setDeleting(null);
          if (row !== null) {
            editJobs((d) => ({
              ...d,
              deleted: d.deleted.includes(row.uuid)
                ? d.deleted
                : [...d.deleted, row.uuid],
            }));
          }
        }}
      />
    </Page>
  );
}

function SettingSelect({
  label,
  about,
  value,
  options,
  warning,
  mono = false,
  readOnly,
  onChange,
}: {
  label: string;
  about?: string;
  value: string;
  options: readonly { value: string; label: string }[];
  warning?: string;
  mono?: boolean;
  readOnly: boolean;
  onChange: (value: string) => void;
}) {
  const id = useId();
  return (
    <ServiceSettingRow label={label} about={about} warning={warning}>
      <Select
        items={options}
        value={value}
        readOnly={readOnly}
        onValueChange={(next) => {
          if (typeof next === "string") {
            onChange(next);
          }
        }}
      >
        <SelectTrigger
          width={selectWidthFor(options.map((option) => option.label))}
          id={id}
          aria-label={label}
          className={mono ? "font-mono" : undefined}
        />
        <SelectContent>
          {options.map((option) => (
            <SelectItem
              key={option.value}
              value={option.value}
              label={option.label}
            >
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </ServiceSettingRow>
  );
}
