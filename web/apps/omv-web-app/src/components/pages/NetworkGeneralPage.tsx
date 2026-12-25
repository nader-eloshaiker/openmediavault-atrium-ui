// SPDX-License-Identifier: GPL-3.0-or-later
// Network > General, "Name of this NAS" (phase 5 network design 2; 0.5's first rows, 0.8, 0.9, P15,
// D13), for administrators: the name and the domain in one settings form, how other computers find
// the NAS now, and, while the values differ from the stored ones, what a new name changes for them
// (2.3). The name is sent in lower case. When the page was opened by the old name the change Moves
// this page: Save reads "Review the change…" and opens the change flow in place (1.4); otherwise it
// is an ordinary save to the band. The stored values are read again just before every save (R4), and
// the connection with them. A normal user who types the address gets the "only administrators" page,
// and nothing is called.
import { NetworkSetGeneralSettingsRequestSchema } from "@atrium-ui/react-api-omv/forms";
import { isRpcError } from "@atrium-ui/react-api-omv/transport";
import {
  Card,
  CopyButton,
  Dialog,
  DialogContent,
  Field,
  FieldControl,
  FieldError,
  FieldHint,
  FieldLabel,
  FieldRule,
  InlineAlert,
  IsolatedIdentifier,
  Page,
  PageHeader,
  PageSection,
  ServerMessage,
  Skeleton,
  useToast,
  type NowAfterRow,
} from "@atrium-ui/react-ui-components";
import { useId, useRef, useState, type ReactNode } from "react";
import { Trans, useTranslation } from "react-i18next";
import { inertBidi } from "../../format/isolate.ts";
import { contractRefuses } from "../../forms/contractRefuses.ts";
import { useAtriumForm, type AtriumForm } from "../../forms/useAtriumForm.ts";
import { useNetworkPending } from "../../hooks/useInterfacesPageReads.ts";
import { useNetworkApi } from "../../hooks/useNetworkApi.ts";
import {
  useConnection,
  useGeneralSettings,
  useWebPortsSettings,
} from "../../hooks/useNetworkReads.ts";
import { useNetworkWords } from "../../hooks/useNetworkWords.ts";
import { useNetworkWrites } from "../../hooks/useNetworkWrites.ts";
import { confirmationFor } from "../../network/changeFlow.ts";
import {
  type Connection,
  type PageLocation,
} from "../../network/connection.ts";
import type { GeneralSettings } from "../../network/dto.ts";
import {
  checkDomain,
  checkHostname,
  foundAs,
  generalChanged,
  generalRequest,
  nameEffects,
  type DomainProblem,
  type NameEffect,
  type NameProblem,
} from "../../network/generalModel.ts";
import { classifyNameChange, type Impact } from "../../network/impact.ts";
import { networkSession } from "../../network/networkSession.ts";
import { useSession } from "../../session/sessionContext.ts";
import { useMemoryStore } from "../../shell/memoryStore.ts";
import { PageTitle } from "../atoms/PageTitle.tsx";
import { PendingMark } from "../atoms/PendingMark.tsx";
import { LeaveGuard } from "../molecules/LeaveGuard.tsx";
import { ReadFailed } from "../molecules/ReadFailed.tsx";
import {
  SETTING_FORM,
  ServiceSettingRow,
} from "../molecules/ServiceSettingRow.tsx";
import {
  NetworkChangeFlow,
  type NetworkChange,
} from "../organisms/NetworkChangeFlow.tsx";
import { NetworkSaveBar } from "../organisms/NetworkSaveBar.tsx";
import { AdminOnlyPage } from "./AdminOnlyPage.tsx";

export function NetworkGeneralPage() {
  const { t } = useTranslation();
  const session = useSession();
  if (session.status !== "signedIn") {
    return null;
  }
  if (session.role !== "admin") {
    return <AdminOnlyPage title={t("netGeneral.title")} />;
  }
  return <General />;
}

const Value = ({ value }: { value: string }) => (
  <IsolatedIdentifier value={inertBidi(value)} />
);

