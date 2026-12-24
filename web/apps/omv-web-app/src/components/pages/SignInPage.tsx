// SPDX-License-Identifier: GPL-3.0-or-later
// Sign-in: the password form, then, if the server asks for one, the second-factor step for its
// `kind`. After sign-in the app goes to the start page, or to the page held in memory (the one the
// session ended on, or the one asked for while signed out) if it is one of its own (UI-3). Between Session.login and Session.verify nothing else is sent (A10).
import type {
  SessionAuthenticated,
  SessionLoginReply,
} from "@atrium-ui/react-api-omv/generated";
import { useNavigate, useRouter } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { bootProgress } from "../../boot/bootProgress.ts";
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
  const cardRef = useRef<HTMLDivElement>(null);
  const seekRef = useRef(0);
  // Drawn under the loading screen (slice 16): this page's picture is already on its track there.
  const [underScreen] = useState(
    () => bootProgress.getState().phase !== "done",
  );

  const signedIn = (reply: SessionAuthenticated) => {
    const landing = landingAfterSignIn(store.getState(), (href) =>
      isOwnPage(router, href),
    );
    // The form gives way to the loading screen in place: the same stage, the card at its size and
    // the disk's head on its track, the session already heard (the login's reply says so).
    const covered = bootProgress.isAttached();
    if (covered) {
      bootProgress.dispatch({
        type: "begin",
        from: "signIn",
        landing: landing === "/" ? "dashboard" : "page",
        seek: seekRef.current,
        cardHeight: cardRef.current?.getBoundingClientRect().height ?? null,
      });
    }
    store.dispatch({
      type: "signedIn",
      username: reply.username,
      role: reply.permissions.role,
    });
    // Under the loading screen the page changes with no view transition: a transition draws the
    // shell's named parts above everything while it runs, the screen included.
    void navigate({
      href: landing,
      replace: true,
      ...(covered ? { viewTransition: false } : {}),
    });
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
      cardRef={cardRef}
      settled={underScreen}
      onSeek={(n) => {
        seekRef.current = n;
      }}
    >
      {content}
    </SignInTemplate>
  );
}
