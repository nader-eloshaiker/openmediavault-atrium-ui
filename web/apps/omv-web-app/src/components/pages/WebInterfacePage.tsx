// SPDX-License-Identifier: GPL-3.0-or-later
// System > Web interface (docs/design/redesign-system.md 1 and 4), for administrators: the web server
// that serves this interface and the classic one. The header says once how it is served (HTTPS and
// its port, plain HTTP and its port) and when an idle session ends, and draws this browser and the
// NAS, the cable with a lock while this page is on HTTPS. Then the settings rows: the HTTP port, HTTPS
// with its port, its certificate and HTTPS only, and the idle sign-out. HTTPS only switches: its
// port, certificate and HTTPS only stay in view, disabled while it is off, with one line that says why.
//
// One save bar counts the changes. A setting that is refused (the two ports the same, HTTPS with no
// certificate, HTTPS only with HTTPS off) says why on its row, and the bar's button stays off. A change
// that moves this page (webModel.pageMove) says so in the bar with the new address, and its button is
// "Review the change…": a dialog reads the settings again, repeats where the page goes with the new
// address as a link, and asks for "move" to be typed, as a network change that moves the page does.
// Any other change saves at once. Saving is one write, read-change-write: getSettings just before,
// then setSettings with only the changed fields replaced. It goes to the pending band, which warns
// that the page can lose its connection while the web server is pending. A normal user who types the
// address gets the "only administrators" page, and nothing is called (UI-4).
import { WebGuiSetSettingsRequestSchema } from "@atrium-ui/react-api-omv/forms";
import {
  getWebGuiGetSettingsQueryKey,
  getWebGuiGetSettingsQueryOptions,
  useWebGuiSetSettings,
  type SslCertificate,
  type WebGuiSetSettingsRequest,
  type WebGuiSettings,
} from "@atrium-ui/react-api-omv/generated";
import { isRpcError } from "@atrium-ui/react-api-omv/transport";
import {
  ExternalLink,
  Field,
  FieldControl,
  FieldError,
  FieldLabel,
  FitHeight,
  FlowPicture,
  Icon,
  NowAfterTable,
  Page,
  PageHeader,
  PageSection,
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
  type NowAfterRow,
} from "@atrium-ui/react-ui-components";
import { useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { AppWindow, CircleAlert, LockKeyhole } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { Trans, useTranslation } from "react-i18next";
import { dateTimeFormat } from "../../format/dateTime.ts";
import { contractRefuses } from "../../forms/contractRefuses.ts";
import {
  useAtriumForm,
  type FieldProblems,
} from "../../forms/useAtriumForm.ts";
import { useWebPortsSettings } from "../../hooks/useNetworkReads.ts";
import { useServiceSaveFlow } from "../../hooks/useServiceSaveFlow.ts";
import { useSystemInformation } from "../../hooks/useSystemInformation.ts";
import { useSslCertificates } from "../../hooks/useSystemReads.ts";
import { readPageLocation } from "../../network/pageLocation.ts";
import { pendingModules } from "../../pending/modules.ts";
import { useSession } from "../../session/sessionContext.ts";
import { useMemoryStore } from "../../shell/memoryStore.ts";
import {
  recordWebSaved,
  systemSession,
  webPending,
} from "../../system/systemSession.ts";
import {
  fromWebDraft,
  newCertificateHere,
  ONE_DAY,
  pageMove,
  pagePlace,
  timeoutChoices,
  toWebDraft,
  webChanges,
  webProblems,
  webRequest,
  type PageMove,
  type WebDraft,
  type WebField,
  type WebProblem,
} from "../../system/webModel.ts";
import { PageTitle } from "../atoms/PageTitle.tsx";
import {
  CheckedDialog,
  type CheckedPhase,
} from "../molecules/CheckedDialog.tsx";
import { LeaveGuard } from "../molecules/LeaveGuard.tsx";
import { ReadFailed } from "../molecules/ReadFailed.tsx";
import { ServiceAnswer } from "../molecules/ServiceAnswer.tsx";
import {
  ServiceSettingRow,
  SETTING_FORM,
} from "../molecules/ServiceSettingRow.tsx";
import { ServiceSaveBar } from "../organisms/ServiceSaveBar.tsx";
import { AdminOnlyPage } from "./AdminOnlyPage.tsx";

export function WebInterfacePage() {
  const { t } = useTranslation();
  const session = useSession();
  if (session.status !== "signedIn") {
    return null;
  }
  if (session.role !== "admin") {
    return <AdminOnlyPage title={t("system.web.title")} />;
  }
  return <WebInterface />;
}

function WebInterface() {
  const { t } = useTranslation();
  const [dirty, setDirty] = useState(false);
  // The network pages' read of the same settings: one cache entry (useNetworkReads).
  const web = useWebPortsSettings({ focus: !dirty });
  const certificates = useSslCertificates({ focus: !dirty });
  const info = useSystemInformation();
  const memory = useMemoryStore(systemSession);
  const pending = webPending(memory, pendingModules(info.data?.dirtyModules));
  const stored = web.data;
  const nasName = info.data?.hostname ?? t("system.web.picture.nas");

  let body;
  if (stored === undefined && web.isError) {
    body = (
      <ReadFailed
        error={web.error}
        onRetry={() => void web.refetch()}
        retrying={web.isFetching}
      >
        {t("system.web.loadFailed")}
      </ReadFailed>
    );
  } else if (stored === undefined) {
    body = (
      <div aria-busy="true" className="flex max-w-3xl flex-col gap-5">
        <p role="status" className="sr-only">
          {t("system.web.loading")}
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
      <WebForm
        key={JSON.stringify(stored)}
        stored={stored}
        certificates={certificates}
        onDirtyChange={setDirty}
      />
    );
  }

  return (
    <Page
      help="auto"
      helpLabel={t("help.landmark", { page: t("system.web.title") })}
      header={
        <PageHeader
          title={<PageTitle>{t("system.web.title")}</PageTitle>}
          about={t("system.web.about")}
          aside={
            stored === undefined ? null : (
              <WebPicture stored={stored} nasName={nasName} />
            )
          }
        >
          {stored === undefined ? null : (
            <WebAnswer stored={stored} pending={pending} />
          )}
        </PageHeader>
      }
    >
      <PageSection>{body}</PageSection>
    </Page>
  );
}

/** The idle time in words: "Off", "5 minutes", "1 day". */
function useTimeoutWords() {
  const { t } = useTranslation();
  return (minutes: number): string =>
    minutes === 0
      ? t("system.web.off")
      : minutes === ONE_DAY
        ? t("system.web.day")
        : t("system.web.minutes", { count: minutes });
}

/** The status (4): how the web interface is served, then when an idle session ends. */
function WebAnswer({
  stored,
  pending,
}: {
  stored: WebGuiSettings;
  pending: boolean;
}) {
  const { t } = useTranslation();
  const served = stored.enablessl
    ? stored.forcesslonly
      ? t("system.web.answer.httpsOnly", { sslport: stored.sslport })
      : t("system.web.answer.both", {
          sslport: stored.sslport,
          port: stored.port,
        })
    : t("system.web.answer.httpOnly", { port: stored.port });
  const idle =
    stored.timeout === 0
      ? t("system.web.answer.timeoutOff")
      : stored.timeout === ONE_DAY
        ? t("system.web.answer.timeoutDay")
        : t("system.web.answer.timeout", { count: stored.timeout });
  return (
    <ServiceAnswer
      status={stored.enablessl ? "ok" : "warning"}
      word={served}
      pending={pending}
    >
      {idle}
    </ServiceAnswer>
  );
}

/** The picture (4): this browser and the NAS; the cable carries a lock while this page is on HTTPS. */
function WebPicture({
  stored,
  nasName,
}: {
  stored: WebGuiSettings;
  nasName: string;
}) {
  const { t } = useTranslation();
  const https = pagePlace(readPageLocation(), stored).scheme === "https";
  return (
    <FlowPicture
      steps={[
        {
          id: "browser",
          icon: <AppWindow />,
          name: t("system.web.picture.browser"),
        },
        {
          id: "nas",
          icon: <Icon name="nas" size={24} motion="none" />,
          name: nasName,
          current: true,
        },
      ]}
      joins={[
        https ? (
          <span key="https" className="inline-flex items-center gap-1">
            <LockKeyhole aria-hidden="true" className="size-3.5" />
            {t("system.web.picture.https")}
          </span>
        ) : (
          t("system.web.picture.http")
        ),
      ]}
      both
      live
      size="compact"
      label={
        https
          ? t("system.web.picture.labelHttps", { nas: nasName })
          : t("system.web.picture.labelHttp", { nas: nasName })
      }
    />
  );
}

const CHANGE_WORD = {
  port: { on: "system.web.save.port", off: "system.web.save.port" },
  enablessl: { on: "system.web.save.httpsOn", off: "system.web.save.httpsOff" },
  sslport: { on: "system.web.save.sslport", off: "system.web.save.sslport" },
  sslcertificateref: {
    on: "system.web.save.certificate",
    off: "system.web.save.certificate",
  },
  forcesslonly: {
    on: "system.web.save.httpsOnlyOn",
    off: "system.web.save.httpsOnlyOff",
  },
  timeout: { on: "system.web.save.timeout", off: "system.web.save.timeout" },
} as const satisfies Record<WebField, { on: string; off: string }>;

/** A refusal on its row, in the look of a field's error. */
function RowRefusal({ id, children }: { id: string; children: ReactNode }) {
  return (
    <p
      id={id}
      className="mt-1.5 flex max-w-[36ch] items-start gap-1.5 text-sm text-critical-label"
    >
      <CircleAlert
        aria-hidden="true"
        className="mt-0.5 size-3.5 shrink-0 text-critical-stroke"
      />
      <span>{children}</span>
    </p>
  );
}

/** The review of a change that moves this page: read again, then confirm, then the write. */
interface Review {
  phase: CheckedPhase;
  request?: WebGuiSetSettingsRequest;
  move?: PageMove;
  rows?: NowAfterRow[];
  error?: unknown;
}

function WebForm({
  stored,
  certificates,
  onDirtyChange,
}: {
  stored: WebGuiSettings;
  certificates: ReturnType<typeof useSslCertificates>;
  onDirtyChange: (dirty: boolean) => void;
}) {
  const { t, i18n } = useTranslation();
  const queryClient = useQueryClient();
  const toast = useToast();
  const setWeb = useWebGuiSetSettings();
  const save = useServiceSaveFlow();
  const timeoutWords = useTimeoutWords();
  const [review, setReview] = useState<Review | null>(null);
  const location = readPageLocation();
  // Each row's refusal is webModel's (shown at once, as before); the contract's schema for
  // WebGui.setSettings is checked under them, once they find nothing.
  const form = useAtriumForm<WebDraft>({
    defaultValues: toWebDraft(stored),
    isDirty: (draft) => webChanges(stored, draft).length > 0,
    validate: (draft) => {
      const out: FieldProblems<WebDraft> = {};
      const found = webProblems(draft);
      for (const problem of found) {
        out[problem.field] ??= t(problem.code);
      }
      if (found.length === 0) {
        for (const key of contractRefuses(
          WebGuiSetSettingsRequestSchema,
          fromWebDraft(draft),
        )) {
          if (key in draft) {
            out[key as WebField] ??= t("forms.refused");
          }
        }
      }
      return out;
    },
    onDirtyChange,
  });
  const values = form.values;
  const changed = webChanges(stored, values);
  const count = changed.length;
  const problems = webProblems(values);
  const refusals = Object.values(form.problems);
  const after = problems.length === 0 ? fromWebDraft(values) : null;
  const move = after === null ? null : pageMove(location, stored, after);
  const portId = useId();
  const httpsId = useId();
  const sslportId = useId();
  const certificateId = useId();
  const certificateProblemId = useId();
  const httpsOnlyId = useId();
  const httpsOnlyProblemId = useId();
  const timeoutId = useId();
  const busy = save.running || review !== null;

  const edit = (change: Partial<WebDraft>) => {
    save.reset();
    form.edit(change);
  };

  const problemOf = (field: WebProblem["field"]): string | undefined =>
    form.problems[field];

  const list = certificates.data?.data ?? [];
  const dateFormat = dateTimeFormat({
    dateStyle: "medium",
  });
  const certificateName = (c: SslCertificate) =>
    c.comment.trim() !== ""
      ? c.comment
      : c.name.trim() !== ""
        ? c.name
        : t("system.web.certificateUnnamed");
  const certificateWords = (c: SslCertificate) => {
    if (c.validto <= 0) {
      return certificateName(c);
    }
    const date = dateFormat.format(c.validto * 1000);
    return `${certificateName(c)}, ${
      c.validto * 1000 < Date.now()
        ? t("system.web.expired", { date })
        : t("system.web.validUntil", { date })
    }`;
  };
  const certificateText = (ref: string) => {
    if (ref === "") {
      return t("system.web.certificateNone");
    }
    const found = list.find((c) => c.uuid === ref);
    return found === undefined ? ref : certificateName(found);
  };
  const onOff = (on: boolean) =>
    on ? t("services.switch.on") : t("services.switch.off");

  /** The written values in words, for the review's table. */
  const rowsFor = (
    now: WebGuiSettings,
    request: WebGuiSetSettingsRequest,
  ): NowAfterRow[] => {
    const all: (NowAfterRow & { id: WebField })[] = [
      {
        id: "port",
        label: t("system.web.port"),
        now: String(now.port),
        after: String(request.port),
        changed: now.port !== request.port,
      },
      {
        id: "enablessl",
        label: t("system.web.https"),
        now: onOff(now.enablessl),
        after: onOff(request.enablessl),
        changed: now.enablessl !== request.enablessl,
      },
      {
        id: "sslport",
        label: t("system.web.sslport"),
        now: String(now.sslport),
        after: String(request.sslport),
        changed: now.sslport !== request.sslport,
      },
      {
        id: "sslcertificateref",
        label: t("system.web.certificate"),
        now: certificateText(now.sslcertificateref),
        after: certificateText(request.sslcertificateref),
        changed: now.sslcertificateref !== request.sslcertificateref,
      },
      {
        id: "forcesslonly",
        label: t("system.web.httpsOnly"),
        now: onOff(now.forcesslonly),
        after: onOff(request.forcesslonly),
        changed: now.forcesslonly !== request.forcesslonly,
      },
      {
        id: "timeout",
        label: t("system.web.timeout"),
        now: timeoutWords(now.timeout),
        after: timeoutWords(request.timeout),
        changed: now.timeout !== request.timeout,
      },
    ];
    return all.filter((row) => row.changed);
  };

  /** Read just before the write: only the fields changed here are replaced. */
  const readNow = () =>
    queryClient.fetchQuery({
      ...getWebGuiGetSettingsQueryOptions(),
      staleTime: 0,
      retry: false,
    });

  const written = async (request: WebGuiSetSettingsRequest) => {
    await setWeb.mutateAsync({ data: request });
    recordWebSaved();
    await queryClient
      .invalidateQueries({ queryKey: getWebGuiGetSettingsQueryKey() })
      .catch(() => undefined);
  };

  const done = () => {
    form.discard();
    toast.show({ title: t("services.save.saved") });
  };

  const onSave = () => {
    void save.save({
      problems: [],
      steps: [{ id: "web", label: t("system.web.save.step") }],
      write: async () => {
        const now = await readNow();
        await written(webRequest(now, stored, values));
      },
      onSaved: done,
    });
  };

  const onReview = async () => {
    if (move === null) {
      return;
    }
    save.reset();
    setReview({ phase: { kind: "checking" } });
    try {
      const now = await readNow();
      const request = webRequest(now, stored, values);
      setReview({
        phase: { kind: "confirm" },
        request,
        move: pageMove(location, now, request) ?? move,
        rows: rowsFor(now, request),
      });
    } catch (error) {
      setReview({
        phase: {
          kind: "refused",
          title: t("system.web.review.checkingTitle"),
          body: (
            <>
              <p>{t("system.web.review.readFailed")}</p>
              {isRpcError(error) ? (
                <ServerMessage label={t("app.serverMessage")}>
                  {error.message}
                </ServerMessage>
              ) : null}
            </>
          ),
        },
      });
    }
  };

  const onConfirm = async () => {
    const request = review?.request;
    if (review === null || request === undefined) {
      return;
    }
    setReview({ ...review, phase: { kind: "confirm", running: true } });
    try {
      await written(request);
      setReview(null);
      done();
    } catch (error) {
      setReview({ ...review, phase: { kind: "confirm" }, error });
    }
  };

  const words = (() => {
    const text = new Intl.ListFormat(i18n.language, {
      style: "long",
      type: "conjunction",
    }).format(
      changed.map((field) => {
        const word = CHANGE_WORD[field];
        const on =
          field === "enablessl"
            ? values.enablessl
            : field === "forcesslonly"
              ? values.forcesslonly
              : true;
        return t(on ? word.on : word.off);
      }),
    );
    return text === ""
      ? ""
      : `${text.charAt(0).toUpperCase()}${text.slice(1)}.`;
  })();
  const cuts: { id: string; text: string }[] = [];
  if (move !== null) {
    cuts.push({
      id: "moves",
      text: t("system.web.save.moves", { url: move.url }),
    });
  } else if (after !== null && newCertificateHere(location, stored, after)) {
    cuts.push({ id: "certificate", text: t("system.web.save.certificateCut") });
  }

  const timeouts = timeoutChoices(stored.timeout);
  const timeoutItems = timeouts.map((m) => ({
    value: String(m),
    label: timeoutWords(m),
  }));
  const certificateItems = list.map((c) => ({
    value: c.uuid,
    label: certificateWords(c),
  }));
  const portProblem = problemOf("port");
  const sslportProblem = problemOf("sslport");
  const certificateProblem = problemOf("sslcertificateref");
  const httpsOnlyProblem = problemOf("forcesslonly");
  // A switch only switches (owner, 2026-12-24): HTTPS's port, certificate and HTTPS only stay in
  // view and are disabled while HTTPS is off. HTTPS only stays usable with HTTPS off while it is on:
  // its refusal must be reachable to fix.
  const httpsOff = !values.enablessl;
  const httpsOnlyOff = httpsOff && !values.forcesslonly;

  return (
    <>
      <form
        noValidate
        aria-label={t("system.web.title")}
        className="flex flex-col gap-group"
        onSubmit={(event) => {
          event.preventDefault();
          if (refusals.length > 0 || count === 0) {
            return;
          }
          if (move === null) {
            onSave();
          } else {
            void onReview();
          }
        }}
      >
        <LeaveGuard when={count > 0 && !busy} />
        <FitHeight contentClassName={SETTING_FORM}>
          <ServiceSettingRow
            label={t("system.web.port")}
            about={t("system.web.portAbout")}
          >
            <Field invalid={portProblem === undefined ? undefined : true}>
              <FieldLabel className="sr-only">
                {t("system.web.port")}
              </FieldLabel>
              <FieldControl
                id={portId}
                width="number"
                inputMode="numeric"
                autoComplete="off"
                readOnly={busy}
                value={values.port}
                className="tabular-nums"
                onChange={(event) => edit({ port: event.target.value })}
              />
              {portProblem === undefined ? null : (
                <FieldError>{portProblem}</FieldError>
              )}
            </Field>
          </ServiceSettingRow>
          <ServiceSettingRow
            label={t("system.web.https")}
            about={t("system.web.httpsAbout")}
            labelFor={httpsId}
            reason={
              httpsOff
                ? t("settings.dependentsOff", { name: t("system.web.https") })
                : undefined
            }
          >
            <Switch
              id={httpsId}
              checked={values.enablessl}
              readOnly={busy}
              onCheckedChange={(enablessl) => edit({ enablessl })}
            />
          </ServiceSettingRow>
          <SettingDependents disabled={httpsOff}>
            <ServiceSettingRow
              label={t("system.web.sslport")}
              about={t("system.web.sslportAbout")}
            >
              <Field
                disabled={httpsOff}
                invalid={sslportProblem === undefined ? undefined : true}
              >
                <FieldLabel className="sr-only">
                  {t("system.web.sslport")}
                </FieldLabel>
                <FieldControl
                  id={sslportId}
                  width="number"
                  inputMode="numeric"
                  autoComplete="off"
                  readOnly={busy}
                  value={values.sslport}
                  className="tabular-nums"
                  onChange={(event) => edit({ sslport: event.target.value })}
                />
                {sslportProblem === undefined ? null : (
                  <FieldError>{sslportProblem}</FieldError>
                )}
              </Field>
            </ServiceSettingRow>
            <ServiceSettingRow
              label={t("system.web.certificate")}
              about={t("system.web.certificateAbout")}
            >
              <div className="flex max-w-full flex-col items-start gap-1.5">
                <Select
                  items={certificateItems}
                  value={
                    values.sslcertificateref === ""
                      ? null
                      : values.sslcertificateref
                  }
                  readOnly={busy}
                  disabled={httpsOff}
                  onValueChange={(ref) => {
                    if (typeof ref === "string") {
                      edit({ sslcertificateref: ref });
                    }
                  }}
                >
                  <SelectTrigger
                    id={certificateId}
                    aria-label={t("system.web.certificate")}
                    aria-invalid={
                      certificateProblem === undefined ? undefined : true
                    }
                    aria-describedby={
                      certificateProblem === undefined
                        ? undefined
                        : certificateProblemId
                    }
                    placeholder={t("system.web.certificateNone")}
                    width="wide"
                    className="max-w-full"
                  />
                  <SelectContent>
                    {certificateItems.map((item) => (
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
                {certificateProblem === undefined ? null : (
                  <RowRefusal id={certificateProblemId}>
                    {certificateProblem}
                  </RowRefusal>
                )}
                {certificates.isError ? (
                  <RowRefusal id={`${certificateProblemId}-read`}>
                    {t("system.web.certificatesFailed")}
                  </RowRefusal>
                ) : certificates.data !== undefined && list.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    {t("system.web.noCertificates")}
                  </p>
                ) : null}
                <Link
                  to="/system/certificate"
                  className="text-sm text-link underline underline-offset-3"
                >
                  {t("system.web.manageCertificates")}
                </Link>
              </div>
            </ServiceSettingRow>
          </SettingDependents>
          <SettingDependents disabled={httpsOnlyOff}>
            <ServiceSettingRow
              label={t("system.web.httpsOnly")}
              about={t("system.web.httpsOnlyAbout")}
              labelFor={httpsOnlyId}
            >
              <div className="flex flex-col items-end">
                <Switch
                  id={httpsOnlyId}
                  checked={values.forcesslonly}
                  readOnly={busy}
                  disabled={httpsOnlyOff}
                  aria-describedby={
                    httpsOnlyProblem === undefined
                      ? undefined
                      : httpsOnlyProblemId
                  }
                  onCheckedChange={(forcesslonly) => edit({ forcesslonly })}
                />
                {httpsOnlyProblem === undefined ? null : (
                  <RowRefusal id={httpsOnlyProblemId}>
                    {httpsOnlyProblem}
                  </RowRefusal>
                )}
              </div>
            </ServiceSettingRow>
          </SettingDependents>
          <ServiceSettingRow
            label={t("system.web.timeout")}
            about={t("system.web.timeoutAbout")}
            warning={
              values.timeout === 0 || values.timeout === ONE_DAY
                ? t("system.web.timeoutWarn")
                : undefined
            }
          >
            <Select
              items={timeoutItems}
              value={String(values.timeout)}
              readOnly={busy}
              onValueChange={(minutes) => {
                if (typeof minutes === "string") {
                  edit({ timeout: Number(minutes) });
                }
              }}
            >
              <SelectTrigger
                width={selectWidthFor(timeoutItems.map((item) => item.label))}
                id={timeoutId}
                aria-label={t("system.web.timeout")}
              />
              <SelectContent>
                {timeoutItems.map((item) => (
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
        </FitHeight>
        <ServiceSaveBar
          count={count}
          words={words}
          cuts={cuts}
          flow={save.flow}
          review={move !== null}
          saveLabel={move === null ? undefined : t("netChange.review")}
          blocked={
            problems.length > 0
              ? problems.map((p) => t(p.code)).join(" ")
              : refusals.length > 0
                ? refusals.join(" ")
                : undefined
          }
          onSave={() => {
            if (move === null) {
              onSave();
            } else {
              void onReview();
            }
          }}
          onDiscard={() => {
            save.reset();
            form.discard();
          }}
        />
      </form>
      <CheckedDialog
        open={review !== null}
        onClose={() => setReview(null)}
        phase={review?.phase ?? { kind: "checking" }}
        checkingTitle={t("system.web.review.checkingTitle")}
        checkingLabel={t("system.web.review.checking")}
        title={t("system.web.review.title")}
        description={
          <p>
            <Trans
              i18nKey="system.web.review.body"
              values={{ url: (review?.move ?? move)?.url ?? "" }}
              components={{
                new: (
                  <ExternalLink
                    href={(review?.move ?? move)?.url ?? ""}
                    newTabLabel={t("app.newTab")}
                    className="font-mono [overflow-wrap:anywhere]"
                  />
                ),
              }}
            />
          </p>
        }
        destructive
        typed={{
          confirmText: "move",
          prompt: t("system.web.review.type"),
          hint: t("system.web.review.typeHint"),
        }}
        confirmLabel={t("system.web.review.confirm")}
        recheckingLabel={t("system.web.review.checking")}
        runningLabel={t("system.web.review.running")}
        cancelLabel={t("system.web.review.cancel")}
        closeLabel={t("system.web.review.close")}
        error={
          review?.error === undefined ? undefined : (
            <>
              <p className="font-medium text-critical-label">
                {t("system.web.review.failed")}
              </p>
              {isRpcError(review.error) ? (
                <ServerMessage label={t("app.serverMessage")}>
                  {review.error.message}
                </ServerMessage>
              ) : null}
            </>
          )
        }
        onConfirm={() => void onConfirm()}
      >
        {review?.rows === undefined || review.rows.length === 0 ? null : (
          <NowAfterTable
            rows={review.rows}
            labels={{
              name: t("system.web.tableName"),
              setting: t("system.web.setting"),
              now: t("system.web.now"),
              after: t("system.web.after"),
              unchanged: t("system.web.unchanged"),
            }}
          />
        )}
      </CheckedDialog>
    </>
  );
}
