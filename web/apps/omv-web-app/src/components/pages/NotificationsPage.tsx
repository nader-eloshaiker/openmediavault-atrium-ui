// SPDX-License-Identifier: GPL-3.0-or-later
// System > Notifications (docs/design/redesign-system.md 1 and 6), for administrators: how the NAS
// sends mail and which events it sends mail about. The header says once whether mail is on and where
// it goes, holds "Send a test message", and draws the NAS, the mail server and the inbox. Then the
// mail settings rows and the events, grouped as OMV groups them, by OMV's own words.
//
// One save bar counts the mail and event changes together. Saving is up to two writes, each
// read-change-write: EmailNotification.get just before, then EmailNotification.set with only the
// changed fields replaced; Notification.getList just before, then Notification.setList with every
// event (OMV turns off an event the list leaves out) and only the ones changed here replaced. OMV
// replaces all the mail settings with each save and the page never holds the stored password (the
// transport replaces it by whether one is set), so while sign-in is on the save bar asks for the
// password, and the sign-in row says so before anything is changed. The typed password lives only in
// this form's state: it is taken out of it as the write starts, the write keeps nothing in the
// mutation cache, and it is gone when the page closes (UI-6).
//
// "Send a test message" sends with the applied settings, so it is available only while nothing here
// is unsaved and nothing OMV needs applied first is pending; the header says why when it is not.
// Everything goes to the pending band. A normal user who types the address gets the "only
// administrators" page, and nothing is called (UI-4).
import { EmailNotificationSetRequestSchema } from "@atrium-ui/react-api-omv/forms";
import {
  getEmailNotificationGetQueryKey,
  getEmailNotificationGetQueryOptions,
  getNotificationGetListQueryKey,
  getNotificationGetListQueryOptions,
  useEmailNotificationSendTestEmail,
  useEmailNotificationSet,
  useNotificationSetList,
  type EmailNotificationSettings,
} from "@atrium-ui/react-api-omv/generated";
import { isRpcError } from "@atrium-ui/react-api-omv/transport";
import {
  Button,
  CheckboxField,
  CheckboxListField,
  CheckboxOptionGroup,
  Field,
  FieldControl,
  FieldError,
  FieldLabel,
  FitHeight,
  FlowPicture,
  Icon,
  InlineAlert,
  Page,
  PageHeader,
  PageSection,
  SecretField,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  selectWidthFor,
  ServerMessage,
  SettingDependents,
  Skeleton,
  Switch,
  useToast,
} from "@atrium-ui/react-ui-components";
import { useQueryClient } from "@tanstack/react-query";
import { Inbox, Server } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  contractAccepts,
  contractRefuses,
} from "../../forms/contractRefuses.ts";
import {
  useAtriumForm,
  type FieldProblems,
} from "../../forms/useAtriumForm.ts";
import { useSecretField } from "../../forms/useSecretField.ts";
import {
  ServiceSaveRefused,
  useServiceSaveFlow,
} from "../../hooks/useServiceSaveFlow.ts";
import { useSystemInformation } from "../../hooks/useSystemInformation.ts";
import {
  useMailSettings,
  useNotificationEvents,
} from "../../hooks/useSystemReads.ts";
import { pendingModules } from "../../pending/modules.ts";
import { useSession } from "../../session/sessionContext.ts";
import { useMemoryStore } from "../../shell/memoryStore.ts";
import {
  eventChanges,
  eventGroups,
  eventsRequest,
  MAIL_TLS,
  mailChanges,
  mailProblems,
  mailRequest,
  passwordAsk,
  testBlock,
  toMailDraft,
  type EventsDraft,
  type MailDraft,
  type MailField,
  type MailProblemField,
  type ShownEvent,
  type TestBlock,
} from "../../system/mailModel.ts";
import {
  notificationPending,
  recordNotificationSaved,
  systemSession,
} from "../../system/systemSession.ts";
import { PageTitle } from "../atoms/PageTitle.tsx";
import { LeaveGuard } from "../molecules/LeaveGuard.tsx";
import { ReadFailed } from "../molecules/ReadFailed.tsx";
import { ServiceAnswer } from "../molecules/ServiceAnswer.tsx";
import {
  ServiceSettingRow,
  SETTING_FORM,
} from "../molecules/ServiceSettingRow.tsx";
import { ServiceSaveBar } from "../organisms/ServiceSaveBar.tsx";
import { AdminOnlyPage } from "./AdminOnlyPage.tsx";

