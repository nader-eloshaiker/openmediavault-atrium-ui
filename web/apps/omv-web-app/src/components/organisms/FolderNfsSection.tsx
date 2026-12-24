// SPDX-License-Identifier: GPL-3.0-or-later
// "NFS" on a shared folder's page (redesign-shares 3.5; phase 5 services design 2; 0.4, 0.5; P10 to
// P12), as one group of settings rows: "Share over NFS" is a switch; under it one row per entry with
// the NFS reach glyph, its words, "Read and change" or "Read only" and "Remove"; then "Let in more
// computers…", the address for every computer let in, and the two lines about NFS access.
//
// A switch only switches (owner, 2026-12-24): nothing under it is shown or hidden by it. Off with no
// entry, the first entry's question (NfsReachChoice, on the NAS's own network when it is known, 7.4)
// stands in view and disabled, with one line under the switch that says why; turning the switch on makes
// that same question live in place. "Let in more computers…" is disabled while it is off. Every rule
// spans the group, and the switch stands on the same edge as the SMB section's.
// Every change is the page's draft (folderDraft.NfsDraft); the save bar saves it (3.7). A value or
// options set in the classic interface are shown as stored and never offered (no_root_squash warned).
import type {
  NfsShareRow,
  SharedFolder,
} from "@atrium-ui/react-api-omv/generated";
import {
  Button,
  Icon,
  PageSection,
  SettingGroup,
  Skeleton,
} from "@atrium-ui/react-ui-components";
import type { ReactElement, Ref } from "react";
import { Trans, useTranslation } from "react-i18next";
import { inertBidi } from "../../format/isolate.ts";
import { useNfsWords } from "../../hooks/useNfsWords.ts";
import { entryClient, folderRefusal } from "../../services/nfsModel.ts";
import {
  newNfsEntry,
  type DraftProblem,
  type NfsDraft,
  type NfsNewEntry,
} from "../../sharedFolders/folderDraft.ts";
import { FolderNameText } from "../atoms/FolderNameText.tsx";
import { IdentifierText } from "../atoms/IdentifierText.tsx";
import { PendingMark } from "../atoms/PendingMark.tsx";
import { NfsAddressList } from "../molecules/NfsAddressList.tsx";
import { NfsEntryRow } from "../molecules/NfsEntryRow.tsx";
import { ReadFailed } from "../molecules/ReadFailed.tsx";
import { SettingSwitch } from "../molecules/SettingSwitch.tsx";
import { NfsReachChoice } from "./NfsReachChoice.tsx";

