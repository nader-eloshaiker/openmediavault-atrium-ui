// SPDX-License-Identifier: GPL-3.0-or-later
// A link to a shared folder's File permissions page (slice 23), in the interface's own router. The
// folder's name is text in its own direction (UI-2). Without `children` the link says "Set the file
// permissions of Photos"; in a list of folders it is the folder's name alone.
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { isolateName } from "../../format/isolate.ts";
import { routerLinkClass } from "../../shell/linkClass.ts";

export function FileAclLink({
  uuid,
  name,
  children,
}: {
  uuid: string;
  name: string;
  children?: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <Link
      to="/storage/shared-folders/$folder/permissions"
      params={{ folder: uuid }}
      className={routerLinkClass}
    >
      {children ?? t("fileAcl.link.folder", { folder: isolateName(name) })}
    </Link>
  );
}