export function NotificationsPage() {
  const { t } = useTranslation();
  const session = useSession();
  if (session.status !== "signedIn") {
    return null;
  }
  if (session.role !== "admin") {
    return <AdminOnlyPage title={t("system.notifications.title")} />;
  }
  return <Notifications />;
}

/** The recipients in words: "admin@example.org", or "admin@example.org and ops@example.org". */
const recipients = (
  stored: EmailNotificationSettings,
  and: (a: string, b: string) => string,
): string =>
  stored.secondaryemail.trim() === ""
    ? stored.primaryemail
    : and(stored.primaryemail, stored.secondaryemail);

function Notifications() {
  const { t, i18n } = useTranslation();
  const [dirty, setDirty] = useState(false);
  // A test message sent from this page: the picture's envelope travels once for each.
  const [sent, setSent] = useState(0);
  const mail = useMailSettings({ focus: !dirty });
  const events = useNotificationEvents({ focus: !dirty });
  const info = useSystemInformation();
  const memory = useMemoryStore(systemSession);
  const pendingList = pendingModules(info.data?.dirtyModules);
  const pending = notificationPending(memory, pendingList);
  const stored = mail.data;
  const nasName = info.data?.hostname ?? t("system.notifications.picture.nas");
  // A link to "#events" from another page arrives before the reads: the router's own scroll lands
  // on the skeleton. Scroll to the section once both reads are in and the page has its height.
  const ready = stored !== undefined && events.data !== undefined;
  useEffect(() => {
    if (ready && window.location.hash === "#events") {
      document.getElementById("events")?.scrollIntoView({ block: "start" });
    }
  }, [ready]);
  const and = (a: string, b: string) =>
    new Intl.ListFormat(i18n.language, {
      style: "long",
      type: "conjunction",
    }).format([a, b]);

  let body;
  if (stored === undefined && mail.isError) {
    body = (
      <PageSection>
        <ReadFailed
          error={mail.error}
          onRetry={() => void mail.refetch()}
          retrying={mail.isFetching}
        >
          {t("system.notifications.loadFailed")}
        </ReadFailed>
      </PageSection>
    );
  } else if (stored === undefined) {
    body = (
      <PageSection>
        <div aria-busy="true" className="flex max-w-3xl flex-col gap-5">
          <p role="status" className="sr-only">
            {t("system.notifications.loading")}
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
      </PageSection>
    );
  } else {
    body = (
      <NotificationsForm
        stored={stored}
        events={events}
        onDirtyChange={setDirty}
      />
    );
  }

  const block =
    stored === undefined ? null : testBlock(stored, dirty, pendingList);

  return (
    <Page
      help="auto"
      helpLabel={t("help.landmark", { page: t("system.notifications.title") })}
      header={
        <PageHeader
          title={<PageTitle>{t("system.notifications.title")}</PageTitle>}
          about={t("system.notifications.about")}
          aside={
            stored === undefined ? null : (
              <MailPicture
                key={sent}
                stored={stored}
                nasName={nasName}
                sent={sent > 0}
                to={recipients(stored, and)}
              />
            )
          }
        >
          {stored === undefined ? null : (
            <div className="flex flex-col gap-5">
              <MailAnswer stored={stored} pending={pending} />
              <TestMail
                key={block ?? "ready"}
                block={block}
                to={recipients(stored, and)}
                onSent={() => setSent((n) => n + 1)}
              />
            </div>
          )}
        </PageHeader>
      }
    >
      {body}
    </Page>
  );
}

