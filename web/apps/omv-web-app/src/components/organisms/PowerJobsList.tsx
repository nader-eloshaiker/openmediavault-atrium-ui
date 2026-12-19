// SPDX-License-Identifier: GPL-3.0-or-later
// The Power page's scheduled jobs (docs/design/redesign-system.md 5): one row each, the action's glyph,
// what it does and when in words, its note, and Off when it is off. The whole row opens the job's
// dialog; Delete asks first. Every change is the page's draft until it is saved: a new job is marked
// "New" with "Do not add", a changed one "Changed", a deleted one stays struck through with "Keep".
// The note is the server's text and is rendered as text (UI-2).
import type { PowerScheduledJobStored } from "@atrium-ui/react-api-omv/generated";
import {
  Button,
  List,
  ListRow,
  RowControl,
  RowIcon,
  RowLink,
  StatusLabel,
} from "@atrium-ui/react-ui-components";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { usePowerWords } from "../../hooks/usePowerWords.ts";
import {
  jobTypeOf,
  type PowerJobDraft,
  type PowerJobsDraft,
  type PowerJobType,
} from "../../system/powerModel.ts";
import { PowerJobGlyph } from "../atoms/PowerJobGlyph.tsx";

type PowerWords = ReturnType<typeof usePowerWords>;

export function PowerJobsList({
  rows,
  draft,
  words,
  saving,
  onOpenStored,
  onOpenAdded,
  onDelete,
  onKeep,
  onDropAdded,
}: {
  rows: readonly PowerScheduledJobStored[];
  draft: PowerJobsDraft;
  words: PowerWords;
  saving: boolean;
  onOpenStored: (stored: PowerScheduledJobStored) => void;
  onOpenAdded: (key: string, job: PowerJobDraft) => void;
  onDelete: (stored: PowerScheduledJobStored) => void;
  onKeep: (stored: PowerScheduledJobStored) => void;
  onDropAdded: (key: string) => void;
}) {
  const { t } = useTranslation();
  return (
    <List aria-label={t("system.power.jobs.heading")} className="max-w-3xl">
      {rows.map((stored) => {
        const changed = draft.changed[stored.uuid];
        const deleted = draft.deleted.includes(stored.uuid);
        const type: PowerJobType = changed?.type ?? jobTypeOf(stored);
        const when =
          changed === undefined
            ? words.when(stored)
            : words.draftWhen(changed, stored);
        const enable = changed?.enable ?? stored.enable;
        const comment = changed?.comment ?? stored.comment;
        const name = words.name(type, when, comment);
        return (
          <JobRow
            key={stored.uuid}
            type={type}
            when={when}
            enable={enable}
            comment={comment}
            label={words.name(type, when, "")}
            deleted={deleted}
            mark={
              deleted
                ? t("system.power.jobs.deleted")
                : changed !== undefined
                  ? t("system.power.jobs.changed")
                  : null
            }
            words={words}
            onOpen={deleted || saving ? undefined : () => onOpenStored(stored)}
            control={
              deleted ? (
                <Button
                  variant="neutral"
                  size="sm"
                  disabled={saving}
                  aria-label={t("system.power.jobs.keepNamed", { name })}
                  onClick={() => onKeep(stored)}
                >
                  {t("system.power.jobs.keep")}
                </Button>
              ) : (
                <Button
                  variant="neutral"
                  size="sm"
                  disabled={saving}
                  aria-label={t("system.power.jobs.deleteNamed", { name })}
                  onClick={() => onDelete(stored)}
                >
                  {t("system.power.jobs.delete")}
                </Button>
              )
            }
          />
        );
      })}
      {draft.added.map(({ key, job }) => {
        const when = words.draftWhen(job);
        const name = words.name(job.type, when, job.comment);
        return (
          <JobRow
            key={key}
            type={job.type}
            when={when}
            enable={job.enable}
            comment={job.comment}
            label={words.name(job.type, when, "")}
            deleted={false}
            mark={t("system.power.jobs.new")}
            words={words}
            onOpen={saving ? undefined : () => onOpenAdded(key, job)}
            control={
              <Button
                variant="neutral"
                size="sm"
                disabled={saving}
                aria-label={t("system.power.jobs.dropNamed", { name })}
                onClick={() => onDropAdded(key)}
              >
                {t("system.power.jobs.drop")}
              </Button>
            }
          />
        );
      })}
    </List>
  );
}

function JobRow({
  type,
  when,
  enable,
  comment,
  label,
  deleted,
  mark,
  words,
  onOpen,
  control,
}: {
  type: PowerJobType;
  when: string;
  enable: boolean;
  comment: string;
  /** The row's name: what it does and when. */
  label: string;
  deleted: boolean;
  /** "New", "Changed" or "Deleted when you save", in the pending label. */
  mark: string | null;
  words: PowerWords;
  /** Opens the job's dialog; unset while the row cannot be opened. */
  onOpen: (() => void) | undefined;
  control: ReactNode;
}) {
  const { t } = useTranslation();
  const title = words.action(type);
  return (
    <ListRow className="flex-wrap gap-y-2">
      <RowIcon>
        <PowerJobGlyph type={type} />
      </RowIcon>
      <span
        className={`flex min-w-0 flex-[1_1_14rem] flex-col gap-0.5 ${deleted ? "opacity-70" : ""}`}
      >
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
          {onOpen === undefined ? (
            <span
              className={`font-medium text-foreground ${deleted ? "line-through" : ""}`}
            >
              {title}
            </span>
          ) : (
            <RowLink
              render={<button type="button" onClick={onOpen} />}
              aria-label={label}
              className="text-start"
            >
              {title}
            </RowLink>
          )}
          {enable ? null : (
            <StatusLabel status="disabled">
              {t("system.power.jobs.off")}
            </StatusLabel>
          )}
        </span>
        <span
          className={`text-muted-foreground ${deleted ? "line-through" : ""}`}
        >
          {when}
        </span>
        {comment.trim() === "" ? null : (
          <span
            dir="auto"
            className="text-sm text-muted-foreground [overflow-wrap:anywhere]"
          >
            {comment}
          </span>
        )}
        {mark === null ? null : (
          <span className="text-sm font-semibold text-pending-label">
            {mark}
          </span>
        )}
      </span>
      <RowControl className="shrink-0">{control}</RowControl>
    </ListRow>
  );
}
