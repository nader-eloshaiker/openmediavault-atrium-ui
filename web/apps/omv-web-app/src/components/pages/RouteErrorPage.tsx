// SPDX-License-Identifier: GPL-3.0-or-later
// The router's error state: a plain sentence, the backend's message as text when the failure was the
// backend's (UI-9; nothing else from an error is shown), and two ways on. Any other failure writes
// its name and message to the console (errors/logDrawFailure.ts).
import { isRpcError } from "@atrium-ui/react-api-omv/transport";
import {
  Button,
  Page,
  PageHeader,
  ServerMessage,
} from "@atrium-ui/react-ui-components";
import {
  Link,
  useRouter,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { logDrawFailure } from "../../errors/logDrawFailure.ts";
import { PageTitle } from "../atoms/PageTitle.tsx";

export function RouteErrorPage({ error, reset }: ErrorComponentProps) {
  const { t } = useTranslation();
  const router = useRouter();
  // One console line, so a report carries the cause (issue #186); the stack never (UI-9).
  useEffect(() => {
    if (!isRpcError(error)) {
      logDrawFailure("this page", error);
    }
  }, [error]);
  return (
    <Page className="max-w-3xl">
      <PageHeader title={<PageTitle>{t("routeError.title")}</PageTitle>}>
        {isRpcError(error) ? (
          <ServerMessage label={t("app.serverMessage")}>
            {error.message}
          </ServerMessage>
        ) : null}
        <div className="flex flex-wrap items-center gap-4">
          <Button
            variant="neutral"
            onClick={() => {
              reset();
              void router.invalidate();
            }}
          >
            {t("routeError.retry")}
          </Button>
          <Link to="/" className="text-link underline">
            {t("routeError.home")}
          </Link>
        </div>
      </PageHeader>
    </Page>
  );
}
