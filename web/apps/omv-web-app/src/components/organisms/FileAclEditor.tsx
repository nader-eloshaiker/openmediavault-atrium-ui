// SPDX-License-Identifier: GPL-3.0-or-later
// The file permissions editor of one shared folder (slice 23). It reads ShareMgmt.getFileACL for the
// folder's own folder ("/") and keeps the reader's draft on the form layer (forms.md); the model
// (fileAclModel) says what changed, what a save sends and what it takes away.
//
// Three sections: Owner and group (the owner, the group, and Read, Write and Execute for the owner,
// the group and everyone else), Users and groups (the entries, in the people picker's rows: the users
// and groups made in OMV and every account with an entry first, the system accounts behind a
// disclosure), and Save options (two checkboxes, because each is an option of the one save, not a
// setting: Apply to everything inside, Replace existing entries). A cleared entry is removed only
// with Replace, so while one is cleared without it the save waits and both the option and the save
// bar say why.
//
// Save opens one confirmation that says what changes and what is lost, and that it takes effect at
// once and cannot be undone. Then setFileACL runs as a task through the task helper; its output
// shows under the page, the save bar shows it running, and when it ends the page reads the file
// permissions again. Only the registry's id is kept (fileAclRuns.ts); the handle stays in the task
// helper (UI-5). Every name from the NAS is text (UI-2).
import {
  useShareMgmtGetFileACL,
  useShareMgmtSetFileACL,
  type SharedFolder,
} from "@atrium-ui/react-api-omv/generated";
import { taskRegistry, useTask } from "@atrium-ui/react-api-omv/tasks";
import {
  Checkbox,
  CheckboxField,
  ConfirmDialog,
  Disclosure,
  DisclosurePanel,
  DisclosureTrigger,
  Field,
  FieldLabel,
  Icon,
  Page,
  PageSection,
  PeoplePicker,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  selectWidthFor,
  type PeoplePickerRow,
} from "@atrium-ui/react-ui-components";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { inertBidi, isolateName } from "../../format/isolate.ts";
import { useAtriumForm, type AtriumForm } from "../../forms/useAtriumForm.ts";
import { useNamesText } from "../../hooks/useNamesText.ts";
import type { ServiceSaveFlow } from "../../hooks/useServiceSaveFlow.ts";
import {
  accountChoices,
  aclBase,
  aclChanges,
  aclDraft,
  aclLoss,
  aclRequest,
  bitNames,
  ENTRY_GIVES_ACCESS,
  ENTRY_VALUES,
  entryValueOf,
  isMainEntry,
  letters,
  needsReplace,
  NORMAL_ENTRY_VALUES,
  removedEntries,
  withBit,
  type AclBase,
  type AclDraft,
  type AclEntry,
  type EntryValue,
  type PermBit,
  type PermWho,
} from "../../sharedFolders/fileAclModel.ts";
import {
  fileAclRuns,
  forgetFileAclRun,
  recordFileAclRun,
} from "../../sharedFolders/fileAclRuns.ts";
import { initials } from "../../sharedFolders/folderReach.ts";
import { useMemoryStore } from "../../shell/memoryStore.ts";
import { FileAclSkeleton } from "../molecules/FileAclSkeleton.tsx";
import { LeaveGuard } from "../molecules/LeaveGuard.tsx";
import { ReadFailed } from "../molecules/ReadFailed.tsx";
import {
  ServiceSettingRow,
  SETTING_FORM,
} from "../molecules/ServiceSettingRow.tsx";
import { FileAclRun } from "./FileAclRun.tsx";
import { ServiceSaveBar } from "./ServiceSaveBar.tsx";

/** The folder's own folder: the only file the page reads and sets. */
const ROOT = "/" as const;

