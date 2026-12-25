// SPDX-License-Identifier: GPL-3.0-or-later
// System > Date and time (docs/design/redesign-system.md 1 and 2), for administrators: the NAS's own
// clock, counted on each second from its last reading, in its time zone, and whether time servers set
// it. The picture beside the title draws the time servers and the NAS, the cable carrying "Time" while
// they are used and lying still with "Off" while not. Then three settings rows: the time zone (grouped
// by region, a place found by typing its name), whether time servers are used with the list, and who
// may ask this NAS for the time. "Use time servers" only switches: the list and who may ask stay in
// view, disabled while it is off, with one line under it that says why.
//
// One save bar counts the changes and says what a change does when it is applied (a new time zone, the
// clock no longer set from time servers). Saving is one write, read-change-write: getTimeSettings just
// before, then setTimeSettings with only the changed fields replaced. It goes to the pending band. A
// normal user who types the address gets the "only administrators" page, and nothing is called (UI-4).
//
// A help margin page (style guide 5.3, owner 2026-12-23: "too many (i)"): its explanations are notes, in
// the margin beside the form where there is room and behind "Show help" where there is not. What a
// field accepts is a rule under it, always in view.
import { SystemSetTimeSettingsRequestSchema } from "@atrium-ui/react-api-omv/forms";
import {
  getSystemGetTimeSettingsQueryKey,
  getSystemGetTimeSettingsQueryOptions,
  useSystemSetTimeSettings,
  type TimeSettings,
} from "@atrium-ui/react-api-omv/generated";
import {
  Field,
  FieldControl,
  FieldError,
  FieldLabel,
  FieldRule,
  FitHeight,
  FlowPicture,
  Icon,
  Page,
  PageHeader,
  PageSection,
  Select,
  SelectContent,
  SelectGroup,
  SelectGroupLabel,
  SelectItem,
  SelectTrigger,
  SettingDependents,
  Skeleton,
  Switch,
  useToast,
} from "@atrium-ui/react-ui-components";
import { useQueryClient } from "@tanstack/react-query";
import { Globe } from "lucide-react";
import { useEffect, useId, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { contractRefuses } from "../../forms/contractRefuses.ts";
import { useAtriumForm } from "../../forms/useAtriumForm.ts";
import { useServiceSaveFlow } from "../../hooks/useServiceSaveFlow.ts";
import { useSystemInformation } from "../../hooks/useSystemInformation.ts";
import { useTimeSettings, useTimeZones } from "../../hooks/useSystemReads.ts";
import { pendingModules } from "../../pending/modules.ts";
import { useSession } from "../../session/sessionContext.ts";
import { useMemoryStore } from "../../shell/memoryStore.ts";
import {
  recordTimeSaved,
  systemSession,
  timePending,
} from "../../system/systemSession.ts";
import {
  clockOffset,
  listOf,
  timeChanges,
  timeProblems,
  timeRequest,
  toTimeDraft,
  zoneGroups,
  type TimeDraft,
  type TimeField,
  type TimeProblem,
} from "../../system/timeModel.ts";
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

export function DateTimePage() {
  const { t } = useTranslation();
  const session = useSession();
  if (session.status !== "signedIn") {
    return null;
  }
  if (session.role !== "admin") {
    return <AdminOnlyPage title={t("system.time.title")} />;
  }
  return <DateTime />;
}

function DateTime() {
  const { t } = useTranslation();
  const [dirty, setDirty] = useState(false);
  const time = useTimeSettings({ focus: !dirty });
  const info = useSystemInformation();
  const memory = useMemoryStore(systemSession);
  const pending = timePending(memory, pendingModules(info.data?.dirtyModules));
  const stored = time.data;

  let body;
  if (stored === undefined && time.isError) {
    body = (
      <ReadFailed
        error={time.error}
        onRetry={() => void time.refetch()}
        retrying={time.isFetching}
      >
        {t("system.time.loadFailed")}
      </ReadFailed>
    );
  } else if (stored === undefined) {
    body = (
      <div aria-busy="true" className="flex max-w-3xl flex-col gap-5">
        <p role="status" className="sr-only">
          {t("system.time.loading")}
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
    );
  } else {
    body = (
      <TimeForm
        key={`${stored.timezone}|${String(stored.ntpenable)}|${stored.ntptimeservers}|${stored.ntpclients}`}
        stored={stored}
        onDirtyChange={setDirty}
      />
    );
  }

  return (
    <Page
      help="auto"
      helpLabel={t("help.landmark", { page: t("system.time.title") })}
      header={
        <PageHeader
          title={<PageTitle>{t("system.time.title")}</PageTitle>}
          about={t("system.time.about")}
          aside={
            stored === undefined ? null : (
              <TimePicture
                stored={stored}
                nasName={info.data?.hostname ?? t("system.time.picture.nas")}
              />
            )
          }
        >
          {stored === undefined ? null : (
            <TimeAnswer
              stored={stored}
              receivedAt={time.dataUpdatedAt}
              pending={pending}
            />
          )}
        </PageHeader>
      }
    >
      <PageSection>{body}</PageSection>
    </Page>
  );
}

/** A formatter in the NAS's zone; this computer's zone when the browser does not know it. */
function inZone(
  language: string,
  zone: string,
  options: Intl.DateTimeFormatOptions,
): Intl.DateTimeFormat {
  try {
    return new Intl.DateTimeFormat(language, { ...options, timeZone: zone });
  } catch {
    return new Intl.DateTimeFormat(language, options);
  }
}

/**
 * The status (2): the NAS's time now as the page's figure, counted on each second from its last
 * reading, with its zone and date, then how the clock is set. The clock is not a live region: only how
 * it is set is announced.
 */
function TimeAnswer({
  stored,
  receivedAt,
  pending,
}: {
  stored: TimeSettings;
  receivedAt: number;
  pending: boolean;
}) {
  const { t, i18n } = useTranslation();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);
  const nas = new Date(now + clockOffset(stored.date.ISO8601, receivedAt));
  const clock = inZone(i18n.language, stored.timezone, {
    timeStyle: "medium",
  }).format(nas);
  const day = inZone(i18n.language, stored.timezone, {
    dateStyle: "full",
  }).format(nas);
  const servers = listOf(stored.ntptimeservers).length;
  return (
    <div className="flex min-w-0 flex-col gap-line">
      <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <time
          dateTime={nas.toISOString()}
          className="text-figure font-semibold tabular-nums text-area-title"
        >
          {clock}
        </time>
        <span className="text-muted-foreground" dir="ltr">
          {stored.timezone}
        </span>
      </p>
      <p className="text-foreground">{day}</p>
      <ServiceAnswer
        status={stored.ntpenable ? "ok" : "disabled"}
        word={
          stored.ntpenable
            ? t("system.time.answer.synced", { count: servers })
            : t("system.time.answer.manual")
        }
        pending={pending}
      />
    </div>
  );
}