function General() {
  const { t } = useTranslation();
  // The reader's values in the form layer: at rest the stored ones (so a new read shows through), and
  // a read on window focus never replaces what is being typed: it is off while there is a change.
  const [editing, setEditing] = useState(false);
  const [change, setChange] = useState<NetworkChange | null>(null);
  const focus = !editing && change === null;
  const general = useGeneralSettings({ focus });
  const stored = general.data;
  const form = useAtriumForm<GeneralSettings, GeneralProblem>({
    defaultValues:
      stored === undefined
        ? NO_NAME
        : { hostname: stored.hostname, domainname: stored.domainname },
    isDirty: (draft) => {
      if (stored === undefined) {
        return false;
      }
      const changed = generalChanged(stored, draft);
      return changed.hostname || changed.domainname;
    },
    validate: checkName,
    onDirtyChange: setEditing,
  });
  const { connection, location, refresh } = useConnection({ focus });
  const web = useWebPortsSettings({ focus });
  const pending = useNetworkPending();
  const memory = useMemoryStore(networkSession);

  let content: ReactNode;
  if (general.data === undefined && general.isError) {
    content = (
      <PageSection>
        <ReadFailed
          error={general.error}
          onRetry={() => void general.refetch()}
          retrying={general.isFetching}
        >
          {t("netGeneral.loadFailed")}
        </ReadFailed>
      </PageSection>
    );
  } else if (general.data === undefined) {
    content = (
      <PageSection>
        <Card className="flex max-w-xl flex-col gap-group p-4">
          <p role="status" aria-busy="true" className="text-muted-foreground">
            {t("netGeneral.loading")}
          </p>
          {[0, 1].map((i) => (
            <div key={i} className="flex flex-col gap-1.5">
              <Skeleton className="h-5 w-24" />
              <Skeleton className="h-9 w-full max-w-sm" />
            </div>
          ))}
        </Card>
      </PageSection>
    );
  } else {
    content = (
      <NameCard
        stored={general.data}
        form={form}
        connection={connection}
        location={location}
        refresh={refresh}
        https={web.data?.enablessl === true}
        pending={memory.nameSaved && pending.includes("hostname")}
        onReview={setChange}
      />
    );
  }
  // Review the change… opens the change flow in a dialog (redesign-network 2.4), the page's own.
  const flow =
    change === null ? null : (
      <Dialog open onOpenChange={() => undefined}>
        <DialogContent
          aria-label={t("iface.reviewDialog")}
          className="@container w-[min(48rem,calc(100vw-2rem))]"
        >
          <NetworkChangeFlow
            change={change}
            onBack={() => setChange(null)}
            onCancel={() => {
              setChange(null);
              form.discard();
            }}
            onDone={() => {
              setChange(null);
              form.discard();
            }}
          />
        </DialogContent>
      </Dialog>
    );

  return (
    <Page
      help="auto"
      helpLabel={t("help.landmark", { page: t("netGeneral.title") })}
      header={
        <PageHeader
          title={<PageTitle>{t("netGeneral.title")}</PageTitle>}
          about={t("network.term.hostname")}
        >
          {general.data === undefined ? null : (
            <NameAnswer
              stored={general.data}
              pending={memory.nameSaved && pending.includes("hostname")}
            />
          )}
        </PageHeader>
      }
    >
      {content}
      {flow}
    </Page>
  );
}

/** One line of "If you change it" (2.3), from generalModel's nameEffects. */
function NameEffectLine({ effect }: { effect: NameEffect }) {
  const { t } = useTranslation();
  switch (effect.code) {
    case "netGeneral.effect.smb":
      return (
        <Trans
          i18nKey="netGeneral.effect.smb"
          components={{
            unc: <Value value={effect.unc} />,
            smb: <Value value={effect.smb} />,
          }}
        />
      );
    case "netGeneral.effect.domain":
      return (
        <Trans
          i18nKey="netGeneral.effect.domain"
          components={{ fqdn: <Value value={effect.fqdn} /> }}
        />
      );
    case "netGeneral.effect.short":
      return (
        <Trans
          i18nKey="netGeneral.effect.short"
          components={{ short: <Value value={effect.short} /> }}
        />
      );
    case "netGeneral.effect.nfs":
    case "netGeneral.effect.bookmarks":
    case "netGeneral.effect.certificate":
    case "netGeneral.effect.router":
      return t(effect.code);
  }
}

