// SPDX-License-Identifier: GPL-3.0-or-later
// The proxy settings in place (phase 5 network design 12.2, 12.3, 0.6, 0.9; redesign-network 8):
// three rows, HTTP, HTTPS and FTP, each a switch and its Host, Port and User name in one line, sized to
// their content, with "Password: Set" or a field for a new one. A switch only switches (owner,
// 2026-12-24): the fields stay in view, disabled while it is off, with one line that says why. One
// save bar counts the changes. OMV replaces the whole object and needs every stored password on each save, and this
// page never holds one, so the bar shows a field for each stored password, "Type the HTTP proxy
// password again", with "Remove it" beside it; Save is unavailable until each is typed or removed.
// Saving is Not affected for this page (0.5): straight to the band. The settings are read again just
// before the save (R4). The settings are in the form layer, with proxyModel's checks for their words and
// the contract's schema for Network.setProxy under them. A typed password never enters the form's
// state (useSecretField, one per proxy): it lives only until the request ends, whatever its outcome,
// and goes on Discard and when its stored password is removed; the write keeps nothing in the mutation
// cache (useNetworkApi) and the reply carries none.
import { NetworkSetProxyRequestSchema } from "@atrium-ui/react-api-omv/forms";
import { isRpcError } from "@atrium-ui/react-api-omv/transport";
import {
  Button,
  Field,
  FieldControl,
  FieldError,
  FieldLabel,
  FitHeight,
  InlineAlert,
  NumberField,
  SecretField,
  ServerMessage,
  SettingReason,
  Switch,
  useToast,
} from "@atrium-ui/react-ui-components";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Trans, useTranslation } from "react-i18next";
import { contractAccepts } from "../../forms/contractRefuses.ts";
import {
  useAtriumForm,
  type FieldProblems,
} from "../../forms/useAtriumForm.ts";
import {
  useSecretField,
  type SecretField as Secret,
} from "../../forms/useSecretField.ts";
import { useNetworkApi } from "../../hooks/useNetworkApi.ts";
import type { PageLocation } from "../../network/connection.ts";
import type { ProxyKind, ProxySettings } from "../../network/dto.ts";
import type { Impact } from "../../network/impact.ts";
import {
  checkProxy,
  PROXY_KINDS,
  proxyDraft,
  setProxyRequest,
  type PasswordDraft,
  type ProxyCardDraft,
  type ProxyDraft,
  type ProxyProblem,
} from "../../network/proxyModel.ts";
import { NodeSlot } from "../atoms/NodeSlot.tsx";
import { LeaveGuard } from "../molecules/LeaveGuard.tsx";
import {
  SETTING_CONTROL,
  SETTING_FORM,
  SETTING_LABEL,
  SETTING_ROW,
} from "../molecules/ServiceSettingRow.tsx";
import { NetworkSaveBar } from "./NetworkSaveBar.tsx";

/** A field of one proxy's row whose problem shows under it, by its place in the draft. */
type ProxyField = `${ProxyKind}.${"host" | "port"}`;

/**
 * The layer's name for a row's field. The layer keeps problems and blurs by name; these are the
 * draft's own nested paths, which its types (top-level fields only) do not list.
 */
const fieldName = (field: ProxyField) =>
  field as string as keyof ProxyDraft & string;

const NO_IMPACT: Impact = { class: "none", findings: [] };

/** The fifteen fields as read, for "changed since you opened it" (R4). */
const sameRead = (a: ProxySettings, b: ProxySettings): boolean =>
  PROXY_KINDS.every(
    (k) =>
      a[`${k}enable`] === b[`${k}enable`] &&
      a[`${k}host`] === b[`${k}host`] &&
      a[`${k}port`] === b[`${k}port`] &&
      a[`${k}username`] === b[`${k}username`] &&
      Boolean(a[`${k}password`]) === Boolean(b[`${k}password`]),
  );

/** The draft with the passwords typed now: what the checks and the request take (never stored). */
function withTyped(
  draft: ProxyDraft,
  typed: Record<ProxyKind, string>,
): ProxyDraft {
  const fill = (kind: ProxyKind): ProxyCardDraft => {
    const card = draft[kind];
    const p = card.password;
    if (!p.stored) {
      return { ...card, password: { stored: false, typed: typed[kind] } };
    }
    return p.choice === "keep"
      ? { ...card, password: { ...p, typed: typed[kind] } }
      : card;
  };
  return { http: fill("http"), https: fill("https"), ftp: fill("ftp") };
}

