// SPDX-License-Identifier: GPL-3.0-or-later
// A service page whose settings cannot be read (docs/design/redesign-services.md 2.5): in place of the
// answer, what could not be read, the server's message as text and nothing else from the error
// (UI-9), and "Try again". No switch and no table: whether it is on is not known.
import { Page } from "@atrium-ui/react-ui-components";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { ReadFailed } from "../molecules/ReadFailed.tsx";
import type { PictureService } from "../molecules/ServicePicture.tsx";
import { ServiceHeader } from "./ServiceHeader.tsx";

export function ServiceUnreadPage({
  title,
  about,
  service,
  error,
  onRetry,
  retrying,
  children,
}: {
  title: string;
  about?: ReactNode;
  service: PictureService;
  error: unknown;
  onRetry: () => void;
  retrying: boolean;
  /** What could not be read: "Cannot read the SMB settings." */
  children: string;
}) {
  const { t } = useTranslation();
  return (
    // As the page it stands for: the page's note in the help margin, the failure in the content.
    <Page
      help="auto"
      helpLabel={t("help.landmark", { page: title })}
      header={
        <ServiceHeader title={title} about={about} service={service}>
          <ReadFailed error={error} onRetry={onRetry} retrying={retrying}>
            {children}
          </ReadFailed>
        </ServiceHeader>
      }
    />
  );
}
