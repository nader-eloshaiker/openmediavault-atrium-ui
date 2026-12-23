// SPDX-License-Identifier: GPL-3.0-or-later
// ZFS's own note on a pool (zfs/zfsNote.ts), on the pool's page under "What to do now": a notice
// that stands out from the sections round it (NowNotice). The kinds this interface knows say it in
// its own words: new features (calm, nothing to do here: their action is a permanent upgrade, so it
// is not relayed), a non-native block size (calm), a hostid mismatch (a warning, with ZFS's words
// too) and a scrub after a sequential resilver (with the scrub's button). Any other note is ZFS's
// status and action as ZFS wrote them, quoted, as a warning. ZFS's words are text (UI-2); its `see:`
// address is never read, so never a link (UI-3).
import { ServerMessage } from "@atrium-ui/react-ui-components";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { noteTone, type ShownNote } from "../../zfs/zfsNote.ts";
import { NowNotice } from "./NowNotice.tsx";

/** ZFS's status and action, quoted. */
function ZfsWords({ note }: { note: ShownNote }) {
  const { t } = useTranslation();
  return (
    <div className="flex max-w-prose flex-col gap-pair">
      <ServerMessage label={t("zfs.pages.pool.note.reports")}>
        {note.status}
      </ServerMessage>
      {note.action === null ? null : (
        <ServerMessage label={t("zfs.pages.pool.note.advises")}>
          {note.action}
        </ServerMessage>
      )}
    </div>
  );
}

export function ZfsNoteNotice({
  note,
  scrub,
}: {
  note: ShownNote;
  /** The scrub's button, for a scrub ZFS recommends. */
  scrub?: ReactNode;
}) {
  const { t } = useTranslation();
  const tone = noteTone(note.kind);
  const kind = note.kind;
  return (
    <NowNotice tone={tone} heading={t(`zfs.pages.pool.note.${kind}.title`)}>
      {kind === "other" ? null : (
        <p className="max-w-prose">{t(`zfs.pages.pool.note.${kind}.body`)}</p>
      )}
      {note.kind === "scrub" && scrub !== undefined ? (
        <div className="flex flex-wrap items-center gap-3">{scrub}</div>
      ) : null}
      {note.kind === "hostid" || note.kind === "other" ? (
        <ZfsWords note={note} />
      ) : null}
    </NowNotice>
  );
}