export function FolderNfsSection({
  id,
  folder,
  folderOk,
  entries,
  failed,
  nfsOn,
  versions,
  hostname,
  draft,
  onDraftChange,
  homeNetwork,
  problems,
  pending,
  saving,
  switchRef,
  nasOnChosen,
  onTurnOnForNas,
}: {
  id: string;
  folder: SharedFolder;
  folderOk: boolean;
  /** The folder's entries as stored; undefined while read. */
  entries: readonly NfsShareRow[] | undefined;
  failed: { error: unknown; onRetry: () => void; retrying: boolean } | null;
  /** Whether Linux sharing is on for the NAS; undefined while not known. */
  nfsOn: boolean | undefined;
  versions: readonly string[];
  hostname: string | undefined;
  draft: NfsDraft;
  onDraftChange: (draft: NfsDraft) => void;
  /** The NAS's own network, "192.0.2.0/24", or null when this page cannot tell. */
  homeNetwork: string | null;
  /** The save bar's problems, shown at the new entry they are about. */
  problems: readonly DraftProblem[];
  pending: boolean;
  saving: boolean;
  switchRef?: Ref<HTMLElement>;
  /** Turning Linux sharing on for the whole NAS is in the draft. */
  nasOnChosen: boolean;
  /** Puts turning it on for the whole NAS in the draft, for entries already set up. */
  onTurnOnForNas: () => void;
}) {
  const { t } = useTranslation();
  const words = useNfsWords();
  const folderSlot = { folder: <FolderNameText value={folder.name} /> };
  let nextKey = 1;
  while (draft.added.some((e) => e.key === `new-${String(nextKey)}`)) {
    nextKey += 1;
  }
  const addEntry = () =>
    onDraftChange({
      ...draft,
      added: [
        ...draft.added,
        newNfsEntry(`new-${String(nextKey)}`, homeNetwork),
      ],
    });
  const setAdded = (key: string, patch: Partial<NfsNewEntry>) =>
    onDraftChange({
      ...draft,
      added: draft.added.map((e) => (e.key === key ? { ...e, ...patch } : e)),
    });

  let body;
  if (failed !== null) {
    body = (
      <ReadFailed
        error={failed.error}
        retrying={failed.retrying}
        onRetry={failed.onRetry}
      >
        {t("folderNfs.loadFailed")}
      </ReadFailed>
    );
  } else if (entries === undefined || nfsOn === undefined) {
    body = (
      <div role="status" aria-busy="true">
        <span className="sr-only">{t("app.loading")}</span>
        <Skeleton shape="block" className="h-14 w-full max-w-[44rem]" />
      </div>
    );
  } else {
    const kept = entries.filter((e) => !draft.removed.includes(e.uuid));
    const on = kept.length + draft.added.length > 0;
    const refused =
      entries.length === 0 ? folderRefusal(folder, folderOk) : null;
    const unavailable =
      refused === "nameSpace" || refused === "pathSpace"
        ? t("folderNfs.cannot")
        : undefined;
    // Entries set up while NFS is off for the NAS: nothing on this page turns it on unless asked.
    const shareLabel = t("sharedFolder.page.nfs.share");
    // Off with nothing stored or added: the first entry's question stands in view, disabled.
    const ghost = entries.length === 0 && draft.added.length === 0;
    const nasOffAsk =
      !nfsOn && kept.length > 0 && draft.added.length === 0 && !nasOnChosen;
    body = (
      <SettingGroup measure="wide">
        <SettingSwitch
          switchRef={switchRef}
          label={shareLabel}
          hint={
            (on || entries.length > 0) && !nfsOn
              ? nasOffAsk
                ? t("sharedFolder.page.nfs.nasOff")
                : t("sharedFolder.page.nfs.shareHintOff")
              : undefined
          }
          hintKind="must-see"
          unavailable={on ? undefined : unavailable}
          dependentsReason={
            unavailable === undefined
              ? t("settings.dependentsOff", { name: shareLabel })
              : undefined
          }
          checked={on}
          onCheckedChange={(next) =>
            onDraftChange(
              next
                ? {
                    removed: [],
                    access: draft.access,
                    added:
                      entries.length > 0
                        ? []
                        : [newNfsEntry("new-1", homeNetwork)],
                  }
                : {
                    removed: entries.map((e) => e.uuid),
                    access: {},
                    added: [],
                  },
            )
          }
        >
          {nasOffAsk ? (
            <Button
              variant="neutral"
              size="sm"
              className="mt-2 self-start"
              onClick={onTurnOnForNas}
            >
              {t("sharedFolder.page.nfs.turnOnNas")}
            </Button>
          ) : null}
        </SettingSwitch>
        {entries.length > 0 ? (
          <ul className="flex flex-col divide-y divide-border">
            {entries.map((entry) => (
              <NfsEntryRow
                key={entry.uuid}
                ruled={false}
                entry={entry}
                folderName={folder.name}
                removed={draft.removed.includes(entry.uuid)}
                access={draft.access[entry.uuid]}
                saving={saving}
                onAccess={(access) =>
                  onDraftChange({
                    ...draft,
                    access: { ...draft.access, [entry.uuid]: access },
                  })
                }
                onRemove={(remove) =>
                  onDraftChange({
                    ...draft,
                    removed: remove
                      ? [...draft.removed, entry.uuid]
                      : draft.removed.filter((u) => u !== entry.uuid),
                  })
                }
                clientWords={words.short(entryClient(entry))}
              />
            ))}
          </ul>
        ) : null}
        {draft.added.map((entry) => (
          <NewEntry
            key={entry.key}
            entry={entry}
            folderSlot={folderSlot}
            homeNetwork={homeNetwork}
            problem={problems.find(
              (p) =>
                (p.kind === "nfsAddress" ||
                  p.kind === "nfsHome" ||
                  p.kind === "nfsDuplicate") &&
                p.key === entry.key,
            )}
            onChange={(patch) => setAdded(entry.key, patch)}
            onDrop={() =>
              onDraftChange({
                ...draft,
                added: draft.added.filter((e) => e.key !== entry.key),
              })
            }
          />
        ))}
        {ghost ? (
          // Off, and nothing let in yet: the question turning it on asks, in view and disabled, so the
          // switch only switches and nothing moves when it goes on (owner, 2026-12-24).
          <NewEntry
            entry={newNfsEntry("new-1", homeNetwork)}
            folderSlot={folderSlot}
            homeNetwork={homeNetwork}
            problem={undefined}
            onChange={() => undefined}
            onDrop={() => undefined}
            disabled
          />
        ) : null}
        <div className="py-3.5">
          <Button variant="neutral" size="sm" disabled={!on} onClick={addEntry}>
            {t("sharedFolder.page.nfs.more")}
          </Button>
        </div>
        {entries.length > 0 && hostname !== undefined ? (
          <div className="flex flex-col gap-1 py-3.5">
            <span className="text-sm text-muted-foreground">
              {entries.length > 1
                ? t("folderNfs.fact.addressAll")
                : t("folderNfs.fact.address")}
            </span>
            <NfsAddressList
              hostname={hostname}
              folder={folder.name}
              versions={versions}
            />
          </div>
        ) : null}
        <div className="flex max-w-prose flex-col gap-1 pt-3.5 text-sm text-muted-foreground">
          <p>{t("folderNfs.noPassword")}</p>
          <p>{t("folderNfs.accessNotUsed")}</p>
        </div>
      </SettingGroup>
    );
  }

  return (
    <PageSection
      id={id}
      heading={t("sharedFolder.page.nfs.title")}
      icon={<Icon name="service-nfs" size={20} />}
      besideHeading={pending ? <PendingMark /> : undefined}
    >
      {body}
    </PageSection>
  );
}

