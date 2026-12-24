// SPDX-License-Identifier: GPL-3.0-or-later
// The proxy settings in place (phase 5 network design 12.2, 12.3, 0.6, 0.9; redesign-network 8):
// three rows, HTTP, HTTPS and FTP, each a switch and its Host, Port and User name in one line, sized to
// their content, with "Password: Set" or a field for a new one. A switch only switches (owner,
// 2026-12-24): the fields stay in view, disabled while it is off, with one line that says why. One
// save bar counts the changes. OMV replaces the whole object and needs every stored password on each save, and this
// page never holds one, so the bar shows a field for each stored password, "Type the HTTP proxy
// password again", with "Remove it" beside it; Save is unavailable until each is typed or removed.
// Saving is Not affected for this page (0.5): straight to the band. The settings are read again just
// before the save (R4). Typed passwords live in form state only until the request ends, whatever its
// outcome; the write keeps nothing in the mutation cache (useNetworkApi) and the reply carries none.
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

/** What the form was opened from, and what has been typed since. */
interface Editing {
  base: ProxySettings;
  values: ProxyDraft;
}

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
  const [editing, setEditing] = useState<Editing | null>(null);
  // A new key empties every password field after a request or a discard (SecretField holds no value).
  const [secretsKey, setSecretsKey] = useState(0);
  const [tried, setTried] = useState(false);
  const [blurred, setBlurred] = useState<ReadonlySet<string>>(() => new Set());
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<unknown>(null);
  const [changedSince, setChangedSince] = useState(false);
  const [askFocus, setAskFocus] = useState(0);

  const first = proxyDraft(saved);
  const values = editing?.values ?? first;
  const base = editing === null ? first : proxyDraft(editing.base);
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

  const editCard = (kind: ProxyKind, change: Partial<ProxyCardDraft>) => {
    setChangedSince(false);
    setFailure(null);
    setEditing((e) => {
      const from = e?.base ?? saved;
      const current = e?.values ?? proxyDraft(from);
      return {
        base: from,
        values: { ...current, [kind]: { ...current[kind], ...change } },
      };
    });
  };

  const fieldError = (kind: ProxyKind, field: "host" | "port") => {
    const shown = tried || blurred.has(`${kind}.${field}`);
    const found = problems.find(
      (p) => p.field === field && "kind" in p && p.kind === kind,
    );
    return shown && found !== undefined ? t(found.code) : undefined;
  };
  const blur = (key: string) =>
    setBlurred((b) => (b.has(key) ? b : new Set([...b, key])));

  const discard = () => {
    setEditing(null);
    setTried(false);
    setBlurred(new Set());
    setFailure(null);
    setChangedSince(false);
    setSecretsKey((k) => k + 1);
  };

  const save = async () => {
    if (saving || !dirty || need !== undefined || editing === null) {
      return;
    }
    if (problems.length > 0) {
      setTried(true);
      setAskFocus((n) => n + 1);
      return;
    }
    setSaving(true);
    setFailure(null);
    setChangedSince(false);
    try {
      const now = await api.rereads.proxy();
      if (!sameRead(now, editing.base)) {
        setEditing(null);
        setChangedSince(true);
        return;
      }
      await api.setProxy(setProxyRequest(editing.values));
      setEditing(null);
      setTried(false);
      setBlurred(new Set());
      toast.show({ title: t("proxy.saved") });
    } catch (cause) {
      setFailure(cause);
      setEditing((e) =>
        e === null ? null : { ...e, values: withoutPasswords(e.values) },
      );
    } finally {
      setSaving(false);
      setSecretsKey((k) => k + 1);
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
                onClick={() =>
                  editCard(kind, { password: { stored: true, choice: null } })
                }
              >
                {t("proxy.undoRemove")}
              </Button>
            </p>
          ) : (
            <div key={kind} className="flex flex-wrap items-end gap-2">
              <SecretField
                key={`${kind}-${String(secretsKey)}`}
                label={t("proxy.again", { kind: kindName(kind) })}
                revealLabel={t("password.show")}
                disabled={saving}
                error={
                  tried && need?.list.includes(kind) === true
                    ? t("proxy.needPassword")
                    : undefined
                }
                className="w-[18rem] max-w-full"
                onChange={(event) =>
                  editCard(kind, {
                    password: {
                      stored: true,
                      choice: "keep",
                      typed: event.target.value,
                    },
                  })
                }
              />
              <Button
                aria-label={t("proxy.removeName", { kind: kindName(kind) })}
                variant="neutral"
                disabled={saving}
                onClick={() =>
                  editCard(kind, {
                    password: { stored: true, choice: "remove" },
                  })
                }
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
                      key={`${kind}-${String(secretsKey)}`}
                      label={t("proxy.password")}
                      hint={t("proxy.passwordHint")}
                      hintKind="rule"
                      revealLabel={t("password.show")}
                      disabled={saving || off}
                      className="w-[16rem] max-w-full"
                      onChange={(event) =>
                        editCard(kind, {
                          password: {
                            stored: false,
                            typed: event.target.value,
                          },
                        })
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