export function FileAclEditor({
  folder,
  header,
}: {
  folder: SharedFolder;
  header: ReactNode;
}) {
  const { t } = useTranslation();
  // While the draft holds a change, a return to the window does not read again (the reader's work).
  const [dirty, setDirty] = useState(false);
  const request = { uuid: folder.uuid, file: ROOT };
  const read = useShareMgmtGetFileACL(request, {
    query: {
      refetchOnMount: "always",
      refetchOnWindowFocus: dirty ? false : "always",
      refetchOnReconnect: false,
      staleTime: Number.POSITIVE_INFINITY,
    },
  });
  const base = useMemo(
    () => (read.data === undefined ? undefined : aclBase(read.data)),
    [read.data],
  );

  let body: ReactNode;
  if (base === undefined) {
    body = read.isError ? (
      <PageSection>
        <ReadFailed
          error={read.error}
          retrying={read.isFetching}
          onRetry={() => void read.refetch()}
        >
          {t("fileAcl.loadFailed")}
        </ReadFailed>
      </PageSection>
    ) : (
      <div role="status" aria-busy="true">
        <span className="sr-only">{t("fileAcl.loading")}</span>
        <FileAclSkeleton />
      </div>
    );
  } else {
    body = (
      <AclForm
        folder={folder}
        base={base}
        onDirtyChange={setDirty}
        reread={read.refetch}
      />
    );
  }
  return (
    <Page
      className="pb-section"
      help="auto"
      helpLabel={t("help.landmark", { page: t("fileAcl.title") })}
      header={header}
    >
      {body}
    </Page>
  );
}

const PERM_FIELDS = {
  user: "user",
  group: "groupPerms",
  other: "other",
} as const satisfies Record<PermWho, keyof AclDraft>;