/** Every password back to its first state: none typed, no choice made (0.6). */
function withoutPasswords(draft: ProxyDraft): ProxyDraft {
  const clear = (p: PasswordDraft): PasswordDraft =>
    p.stored ? { stored: true, choice: null } : { stored: false, typed: "" };
  return {
    http: { ...draft.http, password: clear(draft.http.password) },
    https: { ...draft.https, password: clear(draft.https.password) },
    ftp: { ...draft.ftp, password: clear(draft.ftp.password) },
  };
}

/** How many settings of a row differ from the stored ones: a stored password typed again is not one. */
function rowChanges(was: ProxyCardDraft, now: ProxyCardDraft): number {
  let count = 0;
  for (const key of ["enable", "host", "port", "username"] as const) {
    if (was[key] !== now[key]) {
      count += 1;
    }
  }
  const password = now.password;
  if (password.stored ? password.choice === "remove" : password.typed !== "") {
    count += 1;
  }
  return count;
}

export function ProxyForm({
  saved,
  location,
  onDirtyChange,
}: {
  saved: ProxySettings;
  location: PageLocation;
  /** The form holds unsaved work: the page stops reading again on focus. */
  onDirtyChange: (dirty: boolean) => void;
}) {
  const { t } = useTranslation();
  const api = useNetworkApi();
  const toast = useToast();
  const formRef = useRef<HTMLFormElement>(null);
  const saveRef = useRef<HTMLButtonElement>(null);
  // What the form was opened from: the settings read when the first edit was made (R4).
  const [opened, setOpened] = useState<ProxySettings | null>(null);
  // The passwords typed, one per proxy, apart from the form's state (UI-6).
  const http = useSecretField();
  const https = useSecretField();
  const ftp = useSecretField();
  const secrets: Record<ProxyKind, Secret> = { http, https, ftp };
  const typed = { http: http.value, https: https.value, ftp: ftp.value };
  const clearSecrets = () => {
    for (const kind of PROXY_KINDS) {
      secrets[kind].clear();
    }
  };
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<unknown>(null);
  const [changedSince, setChangedSince] = useState(false);
  const [askFocus, setAskFocus] = useState(0);

  const first = proxyDraft(opened ?? saved);
  const form = useAtriumForm<ProxyDraft>({
    defaultValues: first,
    validate: (shown) => {
      const problems: Partial<Record<ProxyField, string>> = {};
      for (const p of checkProxy(withTyped(shown, typed))) {
        if (p.field !== "passwords") {
          problems[`${p.kind}.${p.field}` as const] ??= t(p.code);
        }
      }
      // The contract's schema under the words, for what the checks let through.
      for (const kind of PROXY_KINDS) {
        const card = shown[kind];
        const entries = NetworkSetProxyRequestSchema.entries;
        const host = `${kind}.host` as const;
        const port = `${kind}.port` as const;
        if (
          problems[host] === undefined &&
          !contractAccepts(entries[`${kind}host` as const], card.host.trim())
        ) {
          problems[host] = t("forms.refused");
        }
        if (
          problems[port] === undefined &&
          !contractAccepts(
            entries[`${kind}port` as const],
            Number(card.port.trim()),
          )
        ) {
          problems[port] = t("forms.refused");
        }
      }
      return problems as FieldProblems<ProxyDraft>;
    },
  });
  // The draft with the passwords typed: what is counted, checked and sent.
  const values = withTyped(form.values, typed);
  const base = first;
  const changes = PROXY_KINDS.map((kind) => ({
    kind,
    count: rowChanges(base[kind], values[kind]),
  }));
  const count = changes.reduce((sum, c) => sum + c.count, 0);
  const dirty = count > 0;
  const problems = checkProxy(values);
  const need = problems.find(
    (p): p is Extract<ProxyProblem, { field: "passwords" }> =>
      p.field === "passwords",
  );

  useEffect(() => {
    onDirtyChange(dirty);
  }, [dirty, onDirtyChange]);

  useEffect(() => {
    if (askFocus === 0) {
      return;
    }
    formRef.current
      ?.querySelector<HTMLElement>('[aria-invalid="true"]')
      ?.focus();
  }, [askFocus]);

  /** The first edit fixes what the form was opened from. */
  const begin = () => {
    setChangedSince(false);
    setFailure(null);
    setOpened((o) => o ?? saved);
  };
  const editCard = (kind: ProxyKind, change: Partial<ProxyCardDraft>) => {
    begin();
    form.set((current) => ({
      ...current,
      [kind]: { ...current[kind], ...change },
    }));
  };
  /** A password typed: the secret takes it; a stored one's choice becomes "type it again". */
  const typePassword = (kind: ProxyKind, text: string) => {
    begin();
    secrets[kind].onChange(text);
    const password = form.values[kind].password;
    if (password.stored && password.choice !== "keep") {
      editCard(kind, { password: { stored: true, choice: "keep", typed: "" } });
    }
  };
  /** A stored password's choice: removed or undone, the typed one goes (its question changed). */
  const choosePassword = (kind: ProxyKind, choice: "remove" | null) => {
    secrets[kind].clear();
    editCard(kind, { password: { stored: true, choice } });
  };

  const fieldError = (kind: ProxyKind, field: "host" | "port") => {
    const name = fieldName(`${kind}.${field}` as const);
    return form.checked(name) ? form.problems[name] : undefined;
  };
  const blur = (field: ProxyField) => form.blur(fieldName(field));

  /** Back to what the server holds: no draft, nothing typed. */
  const rest = () => {
    form.discard();
    setOpened(null);
  };
  const discard = () => {
    rest();
    setFailure(null);
    setChangedSince(false);
    clearSecrets();
  };

  const save = async () => {
    if (saving || !dirty || need !== undefined || opened === null) {
      return;
    }
    if (!form.valid || problems.length > 0) {
      form.attempt();
      setAskFocus((n) => n + 1);
      return;
    }
    setSaving(true);
    setFailure(null);
    setChangedSince(false);
    try {
      const now = await api.rereads.proxy();
      if (!sameRead(now, opened)) {
        rest();
        setChangedSince(true);
        return;
      }
      await api.setProxy(setProxyRequest(values));
      rest();
      toast.show({ title: t("proxy.saved") });
    } catch (cause) {
      setFailure(cause);
      form.set((current) => withoutPasswords(current));
    } finally {
      setSaving(false);
      clearSecrets();
    }
  };

  const kindName = (kind: ProxyKind) => t(`proxy.${kind}`);
  const stored = PROXY_KINDS.filter((kind) => values[kind].password.stored);

  // The stored passwords the save needs (network 0.6, 12.3): each typed again or removed.
  const passwords: ReactNode =
    stored.length === 0 ? undefined : (
      <div className="flex flex-col gap-3">
        {stored.map((kind) => {
          const password = values[kind].password;
          if (!password.stored) {
            return null;
          }
          return password.choice === "remove" ? (
            <p
              key={kind}
              className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm"
            >
              <span>{t("proxy.removed", { kind: kindName(kind) })}</span>
              <Button
                variant="neutral"
                size="sm"
                disabled={saving}
                onClick={() => choosePassword(kind, null)}
              >
                {t("proxy.undoRemove")}
              </Button>
            </p>
          ) : (
            <div key={kind} className="flex flex-wrap items-end gap-2">
              <SecretField
                key={`${kind}-${String(secrets[kind].key)}`}
                label={t("proxy.again", { kind: kindName(kind) })}
                revealLabel={t("password.show")}
                disabled={saving}
                error={
                  form.tried && need?.list.includes(kind) === true
                    ? t("proxy.needPassword")
                    : undefined
                }
                className="w-[18rem] max-w-full"
                onChange={(event) => typePassword(kind, event.target.value)}
              />
              <Button
                aria-label={t("proxy.removeName", { kind: kindName(kind) })}
                variant="neutral"
                disabled={saving}
                onClick={() => choosePassword(kind, "remove")}
              >
                {t("proxy.removeIt")}
              </Button>
            </div>
          );
        })}
      </div>
    );

  return (
    <form
      ref={formRef}
      noValidate
      aria-label={t("proxy.title")}
      className="flex flex-col gap-group"
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <LeaveGuard when={dirty} />
      <div className={SETTING_FORM}>
        {PROXY_KINDS.map((kind) => {
          const card = values[kind];
          const password = card.password;
          const headingId = `proxy-${kind}`;
          const reasonId = `proxy-${kind}-off`;
          const off = !card.enable;
          return (
            <section
              key={kind}
              data-proxy={kind}
              aria-labelledby={headingId}
              // A settings row: the kind in the first column, its switch and its fields beside it
              // from one left edge; the fields are disabled while the switch is off.
              className={SETTING_ROW}
            >
              <div
                className={`${SETTING_LABEL} flex min-h-control items-center`}
              >
                <h2
                  id={headingId}
                  className="text-base font-semibold text-foreground"
                >
                  {kindName(kind)}
                </h2>
              </div>
              <FitHeight
                className={SETTING_CONTROL}
                contentClassName="flex flex-col items-start gap-3"
              >
                <div className="flex flex-col items-start gap-line">
                  <div className="flex min-h-control items-center">
                    <Switch
                      aria-label={t("proxy.useFor", { kind: kindName(kind) })}
                      aria-describedby={card.enable ? undefined : reasonId}
                      checked={card.enable}
                      readOnly={saving}
                      onCheckedChange={(enable) => editCard(kind, { enable })}
                    />
                  </div>
                  {card.enable ? null : (
                    <SettingReason id={reasonId}>
                      {t("proxy.offReason", { kind: kindName(kind) })}
                    </SettingReason>
                  )}
                </div>
                <div className="flex flex-wrap items-start gap-x-4 gap-y-3">
                  <Field
                    disabled={off}
                    invalid={fieldError(kind, "host") ? true : undefined}
                  >
                    <FieldLabel>{t("proxy.host")}</FieldLabel>
                    <FieldControl
                      value={card.host}
                      placeholder="proxy.example.org"
                      dir="ltr"
                      autoComplete="off"
                      autoCapitalize="none"
                      spellCheck={false}
                      readOnly={saving}
                      className="w-[24ch] max-w-full font-mono"
                      onChange={(event) =>
                        editCard(kind, { host: event.target.value })
                      }
                      onBlur={() => blur(`${kind}.host`)}
                    />
                    {fieldError(kind, "host") ? (
                      <FieldError>{fieldError(kind, "host")}</FieldError>
                    ) : null}
                  </Field>
                  <NumberField
                    label={t("proxy.port")}
                    hint={t("proxy.portHint")}
                    hintKind="rule"
                    value={card.port}
                    onValueChange={(port) => editCard(kind, { port })}
                    onBlur={() => blur(`${kind}.port`)}
                    error={fieldError(kind, "port")}
                    readOnly={saving}
                    disabled={off}
                    inputClassName="w-[8ch] min-w-24"
                  />
                  <Field disabled={off}>
                    <FieldLabel>{t("proxy.user")}</FieldLabel>
                    <FieldControl
                      value={card.username}
                      dir="auto"
                      autoComplete="off"
                      autoCapitalize="none"
                      spellCheck={false}
                      readOnly={saving}
                      className="w-[16ch] max-w-full"
                      onChange={(event) =>
                        editCard(kind, { username: event.target.value })
                      }
                    />
                  </Field>
                  {password.stored ? (
                    <p className="self-end pb-2 text-sm text-muted-foreground">
                      {t("proxy.passwordSet")}
                    </p>
                  ) : (
                    <SecretField
                      key={`${kind}-${String(secrets[kind].key)}`}
                      label={t("proxy.password")}
                      hint={t("proxy.passwordHint")}
                      hintKind="rule"
                      revealLabel={t("password.show")}
                      disabled={saving || off}
                      className="w-[16rem] max-w-full"
                      onChange={(event) =>
                        typePassword(kind, event.target.value)
                      }
                    />
                  )}
                </div>
              </FitHeight>
            </section>
          );
        })}
      </div>
      <NetworkSaveBar
        count={count}
        words={t("network.save.changed", {
          list: changes
            .filter((c) => c.count > 0)
            .map((c) => kindName(c.kind))
            .join(", "),
        })}
        impact={NO_IMPACT}
        location={location}
        saving={saving}
        saveRef={saveRef}
        onSave={() => void save()}
        onDiscard={discard}
        extra={dirty ? passwords : undefined}
        blocked={
          need === undefined ? undefined : (
            <Trans
              i18nKey="proxy.needPasswords"
              components={{
                list: <NodeSlot value={need.list.map(kindName).join(", ")} />,
              }}
            />
          )
        }
        notice={
          failure !== null ? (
            <InlineAlert tone="critical" title={t("proxy.saveFailed")}>
              {isRpcError(failure) ? (
                <ServerMessage label={t("app.serverMessage")}>
                  {failure.message}
                </ServerMessage>
              ) : null}
            </InlineAlert>
          ) : changedSince ? (
            <InlineAlert tone="neutral" icon="warning">
              {t("proxy.changedSince")}
            </InlineAlert>
          ) : undefined
        }
      />
    </form>
  );
}
