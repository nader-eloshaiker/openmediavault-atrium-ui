// SPDX-License-Identifier: GPL-3.0-or-later
// Remote logging on the System logs page (slice 23): the system log also sent, as it is written, to
// another computer that collects logs. One switch, and under it the host, the port and the protocol,
// in view and disabled while it is off (a switch only switches, owner 2026-12-24). The draft is on the
// form layer (docs/design/forms.md): remoteLogModel's checks, then the contract's request schema for
// Syslog.setSettings. Save reads the settings just before and writes them; the change goes to the
// pending band (rsyslog) and takes effect when applied.
import { SyslogSetSettingsRequestSchema } from "@atrium-ui/react-api-omv/forms";
import {
  getSyslogGetSettingsQueryKey,
  getSyslogGetSettingsQueryOptions,
  useSyslogSetSettings,
  type SyslogSettings,
} from "@atrium-ui/react-api-omv/generated";
import {
  Field,
  FieldControl,
  FieldError,
  FieldLabel,
  PageSection,
  SegmentedChoice,
  SettingDependents,
  Skeleton,
  Switch,
  useToast,
} from "@atrium-ui/react-ui-components";
import { useQueryClient } from "@tanstack/react-query";
import { ScrollText } from "lucide-react";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import { contractRefuses } from "../../forms/contractRefuses.ts";
import {
  useAtriumForm,
  type FieldProblems,
} from "../../forms/useAtriumForm.ts";
import {
  ServiceSaveRefused,
  useServiceSaveFlow,
} from "../../hooks/useServiceSaveFlow.ts";
import { useSystemInformation } from "../../hooks/useSystemInformation.ts";
import { useRemoteLogging } from "../../hooks/useSystemReads.ts";
import {
  REMOTE_LOG_PROTOCOLS,
  isLogHost,
  remoteLogChanges,
  remoteLogProblems,
  remoteLogRequest,
  toRemoteLogDraft,
  type RemoteLogDraft,
} from "../../logs/remoteLogModel.ts";
import { pendingModules } from "../../pending/modules.ts";
import { useMemoryStore } from "../../shell/memoryStore.ts";
import {
  recordSyslogSaved,
  syslogPending,
  systemSession,
} from "../../system/systemSession.ts";
import { LeaveGuard } from "../molecules/LeaveGuard.tsx";
import { ReadFailed } from "../molecules/ReadFailed.tsx";
import { ServiceAnswer } from "../molecules/ServiceAnswer.tsx";
import {
  SETTING_FORM,
  ServiceSettingRow,
} from "../molecules/ServiceSettingRow.tsx";
import { ServiceSaveBar } from "./ServiceSaveBar.tsx";

export function RemoteLoggingSection() {
  const { t } = useTranslation();
  const read = useRemoteLogging();
  const stored = read.data;
  let body;
  if (stored === undefined && read.isError) {
    body = (
      <ReadFailed
        error={read.error}
        onRetry={() => void read.refetch()}
        retrying={read.isFetching}
      >
        {t("logs.remote.loadFailed")}
      </ReadFailed>
    );
  } else if (stored === undefined) {
    body = (
      <div aria-busy="true" className="flex flex-col gap-3">
        <p role="status" className="sr-only">
          {t("logs.remote.loading")}
        </p>
        <Skeleton className="w-48" />
        <Skeleton shape="block" className="h-40 w-full max-w-3xl" />
      </div>
    );
  } else {
    body = <RemoteLoggingForm stored={stored} />;
  }
  return (
    <PageSection
      heading={t("logs.remote.heading")}
      icon={<ScrollText />}
      lead={t("logs.remote.lead")}
      leadVisible
    >
      {body}
    </PageSection>
  );
}