function AclForm({
  folder,
  base,
  onDirtyChange,
  reread,
}: {
  folder: SharedFolder;
  base: AclBase;
  onDirtyChange: (dirty: boolean) => void;
  reread: () => Promise<unknown>;
}) {
  const { t } = useTranslation();
  const names = useNamesText();
  const form = useAtriumForm<AclDraft>({
    defaultValues: aclDraft(base),
    isDirty: (d) => aclChanges(base, d).length > 0,
    restWhenClean: true,
    onDirtyChange,
  });
  const draft = form.values;
  const execute = useShareMgmtSetFileACL();
  const { runs } = useMemoryStore(fileAclRuns);
  const run = runs[folder.uuid];
  const { task } = useTask(run?.taskId);
  const running = task?.state === "running";
  const [confirming, setConfirming] = useState(false);
  const runHeadingRef = useRef<HTMLHeadingElement>(null);
  const folderName = isolateName(folder.name);

  // When the run ends, read what the disk has now; a finished run also ends the draft. Once per run:
  // the effect runs again with each render's form and read, and the run's id keeps it to one.
  const endedRef = useRef<number | null>(null);
  const ended = task !== undefined && task.state !== "running" ? task.id : null;
  const state = task?.state;
  const { discard } = form;
  useEffect(() => {
    if (ended === null || endedRef.current === ended) {
      return;
    }
    endedRef.current = ended;
    if (state === "done") {
      discard();
    }
    void reread();
  }, [ended, state, discard, reread]);

  const changes = aclChanges(base, draft);
  const waiting = needsReplace(base, draft);
  const removed = removedEntries(base, draft);
  const edit = (patch: Partial<AclDraft>) => form.edit(patch);
  const setEntry = (id: string, value: EntryValue) =>
    form.set((d) => ({ ...d, entries: { ...d.entries, [id]: value } }));

  const start = () => {
    if (waiting.length > 0 || running) {
      return;
    }
    if (run !== undefined) {
      taskRegistry.dismiss(run.taskId);
    }
    const body = aclRequest(folder.uuid, base, draft);
    const taskId = taskRegistry.start(
      t("fileAcl.run.label", { folder: folderName }),
      () => execute.mutateAsync({ data: body }),
    );
    recordFileAclRun(folder.uuid, { taskId, folder: folder.name });
    setConfirming(false);
    requestAnimationFrame(() => runHeadingRef.current?.focus());
  };

  const step = { id: "acl", label: t("fileAcl.save.running") };
  const flow: ServiceSaveFlow =
    task?.state === "running"
      ? { kind: "running", steps: [step], status: ["running"] }
      : task?.state === "failed" && changes.length > 0
        ? {
            kind: "failed",
            steps: [step],
            status: ["failed"],
            failedAt: 0,
            error: task.error,
          }
        : { kind: "idle" };

  const blockedWords =
    waiting.length === 0
      ? undefined
      : t("fileAcl.options.needsReplace", {
          count: waiting.length,
          names: names(
            waiting.map((e) => e.name),
            4,
          ),
        });

  return (
    <>
      <OwnerSection base={base} form={form} disabled={running} />
      <EntriesSection
        base={base}
        draft={draft}
        onChange={setEntry}
        saving={running}
      />
      <PageSection
        heading={t("fileAcl.options.title")}
        icon={<Icon name="apply" size={20} />}
      >
        <div className={`${SETTING_FORM} gap-group`}>
          <CheckboxField
            label={t("fileAcl.options.recursive")}
            hint={t("fileAcl.options.recursiveHint", { folder: folderName })}
            hintKind="must-see"
            checked={draft.recursive}
            disabled={running}
            onCheckedChange={(recursive) => edit({ recursive })}
            warning={
              draft.recursive
                ? t("fileAcl.options.recursiveWarn", { folder: folderName })
                : undefined
            }
          />
          <CheckboxField
            label={t("fileAcl.options.replace")}
            hint={t("fileAcl.options.replaceHint")}
            hintKind="must-see"
            checked={draft.replace}
            disabled={running}
            onCheckedChange={(replace) => edit({ replace })}
            warning={
              blockedWords ??
              (removed.length > 0
                ? t("fileAcl.options.replaceWarn", {
                    count: removed.length,
                    names: names(
                      removed.map((e) => e.name),
                      4,
                    ),
                  })
                : undefined)
            }
          />
        </div>
      </PageSection>

      {run !== undefined && task !== undefined ? (
        <FileAclRun
          taskId={run.taskId}
          folder={run.folder}
          headingRef={runHeadingRef}
          onDismiss={() => {
            taskRegistry.dismiss(run.taskId);
            forgetFileAclRun(folder.uuid);
          }}
        />
      ) : null}

      <ServiceSaveBar
        count={changes.length}
        words={<ChangeWords base={base} draft={draft} />}
        flow={flow}
        blocked={blockedWords}
        review={removed.length > 0 || draft.recursive}
        onSave={() => {
          form.attempt();
          if (waiting.length === 0) {
            setConfirming(true);
          }
        }}
        onDiscard={() => form.discard()}
      />

      <AclConfirm
        open={confirming}
        onOpenChange={setConfirming}
        folder={folder.name}
        base={base}
        draft={draft}
        onConfirm={start}
      />

      <LeaveGuard
        when={form.dirty && !running}
        words={{
          title: t("fileAcl.save.unsavedTitle"),
          body: t("fileAcl.save.unsavedBody", { folder: folderName }),
          confirm: t("fileAcl.save.leave"),
          cancel: t("fileAcl.save.keep"),
        }}
      />
    </>
  );
}

/** "Changed: owner, permissions and 2 entries." */
function ChangeWords({ base, draft }: { base: AclBase; draft: AclDraft }) {
  const { t } = useTranslation();
  const changes = aclChanges(base, draft);
  const parts: string[] = [];
  if (changes.some((c) => c.kind === "owner")) {
    parts.push(t("fileAcl.save.owner"));
  }
  if (changes.some((c) => c.kind === "group")) {
    parts.push(t("fileAcl.save.group"));
  }
  if (changes.some((c) => c.kind === "perms")) {
    parts.push(t("fileAcl.save.perms"));
  }
  const entries = changes.filter((c) => c.kind === "entry").length;
  if (entries > 0) {
    parts.push(t("fileAcl.save.entries", { count: entries }));
  }
  if (draft.recursive) {
    parts.push(t("fileAcl.save.recursive"));
  }
  if (draft.replace) {
    parts.push(t("fileAcl.save.replace"));
  }
  const list = new Intl.ListFormat(undefined, { type: "conjunction" }).format(
    parts,
  );
  return <>{t("fileAcl.save.words", { list })}</>;
}

