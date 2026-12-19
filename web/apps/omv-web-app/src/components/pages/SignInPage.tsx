// SPDX-License-Identifier: GPL-3.0-or-later
// Sign-in: the password form, then, if the server asks for one, the second-factor step for its
// `kind`. After sign-in the app goes to the start page, or to the page held in memory (the one the
// session ended on, or the one asked for while signed out) if it is one of its own (UI-3). Between Session.login and Session.verify nothing else is sent (A10).
import type {
  SessionAuthenticated,
  SessionLoginReply,
} from "@atrium-ui/react-api-omv/generated";
import { useNavigate, useRouter } from "@tanstack/react-router";
import { isOwnPage } from "../../session/ownPage.ts";
import { useSession, useSessionStore } from "../../session/sessionContext.ts";
import { landingAfterSignIn } from "../../session/sessionStore.ts";
import { SignInRain } from "../molecules/SignInRain.tsx";
import { HttpNotice } from "../organisms/HttpNotice.tsx";
import { SignInForm } from "../organisms/SignInForm.tsx";
import { TotpForm } from "../organisms/TotpForm.tsx";
import { UnsupportedChallenge } from "../organisms/UnsupportedChallenge.tsx";
import { SignInTemplate } from "../templates/SignInTemplate.tsx";

export function SignInPage() {
  const session = useSession();
  const store = useSessionStore();
  const navigate = useNavigate();
  const router = useRouter();

  const signedIn = (reply: SessionAuthenticated) => {
    const landing = landingAfterSignIn(store.getState(), (href) =>
      isOwnPage(router, href),
    );
    store.dispatch({
      type: "signedIn",
      username: reply.username,
      role: reply.permissions.role,
    });
    void navigate({ href: landing, replace: true });
  };

  const onReply = (reply: SessionLoginReply) => {
    if (reply.status === "authenticated") {
      signedIn(reply);
    } else {
      store.dispatch({
        type: "challenged",
        username: reply.username,
        kind: reply.challenge.kind,
      });
    }
  };

  const abandon = () => store.dispatch({ type: "challengeAbandoned" });

  let content;
  if (session.status === "challenge") {
    content =
      session.kind === "totp" ? (
        <TotpForm
          username={session.username}
          onAuthenticated={signedIn}
          onExpired={() => store.dispatch({ type: "challengeExpired" })}
          onCancel={abandon}
        />
      ) : (
        <UnsupportedChallenge onCancel={abandon} />
      );
  } else {
    content = (
      <SignInForm
        notice={session.status === "signedOut" ? session.notice : null}
        onReply={onReply}
      />
    );
  }
  // UI-12: the password is typed here, so the notice shows here too.
  return (
    <SignInTemplate
      notices={<HttpNotice role={null} />}
      backdrop={<SignInRain />}
    >
      {content}
    </SignInTemplate>
  );
}