/** The picture (2): the time servers and the NAS; the cable carries "Time" while they are used. */
function TimePicture({
  stored,
  nasName,
}: {
  stored: TimeSettings;
  nasName: string;
}) {
  const { t } = useTranslation();
  const [first, ...rest] = listOf(stored.ntptimeservers);
  const servers = {
    id: "servers",
    icon: <Globe />,
    name: t("system.time.picture.servers"),
    sub:
      first === undefined ? undefined : (
        <code className="font-mono" dir="ltr">
          {rest.length > 0
            ? t("system.time.picture.more", { first, count: rest.length })
            : first}
        </code>
      ),
  };
  const nas = {
    id: "nas",
    icon: <Icon name="nas" size={24} motion="none" />,
    name: nasName,
    current: true,
  };
  return stored.ntpenable ? (
    <FlowPicture
      steps={[servers, nas]}
      joins={[t("system.time.picture.time")]}
      live
      size="compact"
      label={t("system.time.picture.labelOn", { nas: nasName })}
    />
  ) : (
    <FlowPicture
      steps={[{ ...servers, sub: undefined }, nas]}
      joins={[t("system.time.picture.off")]}
      live={false}
      size="compact"
      label={t("system.time.picture.labelOff", { nas: nasName })}
    />
  );
}

