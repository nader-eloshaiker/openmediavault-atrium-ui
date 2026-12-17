// SPDX-License-Identifier: GPL-3.0-or-later
// A dialog's write that failed (docs/design/redesign-system.md 7): our sentence, then the server's
// message as text and nothing else from the error (UI-9). The dialog stays open with what was entered.
import { isRpcError } from "@atrium-ui/react-api-omv/transport";
import { InlineAlert, ServerMessage } from "@atrium-ui/react-ui-components";
import { useTranslation } from "react-i18next";

export function WriteFailed({
  title,
  error,
}: {
  /** What did not happen: "The certificate was not created." */
  title: string;
  error: unknown;
}) {
  const { t } = useTranslation();
  return (
    <InlineAlert tone="critical" title={title}>
      {isRpcError(error) ? (
        <ServerMessage label={t("app.serverMessage")}>
          {error.message}
        </ServerMessage>
      ) : null}
    </InlineAlert>
  );
}
