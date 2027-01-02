// SPDX-License-Identifier: GPL-3.0-or-later
// User name and password (style guide 4.2: 40px controls on the sign-in form). Paste and password
// managers work (autocomplete, WCAG 3.3.8). The password leaves form state the moment it is sent, and
// the mutation keeps no copy once it settles (UI-6): it is held apart in useSecretField (docs/design/
// forms.md 3), and the input keeps its node, so the focus stays where it is while the call runs. A
// failed sign-in is never retried (UI-14).
import {
  useSessionLogin,
  type SessionLoginReply,
} from "@atrium-ui/react-api-omv/generated";
import {
  Button,
  Field,
  FieldControl,
  FieldError,
  FieldLabel,
  InlineAlert,
  SecretField,
} from "@atrium-ui/react-ui-components";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { DEMO } from "../../demo.ts";
import { useSecretField } from "../../forms/useSecretField.ts";
import type { SignInNotice } from "../../session/sessionStore.ts";
import {
  signInProblemOf,
  type SignInProblem,
} from "../../session/signInProblem.ts";
import { focusWhenLive } from "../../shell/focusWhenLive.ts";
import { SignInProblemAlert } from "../molecules/SignInProblemAlert.tsx";

interface SignInFormProps {
  /** Why the form is showing, if there is something to say. */
  notice: SignInNotice | null;
  /** The server accepted the password: signed in, or a second factor is needed. */
  onReply: (reply: SessionLoginReply) => void;
}

const NOTICE_KEY = {
  ended: "signIn.endedNotice",
  restarted: "signIn.restartedNotice",
  signedOut: "signIn.signedOutNotice",
  challengeExpired: "signIn.challengeExpiredNotice",
} as const;

export function SignInForm({ notice, onReply }: SignInFormProps) {
  const { t } = useTranslation();
  const login = useSessionLogin({ mutation: { gcTime: 0 } });
  const [username, setUsername] = useState("");
  const password = useSecretField();
  const [missing, setMissing] = useState({ username: false, password: false });
  const [problem, setProblem] = useState<SignInProblem | null>(null);
  const [rejections, setRejections] = useState(0);
  const [showNotice, setShowNotice] = useState(true);
  const usernameRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  // On a fresh load the loading screen holds the page inert until it goes; the focus waits for it.
  useEffect(() => {
    const input = usernameRef.current;
    return input === null ? undefined : focusWhenLive(input);
  }, []);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (login.isPending) {
      return;
    }
    const secret = password.value;
    const nextMissing = {
      username: username.trim() === "",
      password: secret === "",
    };
    setMissing(nextMissing);
    if (nextMissing.username || nextMissing.password) {
      (nextMissing.username ? usernameRef : passwordRef).current?.focus();
      return;
    }
    password.clear();
    if (passwordRef.current) {
      passwordRef.current.value = "";
    }
    setProblem(null);
    setShowNotice(false);
    try {
      onReply(
        await login.mutateAsync({ data: { username, password: secret } }),
      );
    } catch (error) {
      const next = signInProblemOf(error);
      setProblem(next);
      if (next.kind === "rejected") {
        setRejections((n) => n + 1);
      }
      passwordRef.current?.focus();
    } finally {
      login.reset();
    }
  };

  return (
    <form
      method="post"
      noValidate
      onSubmit={(event) => void submit(event)}
      className="flex flex-col gap-4"
      aria-labelledby="sign-in-title"
    >
      <h1 id="sign-in-title" className="text-center text-xl font-semibold">
        {t("signIn.title")}
      </h1>
      {DEMO ? (
        <InlineAlert tone="neutral" title={t("signIn.demoTitle")}>
          {t("signIn.demoBody")}
        </InlineAlert>
      ) : null}
      {notice && showNotice ? (
        <InlineAlert tone="neutral">{t(NOTICE_KEY[notice])}</InlineAlert>
      ) : null}
      {problem ? (
        <SignInProblemAlert problem={problem} step="password" />
      ) : null}
      {problem?.kind === "rejected" && rejections >= 2 ? (
        <InlineAlert tone="neutral" title={t("signIn.lockedTitle")}>
          {t("signIn.lockedBody")}
        </InlineAlert>
      ) : null}
      <Field invalid={missing.username || undefined}>
        <FieldLabel>{t("signIn.username")}</FieldLabel>
        <FieldControl
          ref={usernameRef}
          name="username"
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          width="full"
          className="h-10"
          value={username}
          onChange={(event) => {
            setUsername(event.target.value);
            setMissing((m) => ({ ...m, username: false }));
          }}
        />
        {missing.username ? (
          <FieldError>{t("signIn.missingUsername")}</FieldError>
        ) : null}
      </Field>
      {/* Masked with a reveal toggle (style guide 7.5). The field holds no value of its own: what is
          typed is mirrored into form state, and the input is emptied when the password is sent. */}
      <SecretField
        ref={passwordRef}
        name="password"
        label={t("signIn.password")}
        revealLabel={t("signIn.showPassword")}
        autoComplete="current-password"
        width="full"
        className="[&_input]:h-10"
        error={missing.password ? t("signIn.missingPassword") : undefined}
        onChange={(event) => {
          password.onChange(event.target.value);
          setMissing((m) => ({ ...m, password: false }));
        }}
      />
      <Button
        type="submit"
        size="lg"
        loading={login.isPending}
        className="w-full"
      >
        {t("signIn.submit")}
      </Button>
      {DEMO ? null : (
        <p className="text-center text-sm text-muted-foreground">
          {t("signIn.intro")}
        </p>
      )}
    </form>
  );
}