function NewEntry({
  entry,
  folderSlot,
  homeNetwork,
  problem,
  onChange,
  onDrop,
  disabled = false,
}: {
  entry: NfsNewEntry;
  folderSlot: { folder: ReactElement };
  homeNetwork: string | null;
  problem: DraftProblem | undefined;
  onChange: (patch: Partial<NfsNewEntry>) => void;
  onDrop: () => void;
  /** NFS is off: the question in view, every part disabled. */
  disabled?: boolean;
}) {
  const { t } = useTranslation();
  const error =
    problem?.kind === "nfsAddress" ? (
      t("folderNfs.err.address")
    ) : problem?.kind === "nfsDuplicate" ? (
      <Trans
        i18nKey="folderNfs.err.duplicate"
        components={{
          client: <IdentifierText value={inertBidi(problem.client)} />,
          ...folderSlot,
        }}
      />
    ) : problem?.kind === "nfsHome" ? (
      t("nfsReach.homeUnknown")
    ) : undefined;
  return (
    <div id={`nfs-${entry.key}`} className="flex flex-col gap-group py-4">
      <NfsReachChoice
        value={entry}
        onChange={onChange}
        homeNetwork={homeNetwork}
        folder={folderSlot.folder}
        error={error}
        fieldName={`nfs-${entry.key}`}
        disabled={disabled}
      />
      <div>
        <Button
          variant="neutral"
          size="sm"
          disabled={disabled}
          onClick={onDrop}
        >
          {t("sharedFolder.page.nfs.notAdd")}
        </Button>
      </div>
    </div>
  );
}