/** The field a refusal from OMV names ("hostname: The value …"), if any. */
const fieldNamed = (message: string): "hostname" | "domainname" | null =>
  message.startsWith("hostname:")
    ? "hostname"
    : message.startsWith("domainname:")
      ? "domainname"
      : null;

/** A field's problem: the model's, or the contract refusing what the model let through. */
type GeneralProblem = NameProblem | DomainProblem | { code: "forms.refused" };

const NO_NAME: GeneralSettings = { hostname: "", domainname: "" };

/**
 * The name card's checks: generalModel's rules, then, once both pass, the contract's schema for
 * Network.setGeneralSettings on the request the page would send.
 */
function checkName(draft: GeneralSettings) {
  const hostname = checkHostname(draft.hostname) ?? undefined;
  const domainname = checkDomain(draft.domainname) ?? undefined;
  if (hostname !== undefined || domainname !== undefined) {
    return { hostname, domainname };
  }
  const refused = contractRefuses(
    NetworkSetGeneralSettingsRequestSchema,
    generalRequest(draft),
  );
  const word = { code: "forms.refused" } as const;
  return {
    hostname: refused.has("hostname") ? word : undefined,
    domainname: refused.has("domainname") ? word : undefined,
  };
}

function ProblemText({ problem }: { problem: GeneralProblem }) {
  const { t } = useTranslation();
  switch (problem.code) {
    case "forms.refused":
      return t("forms.refused");
    case "netGeneral.err.name":
      return t("netGeneral.err.name");
    case "netGeneral.err.domain":
      return t("netGeneral.err.domain");
    case "netGeneral.err.local":
      return t("netGeneral.err.local");
    case "netGeneral.err.reserved":
      return (
        <Trans
          i18nKey="netGeneral.err.reserved"
          components={{ value: <Value value={problem.value} /> }}
        />
      );
  }
}