/** The status (6): whether mail is on, and to whom through which server. */
function MailAnswer({
  stored,
  pending,
}: {
  stored: EmailNotificationSettings;
  pending: boolean;
}) {
  const { t } = useTranslation();
  if (!stored.enable) {
    return (
      <ServiceAnswer
        status="disabled"
        word={t("system.notifications.answer.off")}
        pending={pending}
      >
        {t("system.notifications.answer.none")}
      </ServiceAnswer>
    );
  }
  if (
    stored.server.trim() === "" ||
    stored.sender.trim() === "" ||
    stored.primaryemail.trim() === ""
  ) {
    return (
      <ServiceAnswer
        status="warning"
        word={t("system.notifications.answer.on")}
        pending={pending}
      >
        {t("system.notifications.answer.incomplete")}
      </ServiceAnswer>
    );
  }
  return (
    <ServiceAnswer
      status="ok"
      word={t("system.notifications.answer.on")}
      pending={pending}
    >
      {stored.secondaryemail.trim() === ""
        ? t("system.notifications.answer.to", {
            to: stored.primaryemail,
            server: stored.server,
          })
        : t("system.notifications.answer.toBoth", {
            to: stored.primaryemail,
            also: stored.secondaryemail,
            server: stored.server,
          })}
    </ServiceAnswer>
  );
}

/**
 * "Send a test message" (6), with the stored settings as applied. Unavailable while it cannot test
 * what the page shows, with the reason under it; after a press, what happened.
 */
function TestMail({
  block,
  to,
  onSent,
}: {
  block: TestBlock | null;
  to: string;
  onSent: () => void;
}) {
  const { t } = useTranslation();
  const reasonId = useId();
  const send = useEmailNotificationSendTestEmail();
  const [result, setResult] = useState<
    { kind: "sent" } | { kind: "failed"; error: unknown } | null
  >(null);
  const onSend = async () => {
    if (block !== null || send.isPending) {
      return;
    }
    setResult(null);
    try {
      await send.mutateAsync();
      setResult({ kind: "sent" });
      onSent();
    } catch (error) {
      setResult({ kind: "failed", error });
    }
  };
  return (
    <div className="flex flex-col items-start gap-2.5">
      <Button
        variant="neutral"
        loading={send.isPending}
        disabled={block === null ? undefined : true}
        focusableWhenDisabled
        aria-describedby={block === null ? undefined : reasonId}
        onClick={() => void onSend()}
      >
        {send.isPending
          ? t("system.notifications.test.sending")
          : t("system.notifications.test.send")}
      </Button>
      {block === null ? null : (
        <p id={reasonId} className="text-sm text-muted-foreground">
          {t(`system.notifications.test.${block}`)}
        </p>
      )}
      <div aria-live="polite" className="contents">
        {result?.kind === "sent" ? (
          <p className="max-w-[60ch] text-sm text-foreground">
            {t("system.notifications.test.sent", { to })}
          </p>
        ) : null}
      </div>
      {result?.kind === "failed" ? (
        <InlineAlert
          tone="critical"
          title={t("system.notifications.test.failed")}
        >
          {isRpcError(result.error) ? (
            <ServerMessage label={t("app.serverMessage")}>
              {result.error.message}
            </ServerMessage>
          ) : null}
        </InlineAlert>
      ) : null}
    </div>
  );
}

/**
 * The picture (6): the NAS, the mail server and the inbox. The cables carry mail while it is on and lie
 * still with "Off" while not; after a test message is sent, one envelope travels once. The server and
 * the address are said once, in the status beside it, and in the picture's name.
 */
function MailPicture({
  stored,
  nasName,
  sent,
  to,
}: {
  stored: EmailNotificationSettings;
  nasName: string;
  sent: boolean;
  to: string;
}) {
  const { t } = useTranslation();
  const server = stored.server.trim();
  const on = stored.enable && server !== "";
  const steps = [
    {
      id: "nas",
      icon: <Icon name="nas" size={24} motion="none" />,
      name: nasName,
      current: true,
    },
    {
      id: "server",
      icon: <Server />,
      name: t("system.notifications.picture.server"),
    },
    {
      id: "inbox",
      icon: <Inbox />,
      name: t("system.notifications.picture.inbox"),
    },
  ];
  if (!on) {
    return (
      <FlowPicture
        steps={steps}
        joins={[t("system.notifications.picture.off"), null]}
        live={false}
        size="compact"
        label={t("system.notifications.picture.labelOff", { nas: nasName })}
      />
    );
  }
  return (
    <FlowPicture
      steps={steps}
      joins={[t("system.notifications.picture.mail"), null]}
      live={sent ? undefined : true}
      carries="files"
      size="compact"
      label={
        sent
          ? t("system.notifications.picture.labelSent", {
              nas: nasName,
              server,
              to,
            })
          : t("system.notifications.picture.labelOn", {
              nas: nasName,
              server,
              to,
            })
      }
    />
  );
}

