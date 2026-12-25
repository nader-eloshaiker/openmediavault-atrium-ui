// SPDX-License-Identifier: GPL-3.0-or-later
// "Set the file permissions of a shared folder: Photos, Public, Backups" (slice 23) on a user's and a
// group's page, where the access rows are of many folders: one link to each folder's File
// permissions page, in the rows' order. Names are text (UI-2).
import { Fragment } from "react";
import { useTranslation } from "react-i18next";
import { inertBidi } from "../../format/isolate.ts";
import { FileAclLink } from "../atoms/FileAclLink.tsx";

export function FileAclLinks({
  folders,
}: {
  folders: readonly { uuid: string; name: string }[];
}) {
  const { t } = useTranslation();
  if (folders.length === 0) {
    return null;
  }
  return (
    <>
      {t("fileAcl.link.many")}{" "}
      {folders.map((folder, i) => (
        <Fragment key={folder.uuid}>
          {i === 0 ? null : ", "}
          <FileAclLink uuid={folder.uuid} name={folder.name}>
            <bdi dir="auto">{inertBidi(folder.name)}</bdi>
          </FileAclLink>
        </Fragment>
      ))}
    </>
  );
}