const CHANGE_WORD = {
  timezone: {
    on: "system.time.save.zone",
    off: "system.time.save.zone",
  },
  ntpenable: {
    on: "system.time.save.ntpOn",
    off: "system.time.save.ntpOff",
  },
  servers: {
    on: "system.time.save.servers",
    off: "system.time.save.servers",
  },
  clients: {
    on: "system.time.save.clients",
    off: "system.time.save.clients",
  },
} as const satisfies Record<TimeField, { on: string; off: string }>;

function TimeForm({
  stored,
  onDirtyChange,
}: {
  stored: TimeSettings;
  onDirtyChange: (dirty: boolean) => void;
}) {
  const { t, i18n } = useTranslation();
  const queryClient = useQueryClient();
  const toast = useToast();
  const zones = useTimeZones();
  const setTime = useSystemSetTimeSettings();
  const save = useServiceSaveFlow();
  const problemWords = (p: TimeProblem) =>
    "entry" in p ? t(p.code, { entry: p.entry }) : t(p.code);
  // The two lists are checked by timeModel's rules, with the contract's schema for
  // System.setTimeSettings under them; the form shows them all once a list is left or a save tried.
  const form = useAtriumForm<TimeDraft>({
    defaultValues: toTimeDraft(stored),
    isDirty: (draft) => timeChanges(stored, draft).length > 0,
    validate: (draft) => {
      const found = timeProblems(draft);
      const refused = contractRefuses(
        SystemSetTimeSettingsRequestSchema,
        timeRequest(stored, stored, draft),
      );
      const of = (field: TimeProblem["field"], key: string) => {
        const problem = found.find((p) => p.field === field);
        return problem !== undefined
          ? problemWords(problem)
          : refused.has(key)
            ? t("forms.refused")
            : undefined;
      };
      return {
        servers: of("servers", "ntptimeservers"),
        clients: of("clients", "ntpclients"),
      };
    },
    onDirtyChange,
  });
  const values = form.values;
  const changed = timeChanges(stored, values);
  const count = changed.length;
  const zoneId = useId();
  const ntpId = useId();
  const serversId = useId();
  const clientsId = useId();

  const edit = (change: Partial<TimeDraft>) => {
    save.reset();
    form.edit(change);
  };

  const groups = useMemo(
    () => zoneGroups(zones.data ?? [stored.timezone]),
    [zones.data, stored.timezone],
  );
  const items = useMemo(
    () =>
      groups.flatMap((g) =>
        g.zones.map((z) => ({ value: z.value, label: z.value })),
      ),
    [groups],
  );

  const problemText = (field: "servers" | "clients") =>
    form.checked() ? form.problems[field] : undefined;

  const onSave = () => {
    form.attempt();
    void save.save({
      problems: form.saveProblems({ servers: serversId, clients: clientsId }),
      steps: [{ id: "time", label: t("system.time.save.step") }],
      write: async () => {
        // Read just before the write: only the fields changed here are replaced.
        const now = await queryClient.fetchQuery({
          ...getSystemGetTimeSettingsQueryOptions(),
          staleTime: 0,
          retry: false,
        });
        await setTime.mutateAsync({
          data: timeRequest(now, stored, values),
        });
        recordTimeSaved();
        await queryClient
          .invalidateQueries({ queryKey: getSystemGetTimeSettingsQueryKey() })
          .catch(() => undefined);
      },
      onSaved: () => {
        form.discard();
        toast.show({ title: t("services.save.saved") });
      },
    });
  };

  const list = new Intl.ListFormat(i18n.language, {
    style: "long",
    type: "conjunction",
  }).format(
    changed.map((field) => {
      const word = CHANGE_WORD[field];
      return t(values.ntpenable ? word.on : word.off);
    }),
  );
  const words =
    list === "" ? "" : `${list.charAt(0).toUpperCase()}${list.slice(1)}.`;
  const cuts: { id: string; text: string }[] = [];
  if (changed.includes("timezone")) {
    cuts.push({ id: "zone", text: t("system.time.save.zoneCut") });
  }
  if (changed.includes("ntpenable") && !values.ntpenable) {
    cuts.push({ id: "ntpOff", text: t("system.time.save.ntpOffCut") });
  }

  const regionName = (region: string) =>
    region === ""
      ? t("system.time.region.other")
      : region === "Etc"
        ? t("system.time.region.etc")
        : region;

  return (
    <form
      noValidate
      aria-label={t("system.time.title")}
      className="flex flex-col gap-group"
      onSubmit={(event) => {
        event.preventDefault();
        onSave();
      }}
    >
      <LeaveGuard when={count > 0} />
      <FitHeight contentClassName={SETTING_FORM}>
        <ServiceSettingRow
          label={t("system.time.zone")}
          about={t("system.time.zoneAbout")}
        >
          <Select
            items={items}
            value={values.timezone}
            readOnly={save.running}
            onValueChange={(zone) => {
              if (typeof zone === "string") {
                edit({ timezone: zone });
              }
            }}
          >
            <SelectTrigger
              id={zoneId}
              aria-label={t("system.time.zone")}
              width="wide"
              className="font-mono"
            />
            <SelectContent>
              {groups.map((group) => (
                <SelectGroup key={group.region}>
                  <SelectGroupLabel>
                    {regionName(group.region)}
                  </SelectGroupLabel>
                  {group.zones.map((zone) => (
                    <SelectItem
                      key={zone.value}
                      value={zone.value}
                      label={zone.place}
                    >
                      {zone.place}
                    </SelectItem>
                  ))}
                </SelectGroup>
              ))}
            </SelectContent>
          </Select>
        </ServiceSettingRow>
        <ServiceSettingRow
          label={t("system.time.ntp")}
          about={t("system.time.ntpAbout")}
          labelFor={ntpId}
          reason={
            values.ntpenable
              ? undefined
              : t("settings.dependentsOff", { name: t("system.time.ntp") })
          }
          warning={
            !values.ntpenable && stored.ntpenable === values.ntpenable
              ? t("system.time.manualWarn")
              : undefined
          }
        >
          <Switch
            id={ntpId}
            checked={values.ntpenable}
            readOnly={save.running}
            onCheckedChange={(ntpenable) => edit({ ntpenable })}
          />
        </ServiceSettingRow>
        {/* A switch only switches (owner, 2026-12-24): the time server rows stay, disabled while off. */}
        <SettingDependents disabled={!values.ntpenable}>
          <ServiceSettingRow label={t("system.time.servers")}>
            <Field
              disabled={!values.ntpenable}
              invalid={problemText("servers") ? true : undefined}
            >
              <FieldLabel className="sr-only">
                {t("system.time.servers")}
              </FieldLabel>
              <FieldControl
                id={serversId}
                value={values.servers}
                dir="ltr"
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                readOnly={save.running}
                placeholder="pool.ntp.org"
                className="w-[32ch] max-w-full font-mono"
                onChange={(event) => edit({ servers: event.target.value })}
                onBlur={() => form.blur("servers")}
              />
              <FieldRule>{t("system.time.serversHint")}</FieldRule>
              {problemText("servers") ? (
                <FieldError>{problemText("servers")}</FieldError>
              ) : null}
            </Field>
          </ServiceSettingRow>
          <ServiceSettingRow
            label={t("system.time.clients")}
            about={t("system.time.clientsAbout")}
          >
            <Field
              disabled={!values.ntpenable}
              invalid={problemText("clients") ? true : undefined}
            >
              <FieldLabel className="sr-only">
                {t("system.time.clients")}
              </FieldLabel>
              <FieldControl
                id={clientsId}
                value={values.clients}
                dir="ltr"
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                readOnly={save.running}
                placeholder={t("system.time.clientsNone")}
                className="w-[32ch] max-w-full font-mono"
                onChange={(event) => edit({ clients: event.target.value })}
                onBlur={() => form.blur("clients")}
              />
              <FieldRule>{t("system.time.clientsRule")}</FieldRule>
              {problemText("clients") ? (
                <FieldError>{problemText("clients")}</FieldError>
              ) : null}
            </Field>
          </ServiceSettingRow>
        </SettingDependents>
      </FitHeight>
      <ServiceSaveBar
        count={count}
        words={words}
        cuts={cuts}
        flow={save.flow}
        onSave={onSave}
        onDiscard={() => {
          save.reset();
          form.discard();
        }}
      />
    </form>
  );
}