/** The name card (2.2 item 4): one settings form (Phase 3's rules). */
function NameCard({
  stored,
  form,
  connection,
  location,
  refresh,
  https,
  pending,
  onReview,
}: {
  stored: GeneralSettings;
  form: AtriumForm<GeneralSettings, GeneralProblem>;
  connection: Connection;
  location: PageLocation;
  refresh: ReturnType<typeof useConnection>["refresh"];
  /** WebGui.getSettings has HTTPS on (2.3's certificate line). */
  https: boolean;
  /** This session saved the name and it is not applied yet. */
  pending: boolean;
  onReview: (change: NetworkChange) => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const api = useNetworkApi();
  const writes = useNetworkWrites();
  const words = useNetworkWords();
  const headingId = useId();
  const nameRef = useRef<HTMLInputElement>(null);
  const domainRef = useRef<HTMLInputElement>(null);
  const saveRef = useRef<HTMLButtonElement>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const value = form.values;
  const changed = generalChanged(stored, value);
  const dirty = changed.hostname || changed.domainname;
  const nameProblem = form.problems.hostname ?? null;
  const domainProblem = form.problems.domainname ?? null;
  const valid = nameProblem === null && domainProblem === null;
  const impact: Impact | null =
    dirty && valid ? classifyNameChange(connection, stored, value) : null;
  const serverMessage = isRpcError(error) ? error.message : null;
  const serverField = serverMessage === null ? null : fieldNamed(serverMessage);
  const effects = dirty ? nameEffects(stored, value, https) : [];
  const now = foundAs(stored);

  const edit = (next: Partial<GeneralSettings>) => {
    setError(null);
    form.edit(next);
  };
  const focusField = (field: "hostname" | "domainname") =>
    (field === "hostname" ? nameRef : domainRef).current?.focus();

  const save = async () => {
    if (saving) {
      return;
    }
    form.attempt();
    if (nameProblem !== null || domainProblem !== null) {
      focusField(nameProblem !== null ? "hostname" : "domainname");
      return;
    }
    if (!dirty) {
      return;
    }
    setSaving(true);
    setError(null);
    try {
      // Read, change, write (R4): the stored values and the connection, immediately before.
      const [before, reading] = await Promise.all([
        api.rereads.general(),
        refresh(),
      ]);
      const fresh = classifyNameChange(reading.connection, before, value);
      const request = generalRequest(value);
      if (fresh.class === "moves" || fresh.class === "mayCut") {
        onReview(nameChange(before, request, fresh));
        return;
      }
      await api.setGeneralSettings(request);
      form.discard();
      toast.show({ title: t("netGeneral.saved") });
      saveRef.current?.focus();
    } catch (failure) {
      setError(failure);
      const field = isRpcError(failure) ? fieldNamed(failure.message) : null;
      if (field !== null) {
        focusField(field);
      }
    } finally {
      setSaving(false);
    }
  };

  /** The change the flow reviews and writes (1.4): the name, Moves this page. */
  const nameChange = (
    before: GeneralSettings,
    request: GeneralSettings,
    classified: Impact,
  ): NetworkChange => {
    const moved = classified.findings.find(
      (f) => f.class === "moves" && f.effect === "netChange.effect.newName",
    );
    const rows: NowAfterRow[] = [
      {
        id: "hostname",
        label: t("netGeneral.name"),
        now: before.hostname,
        after: request.hostname,
        changed: before.hostname !== request.hostname,
      },
      {
        id: "domainname",
        label: t("netGeneral.domain"),
        now: before.domainname,
        after: request.domainname,
        changed: before.domainname !== request.domainname,
      },
    ];
    return {
      object: { kind: "name" },
      action: "name",
      rows: rows.filter((r) => r.changed),
      impact: classified,
      others: nameEffects(before, request, https).map((effect, i) => ({
        id: `${effect.code}:${String(i)}`,
        text: <NameEffectLine effect={effect} />,
      })),
      note: words.nameNote(before),
      confirmation: confirmationFor({ kind: "name" }, classified, {
        newHostname: request.hostname,
      }),
      write: writes.name({ before, request }),
      hostname: before.hostname,
      newName: moved?.class === "moves" ? moved.new : request.hostname,
    };
  };

  const fieldError = (
    field: "hostname" | "domainname",
    problem: GeneralProblem | null,
  ): ReactNode =>
    form.checked(field) && problem !== null ? (
      <FieldError>
        <ProblemText problem={problem} />
      </FieldError>
    ) : serverField === field && serverMessage !== null ? (
      <FieldError>{serverMessage}</FieldError>
    ) : null;

  const nameError = fieldError("hostname", nameProblem);
  const domainError = fieldError("domainname", domainProblem);

  const changedLabels = [
    ...(changed.hostname ? [t("netGeneral.name")] : []),
    ...(changed.domainname ? [t("netGeneral.domain")] : []),
  ];
  const discard = () => {
    form.discard();
    setError(null);
  };

  // Settings in place (redesign-network 2.3, 6): Hostname and Domain as settings rows, each 24
  // characters wide; one save bar (2.4) with what a new name changes for other computers.
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-group">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h2 id={headingId} className="text-section text-foreground">
          {t("netGeneral.section")}
        </h2>
        {pending ? <PendingMark /> : null}
      </div>
      <form
        noValidate
        className={SETTING_FORM}
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <ServiceSettingRow label={t("netGeneral.name")}>
          <Field invalid={nameError !== null ? true : undefined}>
            <FieldLabel className="sr-only">{t("netGeneral.name")}</FieldLabel>
            <FieldControl
              ref={nameRef}
              value={value.hostname}
              readOnly={saving}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              width="name"
              className="font-mono"
              onChange={(event) => edit({ hostname: event.target.value })}
              onBlur={() => form.blur("hostname")}
            />
            <FieldRule>{t("netGeneral.nameHint")}</FieldRule>
            {changed.hostname ? (
              <FieldHint
                kind="must-see"
                className="text-caption [overflow-wrap:anywhere]"
              >
                {t("iface.nowValue", { value: inertBidi(stored.hostname) })}
              </FieldHint>
            ) : null}
            {nameError}
          </Field>
        </ServiceSettingRow>
        <ServiceSettingRow
          label={t("netGeneral.domain")}
          about={t("network.term.domain", { host: now.host })}
        >
          <Field invalid={domainError !== null ? true : undefined}>
            <FieldLabel className="sr-only">
              {t("netGeneral.domain")}
            </FieldLabel>
            <FieldControl
              ref={domainRef}
              value={value.domainname}
              readOnly={saving}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="example.org"
              width="name"
              className="font-mono"
              onChange={(event) => edit({ domainname: event.target.value })}
              onBlur={() => form.blur("domainname")}
            />
            <FieldRule>{t("netGeneral.domainHint")}</FieldRule>
            {changed.domainname ? (
              <FieldHint
                kind="must-see"
                className="text-caption [overflow-wrap:anywhere]"
              >
                {t("iface.nowValue", {
                  value:
                    stored.domainname === ""
                      ? t("iface.inUseNone")
                      : inertBidi(stored.domainname),
                })}
              </FieldHint>
            ) : null}
            {domainError}
          </Field>
        </ServiceSettingRow>
        {serverMessage !== null && serverField === null ? (
          <InlineAlert tone="critical" title={t("netGeneral.saveFailed")}>
            <ServerMessage label={t("app.serverMessage")}>
              {serverMessage}
            </ServerMessage>
          </InlineAlert>
        ) : null}
      </form>
      <NetworkSaveBar
        count={changedLabels.length}
        words={t("network.save.changed", { list: changedLabels.join(", ") })}
        impact={impact ?? NO_IMPACT}
        location={location}
        others={effects.map((effect, i) => ({
          id: `${effect.code}:${String(i)}`,
          text: <NameEffectLine effect={effect} />,
        }))}
        saving={saving}
        saveRef={saveRef}
        onSave={() => void save()}
        onDiscard={discard}
      />
      <LeaveGuard when={dirty && !saving} />
    </section>
  );
}