function RemoteLoggingForm({ stored }: { stored: SyslogSettings }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const toast = useToast();
  const setSettings = useSyslogSetSettings();
  const save = useServiceSaveFlow();
  const info = useSystemInformation();
  const memory = useMemoryStore(systemSession);
  const pending = syslogPending(
    memory,
    pendingModules(info.data?.dirtyModules),
  );
  const form = useAtriumForm<RemoteLogDraft>({
    defaultValues: toRemoteLogDraft(stored),
    isDirty: (draft) => remoteLogChanges(stored, draft).length > 0,
    restWhenClean: true,
    validate: (draft) => {
      const out: FieldProblems<RemoteLogDraft> = {};
      for (const problem of remoteLogProblems(stored, draft)) {
        out[problem.field] ??= t(problem.code);
      }
      const request = remoteLogRequest(stored, draft);
      if (request !== null) {
        for (const key of contractRefuses(
          SyslogSetSettingsRequestSchema,
          request,
        )) {
          // The union refuses as a whole: the host is the one free text it holds.
          const field = key in draft ? (key as keyof RemoteLogDraft) : "host";
          out[field] ??= t("forms.refused");
        }
      }
      return out;
    },
  });
  const values = form.values;
  const changed = remoteLogChanges(stored, values);
  const count = changed.length;
  const enableId = useId();
  const hostId = useId();
  const portId = useId();
  const ids = { enable: enableId, host: hostId, port: portId } as const;
  const off = !values.enable;
  const errorOf = (field: "host" | "port") =>
    form.checked(field) ? form.problems[field] : undefined;

  const edit = (change: Partial<RemoteLogDraft>) => {
    save.reset();
    form.edit(change);
  };

  const onSave = () => {
    form.attempt();
    void save.save({
      problems: form.saveProblems(ids),
      steps: [{ id: "syslog", label: t("logs.remote.save.step") }],
      write: async () => {
        // Read just before the write: a setting not changed here is sent as it is stored now.
        const now = await queryClient.fetchQuery({
          ...getSyslogGetSettingsQueryOptions(),
          staleTime: 0,
          retry: false,
        });
        const draft: RemoteLogDraft = {
          enable: changed.includes("enable") ? values.enable : now.enable,
          host: changed.includes("host") ? values.host : now.host,
          port: changed.includes("port") ? values.port : String(now.port),
          protocol: changed.includes("protocol")
            ? values.protocol
            : now.protocol,
        };
        const data = remoteLogRequest(now, draft);
        if (data === null) {
          throw new ServiceSaveRefused({
            id: "host",
            message: t("logs.remote.save.changedSince"),
            fieldId: ids.host,
          });
        }
        await setSettings.mutateAsync({ data });
        recordSyslogSaved();
        await queryClient
          .invalidateQueries({ queryKey: getSyslogGetSettingsQueryKey() })
          .catch(() => undefined);
      },
      onSaved: () => {
        form.discard();
        toast.show({ title: t("services.save.saved") });
      },
    });
  };

  const words =
    count === 0
      ? ""
      : changed.includes("enable")
        ? values.enable
          ? // A host that is not one (its field says what is wrong) is not repeated here.
            isLogHost(values.host.trim())
            ? t("logs.remote.save.on", { host: values.host.trim() })
            : t("logs.remote.save.onNoHost")
          : t("logs.remote.save.off")
        : t("logs.remote.save.changed");

  return (
    <div className="flex flex-col gap-group">
      <ServiceAnswer
        status={stored.enable ? "ok" : "disabled"}
        word={
          stored.enable ? t("services.switch.on") : t("services.switch.off")
        }
        pending={pending}
        after={
          <p className="text-sm text-muted-foreground">
            {stored.enable ? (
              <>
                {t("logs.remote.answer.on", {
                  protocol: t(`logs.remote.protocol.${stored.protocol}`),
                })}{" "}
                <bdi dir="ltr" className="font-mono">
                  {stored.host}:{stored.port}
                </bdi>
              </>
            ) : (
              t("logs.remote.answer.off")
            )}
          </p>
        }
      />
      <LeaveGuard when={count > 0} />
      <div className={SETTING_FORM}>
        <ServiceSettingRow
          label={t("logs.remote.switch")}
          labelFor={ids.enable}
          reason={
            off
              ? t("settings.dependentsOff", { name: t("logs.remote.switch") })
              : undefined
          }
        >
          <Switch
            id={ids.enable}
            checked={values.enable}
            readOnly={save.running}
            onCheckedChange={(enable) => edit({ enable })}
          />
        </ServiceSettingRow>
        <SettingDependents disabled={off}>
          <ServiceSettingRow
            label={t("logs.remote.host")}
            about={t("logs.remote.hostAbout")}
          >
            <Field
              disabled={off}
              invalid={errorOf("host") === undefined ? undefined : true}
            >
              <FieldLabel className="sr-only">
                {t("logs.remote.host")}
              </FieldLabel>
              <FieldControl
                id={ids.host}
                value={values.host}
                dir="ltr"
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                readOnly={save.running}
                placeholder={off ? undefined : t("logs.remote.hostPlaceholder")}
                className="w-[32ch] max-w-full font-mono"
                onChange={(event) => edit({ host: event.target.value })}
                onBlur={() => form.blur("host")}
              />
              {errorOf("host") === undefined ? null : (
                <FieldError>{errorOf("host")}</FieldError>
              )}
            </Field>
          </ServiceSettingRow>
          <ServiceSettingRow
            label={t("logs.remote.port")}
            about={t("logs.remote.portAbout")}
          >
            <Field
              disabled={off}
              invalid={errorOf("port") === undefined ? undefined : true}
            >
              <FieldLabel className="sr-only">
                {t("logs.remote.port")}
              </FieldLabel>
              <FieldControl
                id={ids.port}
                value={values.port}
                inputMode="numeric"
                autoComplete="off"
                readOnly={save.running}
                className="w-[9ch] font-mono tabular-nums"
                onChange={(event) => edit({ port: event.target.value })}
                onBlur={() => form.blur("port")}
              />
              {errorOf("port") === undefined ? null : (
                <FieldError>{errorOf("port")}</FieldError>
              )}
            </Field>
          </ServiceSettingRow>
          <ServiceSettingRow
            label={t("logs.remote.protocolLabel")}
            about={t("logs.remote.protocolAbout")}
          >
            <SegmentedChoice
              size="sm"
              aria-label={t("logs.remote.protocolLabel")}
              options={REMOTE_LOG_PROTOCOLS.map((protocol) => ({
                value: protocol,
                label: t(`logs.remote.protocol.${protocol}`),
              }))}
              value={values.protocol}
              disabled={off || save.running}
              onValueChange={(protocol) => edit({ protocol })}
            />
          </ServiceSettingRow>
        </SettingDependents>
      </div>
      <ServiceSaveBar
        count={count}
        words={words}
        cuts={
          count > 0 && changed.includes("enable") && !values.enable
            ? [{ id: "off", text: t("logs.remote.save.offCut") }]
            : []
        }
        flow={save.flow}
        onSave={onSave}
        onDiscard={() => {
          save.reset();
          form.discard();
        }}
      />
    </div>
  );
}