const CHANGE_WORD = {
  enable: {
    on: "system.notifications.save.enableOn",
    off: "system.notifications.save.enableOff",
  },
  server: {
    on: "system.notifications.save.server",
    off: "system.notifications.save.server",
  },
  port: {
    on: "system.notifications.save.port",
    off: "system.notifications.save.port",
  },
  tls: {
    on: "system.notifications.save.tls",
    off: "system.notifications.save.tls",
  },
  authenable: {
    on: "system.notifications.save.authOn",
    off: "system.notifications.save.authOff",
  },
  username: {
    on: "system.notifications.save.username",
    off: "system.notifications.save.username",
  },
  password: {
    on: "system.notifications.save.password",
    off: "system.notifications.save.password",
  },
  sender: {
    on: "system.notifications.save.sender",
    off: "system.notifications.save.sender",
  },
  primaryemail: {
    on: "system.notifications.save.primaryemail",
    off: "system.notifications.save.primaryemail",
  },
  secondaryemail: {
    on: "system.notifications.save.secondaryemail",
    off: "system.notifications.save.secondaryemail",
  },
} as const satisfies Record<MailField, { on: string; off: string }>;

/** A text field of a settings row, named by the row, with its error under it. */
function RowText({
  id,
  label,
  value,
  error,
  readOnly,
  disabled = false,
  mono = false,
  inputMode,
  placeholder,
  onChange,
  onBlur,
}: {
  id: string;
  label: string;
  value: string;
  error: string | undefined;
  readOnly: boolean;
  /** Its parent switch is off: in view, not changeable. */
  disabled?: boolean;
  mono?: boolean;
  inputMode?: "email" | "text";
  placeholder?: string;
  onChange: (value: string) => void;
  onBlur: () => void;
}) {
  return (
    <Field disabled={disabled} invalid={error === undefined ? undefined : true}>
      <FieldLabel className="sr-only">{label}</FieldLabel>
      <FieldControl
        id={id}
        value={value}
        dir="ltr"
        inputMode={inputMode}
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        readOnly={readOnly}
        placeholder={placeholder}
        className={`w-[32ch] max-w-full${mono ? " font-mono" : ""}`}
        onChange={(event) => onChange(event.target.value)}
        onBlur={onBlur}
      />
      {error === undefined ? null : <FieldError>{error}</FieldError>}
    </Field>
  );
}