const NO_IMPACT: Impact = { class: "none", findings: [] };

/**
 * The answer of the page (redesign-network 6): the name at the figure size in mono, its domain after
 * it in the secondary ink; under it the names other computers use, each with its copy button.
 */
function NameAnswer({
  stored,
  pending,
}: {
  stored: GeneralSettings;
  pending: boolean;
}) {
  const { t } = useTranslation();
  const found = foundAs(stored);
  const names = [
    found.host,
    found.local,
    found.unc,
    `smb://${found.host}`,
    ...(found.fqdn === null ? [] : [found.fqdn]),
  ];
  return (
    <div className="flex min-w-0 flex-col gap-group">
      <p className="flex flex-wrap items-baseline gap-x-3 text-figure">
        <span className="font-mono text-foreground [overflow-wrap:anywhere]">
          <IsolatedIdentifier value={inertBidi(found.host)} />
          {stored.domainname.trim() === "" ? null : (
            <span className="text-muted-foreground">
              .
              <IsolatedIdentifier value={inertBidi(stored.domainname.trim())} />
            </span>
          )}
        </span>
        {pending ? <PendingMark /> : null}
      </p>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        <span className="text-muted-foreground">
          {t("netGeneral.foundAsLabel")}
        </span>
        {names.map((name) => (
          <span key={name} className="inline-flex items-center gap-0.5">
            <span className="font-mono text-foreground">
              <IsolatedIdentifier value={inertBidi(name)} />
            </span>
            <CopyButton
              text={name}
              label={t("netGeneral.copyName", { name })}
              copiedLabel={t("common.copied")}
              selectedLabel={t("common.copySelected")}
            />
          </span>
        ))}
      </div>
    </div>
  );
}