// ---- Owner and group ------------------------------------------------------------------------------

function AccountSelect({
  label,
  value,
  options,
  onValueChange,
  disabled,
}: {
  label: string;
  value: string;
  options: readonly string[];
  onValueChange: (value: string) => void;
  disabled: boolean;
}) {
  const shown = options.map((name) => ({
    value: name,
    label: inertBidi(name),
  }));
  return (
    <Select
      items={shown}
      value={value}
      disabled={disabled}
      onValueChange={(next) => {
        if (typeof next === "string") {
          onValueChange(next);
        }
      }}
    >
      <SelectTrigger
        aria-label={label}
        width={selectWidthFor(shown.map((o) => o.label))}
      />
      <SelectContent>
        {shown.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            <span dir="auto">{o.label}</span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

const BITS: readonly { bit: PermBit; key: "read" | "write" | "execute" }[] = [
  { bit: 4, key: "read" },
  { bit: 2, key: "write" },
  { bit: 1, key: "execute" },
];

function PermBits({
  label,
  value,
  onChange,
  disabled,
}: {
  label: string;
  value: number | null;
  onChange: (next: number) => void;
  disabled: boolean;
}) {
  const { t } = useTranslation();
  return (
    <div
      role="group"
      aria-label={label}
      className="flex flex-wrap items-center gap-x-5 gap-y-2"
    >
      {BITS.map(({ bit, key }) => (
        <Field key={key} disabled={disabled}>
          <FieldLabel className="flex w-fit items-center gap-2 font-regular data-disabled:cursor-not-allowed">
            <Checkbox
              disabled={disabled}
              checked={value !== null && (value & bit) !== 0}
              onCheckedChange={(on) => onChange(withBit(value, bit, on))}
            />
            <span>{t(`fileAcl.owner.${key}`)}</span>
          </FieldLabel>
        </Field>
      ))}
      <span
        aria-hidden="true"
        className="font-mono text-sm text-muted-foreground tabular-nums"
      >
        {value === null ? "???" : letters(value)}
      </span>
    </div>
  );
}

function OwnerSection({
  base,
  form,
  disabled,
}: {
  base: AclBase;
  form: AtriumForm<AclDraft>;
  disabled: boolean;
}) {
  const { t } = useTranslation();
  const draft = form.values;
  const users = accountChoices(base, "user", base.owner);
  const groups = accountChoices(base, "group", base.group);
  const rows: { who: PermWho; label: string }[] = [
    { who: "user", label: t("fileAcl.owner.userCan") },
    { who: "group", label: t("fileAcl.owner.groupCan") },
    { who: "other", label: t("fileAcl.owner.otherCan") },
  ];
  return (
    <PageSection
      heading={t("fileAcl.owner.title")}
      icon={<Icon name="person" size={20} />}
      lead={t("fileAcl.owner.lead")}
    >
      <div className={SETTING_FORM}>
        <ServiceSettingRow label={t("fileAcl.owner.owner")}>
          <AccountSelect
            label={t("fileAcl.owner.owner")}
            value={draft.owner}
            options={users}
            disabled={disabled}
            onValueChange={(owner) => form.edit({ owner })}
          />
        </ServiceSettingRow>
        <ServiceSettingRow label={t("fileAcl.owner.group")}>
          <AccountSelect
            label={t("fileAcl.owner.group")}
            value={draft.group}
            options={groups}
            disabled={disabled}
            onValueChange={(group) => form.edit({ group })}
          />
        </ServiceSettingRow>
        {rows.map(({ who, label }) => {
          const field = PERM_FIELDS[who];
          const value = draft[field];
          return (
            <ServiceSettingRow
              key={who}
              label={label}
              warning={value === null ? t("fileAcl.owner.notRead") : undefined}
            >
              <PermBits
                label={label}
                value={value}
                disabled={disabled}
                onChange={(next) => form.edit({ [field]: next })}
              />
            </ServiceSettingRow>
          );
        })}
      </div>
    </PageSection>
  );
}

// ---- Users and groups -----------------------------------------------------------------------------

function EntriesSection({
  base,
  draft,
  onChange,
  saving,
}: {
  base: AclBase;
  draft: AclDraft;
  onChange: (id: string, value: EntryValue) => void;
  saving: boolean;
}) {
  const { t } = useTranslation();
  const main = base.entries.filter(isMainEntry);
  const entryWord = useEntryWord();
  const system = base.entries.filter((e) => !isMainEntry(e));
  const withEntry = base.entries.filter((e) => e.stored !== null).length;

  const options = ENTRY_VALUES.map((value) => ({
    value,
    label: entryWord(value),
  }));
  const rowOf = (entry: AclEntry): PeoplePickerRow<EntryValue> => {
    const stored = entryValueOf(entry.stored);
    const lines: string[] = [];
    if (!entry.known) {
      lines.push(
        t(
          entry.kind === "user"
            ? "fileAcl.entries.unknownUser"
            : "fileAcl.entries.unknownGroup",
        ),
      );
    } else if (entry.system) {
      lines.push(
        t(
          entry.kind === "user"
            ? "fileAcl.entries.systemUser"
            : "fileAcl.entries.systemGroup",
        ),
      );
    } else {
      lines.push(
        t(
          entry.kind === "user"
            ? "fileAcl.entries.user"
            : "fileAcl.entries.group",
        ),
      );
    }
    return {
      id: entry.id,
      name: inertBidi(entry.name),
      mark:
        entry.kind === "group"
          ? { icon: "group" as const }
          : { initials: initials(inertBidi(entry.name)) },
      line: lines.join(" "),
      value: draft.entries[entry.id] ?? stored,
      initialValue: stored,
      allowedValues: NORMAL_ENTRY_VALUES.includes(stored)
        ? NORMAL_ENTRY_VALUES
        : [...NORMAL_ENTRY_VALUES, stored],
      unavailableReason: saving
        ? t("fileAcl.entries.saving")
        : entry.sendable
          ? undefined
          : t("fileAcl.entries.cannotSend"),
    };
  };
  const picker = (entries: readonly AclEntry[], label: string) => (
    <PeoplePicker<EntryValue>
      aria-label={label}
      options={options}
      normalValues={NORMAL_ENTRY_VALUES}
      accessValues={ENTRY_GIVES_ACCESS}
      rows={entries.map(rowOf)}
      rowLabel={(name) =>
        t("fileAcl.entries.rowLabel", { name: isolateName(name) })
      }
      changedLabel={t("fileAcl.entries.changed")}
      onChange={onChange}
    />
  );

  return (
    <PageSection
      heading={t("fileAcl.entries.title")}
      icon={<Icon name="group" size={20} />}
      lead={t("fileAcl.entries.lead")}
      besideHeading={
        <span className="text-sm text-muted-foreground tabular-nums">
          {t("fileAcl.entries.count", { count: withEntry })}
        </span>
      }
    >
      <div className="flex max-w-3xl min-w-0 flex-col gap-group">
        {base.entries.length === 0 ? (
          <p className="max-w-prose">{t("fileAcl.entries.empty")}</p>
        ) : null}
        {main.length > 0 ? picker(main, t("fileAcl.entries.list")) : null}
        {system.length > 0 ? (
          <Disclosure>
            <DisclosureTrigger>
              {t("fileAcl.entries.system", { count: system.length })}
            </DisclosureTrigger>
            <DisclosurePanel>
              {picker(system, t("fileAcl.entries.systemList"))}
            </DisclosurePanel>
          </Disclosure>
        ) : null}
      </div>
    </PageSection>
  );
}

/** A named entry's choice in words: "Read and write", "Not set", "Other (rw-)". */
function useEntryWord() {
  const { t } = useTranslation();
  return (value: EntryValue): string => {
    switch (value) {
      case "7":
        return t("fileAcl.entries.rw");
      case "5":
        return t("fileAcl.entries.ro");
      case "0":
        return t("fileAcl.entries.none");
      case "unset":
        return t("fileAcl.entries.unset");
      default:
        return t("fileAcl.entries.other", { letters: letters(Number(value)) });
    }
  };
}

// ---- The confirmation -----------------------------------------------------------------------------

const PERM_WHO_KEY = {
  user: "fileAcl.confirm.whoUser",
  group: "fileAcl.confirm.whoGroup",
  other: "fileAcl.confirm.whoOther",
} as const;

function AclConfirm({
  open,
  onOpenChange,
  folder,
  base,
  draft,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  folder: string;
  base: AclBase;
  draft: AclDraft;
  onConfirm: () => void;
}) {
  const { t } = useTranslation();
  const entryWord = useEntryWord();
  const shown = isolateName(folder);
  const loss = aclLoss(base, draft);
  const changes = aclChanges(base, draft);
  const changed: string[] = [];
  for (const change of changes) {
    switch (change.kind) {
      case "owner":
        changed.push(
          t(
            loss.recursive
              ? "fileAcl.confirm.ownerInside"
              : "fileAcl.confirm.owner",
            {
              name: isolateName(change.to),
              folder: shown,
            },
          ),
        );
        break;
      case "group":
        changed.push(
          t(
            loss.recursive
              ? "fileAcl.confirm.groupInside"
              : "fileAcl.confirm.group",
            {
              name: isolateName(change.to),
              folder: shown,
            },
          ),
        );
        break;
      case "perms": {
        const from = base.perms[change.who];
        changed.push(
          t("fileAcl.confirm.perms", {
            who: t(PERM_WHO_KEY[change.who]),
            to: letters(change.to),
            from: from === null ? "???" : letters(from),
          }),
        );
        break;
      }
      case "entry":
        if (change.to === "unset") {
          break;
        }
        changed.push(
          change.entry.stored === null
            ? t("fileAcl.confirm.entryNew", {
                name: isolateName(change.entry.name),
                to: entryWord(change.to),
              })
            : t("fileAcl.confirm.entry", {
                name: isolateName(change.entry.name),
                to: entryWord(change.to),
                from: entryWord(entryValueOf(change.entry.stored)),
              }),
        );
        break;
      default:
        break;
    }
  }
  if (loss.recursive) {
    changed.push(t("fileAcl.confirm.inside", { folder: shown }));
  }
  if (loss.inherited > 0) {
    changed.push(t("fileAcl.confirm.inherited", { count: loss.inherited }));
  }
  const lost: string[] = [];
  for (const entry of loss.removed) {
    lost.push(
      t("fileAcl.confirm.removed", {
        name: isolateName(entry.name),
        access: entryWord(entryValueOf(entry.stored)),
      }),
    );
  }
  const bitWords = (n: number) =>
    new Intl.ListFormat(undefined, { type: "disjunction" }).format(
      bitNames(n).map((b) => t(`fileAcl.confirm.bit.${b}`)),
    );
  for (const { who, lost: gone } of loss.narrowedPerms) {
    lost.push(
      t("fileAcl.confirm.permsNarrowed", {
        who: t(PERM_WHO_KEY[who]),
        access: bitWords(gone),
      }),
    );
  }
  for (const { entry, lost: gone } of loss.narrowed) {
    lost.push(
      t("fileAcl.confirm.narrowed", {
        name: isolateName(entry.name),
        access: bitWords(gone),
      }),
    );
  }
  if (loss.recursive) {
    lost.push(t("fileAcl.confirm.insideLost", { folder: shown }));
  }
  const destructive = lost.length > 0;
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      variant={destructive ? "destructive" : "default"}
      title={t("fileAcl.confirm.title", { folder: shown })}
      description={t("fileAcl.confirm.body")}
      sections={[
        ...(changed.length > 0
          ? [{ title: t("fileAcl.confirm.changes"), items: changed }]
          : []),
        ...(lost.length > 0
          ? [{ title: t("fileAcl.confirm.lost"), items: lost }]
          : []),
      ]}
      cancelLabel={t("fileAcl.confirm.cancel")}
      confirmLabel={t("fileAcl.confirm.confirm")}
      onConfirm={onConfirm}
    />
  );
}