function NotificationsForm({
  stored,
  events,
  onDirtyChange,
}: {
  stored: EmailNotificationSettings;
  events: ReturnType<typeof useNotificationEvents>;
  onDirtyChange: (dirty: boolean) => void;
}) {
  const { t, i18n } = useTranslation();
  const queryClient = useQueryClient();
  const toast = useToast();
  // The write that carries the password keeps nothing once it ends (UI-6).
  const setMail = useEmailNotificationSet({ mutation: { gcTime: 0 } });
  const setEvents = useNotificationSetList();
  const save = useServiceSaveFlow();
  // The events are a set of choices in a list, kept beside the form (the save counts both).
  const [eventsDraft, setEventsDraft] = useState<EventsDraft>({});
  // The password, only while typed, outside the form's state: taken out as the write starts (UI-6).
  const secret = useSecretField();
  const password = secret.value;
  // The mail settings: mailModel's checks while they hold a change, the contract's schema for
  // EmailNotification.set under them; a field's problem shows once it is left or a save is tried.
  const form = useAtriumForm<MailDraft>({
    defaultValues: toMailDraft(stored),
    isDirty: (draft) => mailChanges(stored, draft).length > 0,
    validate: (draft) => {
      const out: FieldProblems<MailDraft> = {};
      if (mailChanges(stored, draft).length === 0) {
        return out;
      }
      const found = mailProblems(draft, passwordAsk(stored, draft), password);
      for (const problem of found) {
        if (problem.field !== "password") {
          out[problem.field] ??= t(problem.code);
        }
      }
      const request =
        found.length === 0
          ? mailRequest(stored, stored, draft, password)
          : null;
      if (request !== null) {
        for (const key of contractRefuses(
          EmailNotificationSetRequestSchema,
          request,
        )) {
          if (key in draft) {
            out[key as keyof MailDraft] ??= t("forms.refused");
          }
        }
      }
      return out;
    },
  });
  const values = form.values;
  const mailChanged = mailChanges(stored, values);
  const rows = events.data ?? [];
  const eventsChanged = eventChanges(rows, eventsDraft);
  const count = mailChanged.length + eventsChanged.length;
  // Only a mail save sends the password: an events save alone asks for nothing.
  const ask = mailChanged.length > 0 ? passwordAsk(stored, values) : "none";
  const problems =
    mailChanged.length > 0 ? mailProblems(values, ask, password) : [];
  const enableId = useId();
  const serverId = useId();
  const portId = useId();
  const tlsId = useId();
  const authId = useId();
  const usernameId = useId();
  const passwordId = useId();
  const senderId = useId();
  const toId = useId();
  const alsoId = useId();
  const ids = {
    enable: enableId,
    server: serverId,
    port: portId,
    tls: tlsId,
    authenable: authId,
    username: usernameId,
    password: passwordId,
    sender: senderId,
    primaryemail: toId,
    secondaryemail: alsoId,
  } as const;

  useEffect(() => {
    onDirtyChange(count > 0);
  }, [count, onDirtyChange]);

  const dropPassword = secret.clear;

  const edit = (change: Partial<MailDraft>) => {
    save.reset();
    const next = { ...values, ...change };
    // A password typed for one question is not kept for another, nor once none is asked.
    if (
      next.authenable !== values.authenable ||
      next.newPassword !== values.newPassword
    ) {
      dropPassword();
    }
    form.edit(change);
  };
  const touch = (field: Exclude<MailProblemField, "password">) =>
    form.blur(field);

  const errorOf = (
    field: Exclude<MailProblemField, "password">,
  ): string | undefined =>
    form.checked(field) ? form.problems[field] : undefined;

  // A password the contract refuses (a line break in it), once one is typed.
  const passwordRefused =
    ask !== "none" &&
    password !== "" &&
    !contractAccepts(
      EmailNotificationSetRequestSchema.entries.password,
      password,
    );
  const passwordProblem =
    problems.find((p) => p.field === "password")?.code ??
    (passwordRefused ? "forms.refused" : undefined);

  const onSave = () => {
    form.attempt();
    const plannedMail = mailChanged.length > 0;
    const plannedEvents = eventsChanged.length > 0;
    void save.save({
      problems: [
        ...form.saveProblems(ids),
        ...(passwordProblem === undefined
          ? []
          : [
              {
                id: "password",
                message: t(passwordProblem),
                fieldId: ids.password,
              },
            ]),
      ],
      steps: [
        ...(plannedMail
          ? [{ id: "mail", label: t("system.notifications.save.mailStep") }]
          : []),
        ...(plannedEvents
          ? [
              {
                id: "events",
                label: t("system.notifications.save.eventsStep"),
              },
            ]
          : []),
      ],
      write: async (step) => {
        if (step.id === "mail") {
          const typed = secret.take();
          // Read just before the write: only the fields changed here are replaced.
          const now = await queryClient.fetchQuery({
            ...getEmailNotificationGetQueryOptions(),
            staleTime: 0,
            retry: false,
          });
          const data = mailRequest(now, stored, values, typed);
          if (data === null) {
            throw new ServiceSaveRefused({
              id: "password",
              message: t("system.notifications.save.authChangedSince"),
              fieldId: ids.password,
            });
          }
          try {
            await setMail.mutateAsync({ data });
          } finally {
            setMail.reset();
          }
          recordNotificationSaved();
          form.discard();
          await queryClient
            .invalidateQueries({ queryKey: getEmailNotificationGetQueryKey() })
            .catch(() => undefined);
          return;
        }
        // Read just before the write: every event as stored now, only the ones changed here replaced.
        const now = await queryClient.fetchQuery({
          ...getNotificationGetListQueryOptions(),
          staleTime: 0,
          retry: false,
        });
        await setEvents.mutateAsync({
          data: eventsRequest(now, rows, eventsDraft),
        });
        recordNotificationSaved();
        setEventsDraft({});
        await queryClient
          .invalidateQueries({ queryKey: getNotificationGetListQueryKey() })
          .catch(() => undefined);
      },
      onSaved: () => {
        form.discard();
        setEventsDraft({});
        toast.show({ title: t("services.save.saved") });
      },
    });
  };

  const onDiscard = () => {
    save.reset();
    dropPassword();
    form.discard();
    setEventsDraft({});
  };

  // The save bar's sentence: what changed, in the page's order.
  const parts = mailChanged.map((field) => {
    const word = CHANGE_WORD[field];
    const on =
      field === "enable"
        ? values.enable
        : field === "authenable"
          ? values.authenable
          : true;
    return t(on ? word.on : word.off);
  });
  if (eventsChanged.length > 0) {
    parts.push(
      t("system.notifications.save.events", { count: eventsChanged.length }),
    );
  }
  const list = new Intl.ListFormat(i18n.language, {
    style: "long",
    type: "conjunction",
  }).format(parts);
  const sentence =
    list === "" ? "" : `${list.charAt(0).toUpperCase()}${list.slice(1)}.`;
  const cuts: { id: string; text: string }[] = [];
  if (stored.enable && !values.enable) {
    cuts.push({ id: "off", text: t("system.notifications.save.offCut") });
  }
  if (
    mailChanged.length > 0 &&
    stored.password === true &&
    !values.authenable
  ) {
    cuts.push({
      id: "password",
      text: t("system.notifications.save.passwordRemovedCut"),
    });
  }

  const passwordError =
    form.tried && passwordProblem !== undefined
      ? t(passwordProblem)
      : undefined;
  const passwordField =
    ask === "none" ? undefined : (
      <SecretField
        key={secret.key}
        id={ids.password}
        label={
          ask === "again"
            ? t("system.notifications.save.passwordAgain")
            : stored.password === true
              ? t("system.notifications.save.passwordChanged")
              : t("system.notifications.save.passwordFirst")
        }
        hint={
          ask === "again"
            ? t("system.notifications.save.passwordAgainHint")
            : undefined
        }
        hintKind="must-see"
        revealLabel={t("password.show")}
        error={passwordError}
        disabled={save.running}
        className="w-[18rem] max-w-full"
        onChange={(event) => secret.onChange(event.target.value)}
      />
    );

  const tlsItems = MAIL_TLS.map((tls) => ({
    value: tls,
    label: t(`system.notifications.tlsOption.${tls}`),
  }));
  const groups = eventGroups(rows);
  const chosen = (id: string, enable: boolean) => eventsDraft[id] ?? enable;
  const eventField = ({ event, title }: ShownEvent) => (
    <CheckboxField
      key={event.id}
      label={title}
      checked={chosen(event.id, event.enable)}
      readOnly={save.running}
      onCheckedChange={(checked) => {
        save.reset();
        setEventsDraft((d) => {
          const rest = Object.fromEntries(
            Object.entries(d).filter(([id]) => id !== event.id),
          );
          return checked === event.enable
            ? rest
            : { ...rest, [event.id]: checked };
        });
      }}
    />
  );

  return (
    <form
      noValidate
      aria-label={t("system.notifications.title")}
      // The first section has no heading: it sits under the header as a headless section does.
      data-headed="false"
      className="flex flex-col gap-section"
      onSubmit={(event) => {
        event.preventDefault();
        if (count > 0) {
          onSave();
        }
      }}
    >
      <LeaveGuard when={count > 0} />
      <PageSection>
        <FitHeight contentClassName={SETTING_FORM}>
          <ServiceSettingRow
            label={t("system.notifications.enable")}
            labelFor={ids.enable}
            warning={
              values.enable ? undefined : t("system.notifications.offWarn")
            }
          >
            <Switch
              id={ids.enable}
              checked={values.enable}
              readOnly={save.running}
              onCheckedChange={(enable) => edit({ enable })}
            />
          </ServiceSettingRow>
          <ServiceSettingRow label={t("system.notifications.server")}>
            <RowText
              id={ids.server}
              label={t("system.notifications.server")}
              value={values.server}
              error={errorOf("server")}
              readOnly={save.running}
              mono
              placeholder="smtp.example.org"
              onChange={(server) => edit({ server })}
              onBlur={() => touch("server")}
            />
          </ServiceSettingRow>
          <ServiceSettingRow
            label={t("system.notifications.port")}
            about={t("system.notifications.portAbout")}
          >
            <Field invalid={errorOf("port") === undefined ? undefined : true}>
              <FieldLabel className="sr-only">
                {t("system.notifications.port")}
              </FieldLabel>
              <FieldControl
                id={ids.port}
                width="number"
                inputMode="numeric"
                autoComplete="off"
                readOnly={save.running}
                value={values.port}
                className="tabular-nums"
                onChange={(event) => edit({ port: event.target.value })}
                onBlur={() => touch("port")}
              />
              {errorOf("port") === undefined ? null : (
                <FieldError>{errorOf("port")}</FieldError>
              )}
            </Field>
          </ServiceSettingRow>
          <ServiceSettingRow
            label={t("system.notifications.tls")}
            about={t("system.notifications.tlsAbout")}
          >
            <Select
              items={tlsItems}
              value={values.tls}
              readOnly={save.running}
              onValueChange={(tls) => {
                const found = MAIL_TLS.find((v) => v === tls);
                if (found !== undefined) {
                  edit({ tls: found });
                }
              }}
            >
              <SelectTrigger
                width={selectWidthFor(tlsItems.map((item) => item.label))}
                id={ids.tls}
                aria-label={t("system.notifications.tls")}
              />
              <SelectContent>
                {tlsItems.map((item) => (
                  <SelectItem
                    key={item.value}
                    value={item.value}
                    label={item.label}
                  >
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </ServiceSettingRow>
          <ServiceSettingRow
            label={t("system.notifications.auth")}
            labelFor={ids.authenable}
            reason={
              values.authenable
                ? undefined
                : t("settings.dependentsOff", {
                    name: t("system.notifications.auth"),
                  })
            }
          >
            <Switch
              id={ids.authenable}
              checked={values.authenable}
              readOnly={save.running}
              onCheckedChange={(authenable) =>
                edit({ authenable, newPassword: false })
              }
            />
          </ServiceSettingRow>
          {/* A switch only switches (owner, 2026-12-24): the sign-in rows stay, disabled while off. */}
          <SettingDependents disabled={!values.authenable}>
            <ServiceSettingRow label={t("system.notifications.username")}>
              <RowText
                id={ids.username}
                label={t("system.notifications.username")}
                value={values.username}
                error={values.authenable ? errorOf("username") : undefined}
                readOnly={save.running}
                disabled={!values.authenable}
                onChange={(username) => edit({ username })}
                onBlur={() => touch("username")}
              />
            </ServiceSettingRow>
            <ServiceSettingRow label={t("system.notifications.password")}>
              <PasswordState
                stored={stored.password === true}
                newPassword={values.newPassword}
                busy={save.running}
                disabled={!values.authenable}
                onChange={(newPassword) => edit({ newPassword })}
              />
            </ServiceSettingRow>
          </SettingDependents>
          <ServiceSettingRow
            label={t("system.notifications.sender")}
            about={t("system.notifications.senderAbout")}
          >
            <RowText
              id={ids.sender}
              label={t("system.notifications.sender")}
              value={values.sender}
              error={errorOf("sender")}
              readOnly={save.running}
              inputMode="email"
              placeholder="nas@example.org"
              onChange={(sender) => edit({ sender })}
              onBlur={() => touch("sender")}
            />
          </ServiceSettingRow>
          <ServiceSettingRow label={t("system.notifications.to")}>
            <RowText
              id={ids.primaryemail}
              label={t("system.notifications.to")}
              value={values.primaryemail}
              error={errorOf("primaryemail")}
              readOnly={save.running}
              inputMode="email"
              placeholder="admin@example.org"
              onChange={(primaryemail) => edit({ primaryemail })}
              onBlur={() => touch("primaryemail")}
            />
          </ServiceSettingRow>
          <ServiceSettingRow label={t("system.notifications.also")}>
            <RowText
              id={ids.secondaryemail}
              label={t("system.notifications.also")}
              value={values.secondaryemail}
              error={errorOf("secondaryemail")}
              readOnly={save.running}
              inputMode="email"
              onChange={(secondaryemail) => edit({ secondaryemail })}
              onBlur={() => touch("secondaryemail")}
            />
          </ServiceSettingRow>
        </FitHeight>
      </PageSection>

      <PageSection
        id="events"
        className="scroll-mt-20"
        heading={t("system.notifications.events.heading")}
        lead={t("system.notifications.events.lead")}
      >
        {events.data === undefined && events.isError ? (
          <ReadFailed
            error={events.error}
            onRetry={() => void events.refetch()}
            retrying={events.isFetching}
          >
            {t("system.notifications.events.loadFailed")}
          </ReadFailed>
        ) : events.data === undefined ? (
          <div aria-busy="true" className="flex max-w-4xl flex-col gap-3">
            <p role="status" className="sr-only">
              {t("system.notifications.events.loading")}
            </p>
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="w-56" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <p className="text-muted-foreground">
            {t("system.notifications.events.none")}
          </p>
        ) : (
          <CheckboxListField
            legend={
              <span className="sr-only">
                {t("system.notifications.events.legend")}
              </span>
            }
            // The groups stand side by side from a tablet's width, so the page reads across rather than
            // down one narrow column; a phone stacks them.
            columns
            className="max-w-5xl"
          >
            {groups.map((group) => (
              <CheckboxOptionGroup key={group.type} label={group.type}>
                {/* The group's own events first, then its parts, so an event never sits under a
                    part's heading it does not belong to. */}
                {[
                  ...group.entries.filter((e) => e.kind === "event"),
                  ...group.entries.filter((e) => e.kind === "part"),
                ].map((entry) =>
                  entry.kind === "event" ? (
                    eventField(entry)
                  ) : (
                    // A part of the group (OMV's "Monitoring - …"), set in under it.
                    <CheckboxOptionGroup
                      key={`part-${entry.part}`}
                      label={entry.part}
                      className="ps-7"
                    >
                      {entry.events.map(eventField)}
                    </CheckboxOptionGroup>
                  ),
                )}
              </CheckboxOptionGroup>
            ))}
          </CheckboxListField>
        )}
      </PageSection>

      <ServiceSaveBar
        count={count}
        words={sentence}
        cuts={cuts}
        note={
          mailChanged.length > 0
            ? t("system.notifications.save.applyNote")
            : undefined
        }
        extra={passwordField}
        flow={save.flow}
        onSave={onSave}
        onDiscard={onDiscard}
      />
    </form>
  );
}

/**
 * The stored password, said before anything is changed (6): "Set" with "Change the password" and
 * that each save asks for it again; or "Not set", typed when saving. The password itself is only ever
 * typed in the save bar.
 */
function PasswordState({
  stored,
  newPassword,
  busy,
  disabled,
  onChange,
}: {
  stored: boolean;
  newPassword: boolean;
  busy: boolean;
  /** Sign-in is off: the state stays in view and the button is off. */
  disabled: boolean;
  onChange: (newPassword: boolean) => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="flex max-w-[22rem] flex-col items-start gap-1.5 sm:items-end sm:text-end">
      <div className="flex min-h-control flex-wrap items-center gap-x-3 gap-y-1.5 sm:justify-end">
        <span
          className={
            disabled
              ? "font-medium text-muted-foreground"
              : "font-medium text-foreground"
          }
        >
          {!stored
            ? t("system.notifications.passwordNotSet")
            : newPassword
              ? t("system.notifications.passwordNew")
              : t("system.notifications.passwordSet")}
        </span>
        {stored ? (
          <Button
            variant="neutral"
            size="sm"
            disabled={busy || disabled}
            onClick={() => onChange(!newPassword)}
          >
            {newPassword
              ? t("system.notifications.passwordKeep")
              : t("system.notifications.passwordChange")}
          </Button>
        ) : null}
      </div>
      <p className="text-sm text-muted-foreground">
        {stored && !newPassword
          ? t("system.notifications.passwordEverySave")
          : t("system.notifications.passwordOnSave")}
      </p>
    </div>
  );
}
