// SPDX-License-Identifier: GPL-3.0-or-later
// The one save bar of a person's page (redesign-users 3.8), FolderSaveBar's pattern: sticky at the
// foot of the page while anything on it is changed. It counts every change (a folder's access, a group
// joined or left, the role, SSH, a system group left, an SSH key added or removed, the description,
// the email address) and names them in one sentence,
// with Discard and "Save 3 changes". While it saves, each write is a line with its state (one for the
// account, one per folder); a failure stops there, says what was saved as Saved, shows the server's
// words, and "Try again" starts at the write that failed. What stops the save before anything is
// written is an error summary whose links move to the place: a field that is not valid, a folder that
// would be left with nobody (its row marked), the self rule, a missing group, a change made elsewhere.
//
// `PersonPowersDialog` is users 3.5's confirmation, opened by Save when the role or SSH changes, with
// the other changes of the save named under it ("Also saves: access to Photos and Music.").
import type { UserAccount } from "@atrium-ui/react-api-omv/generated";
import { isRpcError } from "@atrium-ui/react-api-omv/transport";
import {
  Button,
  ConfirmDialog,
  ErrorSummary,
  RunSteps,
  SaveDock,
  ServerMessage,
} from "@atrium-ui/react-ui-components";
import type { ReactNode } from "react";
import { Trans, useTranslation } from "react-i18next";
import { isolateName } from "../../format/isolate.ts";
import {
  PersonStepRefused,
  type PersonRefusal,
  type PersonSaveFlow,
  type SavedNote,
} from "../../hooks/usePersonSaveFlow.ts";
import {
  accessTaken,
  type FolderChoices,
} from "../../users/accessByAccount.ts";
import { listWords } from "../../users/personAccess.ts";
import type {
  PersonChanges,
  PersonProblem,
  PersonStep,
} from "../../users/personDraft.ts";
import {
  DETAILS_FIELDS,
  leavesNoAdmin,
  PERSON_SECTIONS,
  type SshLine,
} from "../../users/personPage.ts";
import { FolderNameText } from "../atoms/FolderNameText.tsx";
import { PersonNameText } from "../atoms/PersonNameText.tsx";
import { ServiceWarnLine } from "../molecules/ServiceWarnLine.tsx";

/** The changes as one phrase each, in the order of the page. */
function useChangeParts() {
  const { t } = useTranslation();
  return (changes: PersonChanges, without?: "powers"): string[] => {
    const names = (list: readonly string[]) => listWords(list.map(isolateName));
    const parts: string[] = [];
    if (changes.folders.length > 0) {
      parts.push(
        t("personPage.save.part.access", {
          list: names(changes.folders.map((f) => f.folder.name)),
        }),
      );
    }
    if (changes.joined.length > 0) {
      parts.push(
        t("personPage.save.part.joined", { list: names(changes.joined) }),
      );
    }
    if (changes.left.length > 0) {
      parts.push(t("personPage.save.part.left", { list: names(changes.left) }));
    }
    if (changes.leftSystem.length > 0) {
      parts.push(
        t("personPage.save.part.leftSystem", {
          list: names(changes.leftSystem),
        }),
      );
    }
    if (changes.keysAdded.length > 0) {
      parts.push(
        t("personPage.save.part.keysAdded", {
          count: changes.keysAdded.length,
        }),
      );
    }
    if (changes.keysRemoved.length > 0) {
      parts.push(
        t("personPage.save.part.keysRemoved", {
          count: changes.keysRemoved.length,
        }),
      );
    }
    if (without !== "powers") {
      if (changes.admin !== null) {
        parts.push(t(`personPage.save.part.${changes.admin}Admin`));
      }
      if (changes.ssh !== null) {
        parts.push(t(`personPage.save.part.${changes.ssh}Ssh`));
      }
    }
    if (changes.description) {
      parts.push(t("personPage.save.part.description"));
    }
    if (changes.email) {
      parts.push(t("personPage.save.part.email"));
    }
    return parts;
  };
}

/** What the changes take away, each a line for the warning shape (UI-8). */
function usePersonCuts() {
  const { t } = useTranslation();
  return (
    name: string,
    changes: PersonChanges,
    choices: FolderChoices,
  ): { id: string; text: string }[] => {
    const names = (list: readonly string[]) => listWords(list.map(isolateName));
    const who = isolateName(name);
    const lines: { id: string; text: string }[] = [];
    const taken = accessTaken(changes.folders, choices);
    if (taken.lost.length > 0) {
      lines.push({
        id: "lost",
        text: t("personPage.save.cut.lost", {
          name: who,
          folders: names(taken.lost),
        }),
      });
    }
    if (taken.readOnly.length > 0) {
      lines.push({
        id: "read-only",
        text: t("personPage.save.cut.readOnly", {
          name: who,
          folders: names(taken.readOnly),
        }),
      });
    }
    if (changes.left.length > 0) {
      lines.push({
        id: "left",
        text: t("personPage.save.cut.left", {
          name: who,
          groups: names(changes.left),
          count: changes.left.length,
        }),
      });
    }
    if (changes.leftSystem.length > 0) {
      lines.push({
        id: "left-system",
        text: t("personPage.save.cut.leftSystem", {
          name: who,
          groups: names(changes.leftSystem),
        }),
      });
    }
    if (changes.keysRemoved.length > 0) {
      lines.push({
        id: "keys-removed",
        text: t("personPage.save.cut.keysRemoved", {
          name: who,
          count: changes.keysRemoved.length,
        }),
      });
    }
    return lines;
  };
}

const sentence = (parts: readonly string[]): string => {
  const text = parts.join(", ");
  return text === "" ? "" : `${text.charAt(0).toUpperCase()}${text.slice(1)}.`;
};

function ProblemWords({
  problem,
  name,
}: {
  problem: PersonProblem;
  name: string;
}): ReactNode {
  const { t } = useTranslation();
  switch (problem.kind) {
    case "description":
      return problem.key === "refused"
        ? t("forms.refused")
        : problem.key === "tooLong"
          ? t("person.details.descriptionTooLong")
          : t("person.details.descriptionChars");
    case "email":
      return problem.refused === true
        ? t("forms.refused")
        : t("person.details.emailInvalid");
    case "lastAccess":
      return t("personPage.save.lastAccess", {
        name: isolateName(name),
        folder: isolateName(problem.folder),
      });
    case "selfAdmin":
      return problem.self === "self"
        ? t("personCan.adminSelf")
        : t("personCan.adminUnknownSelf");
    case "noGroup":
      return problem.group === "admin"
        ? t("personCan.adminNoGroup")
        : t("personCan.sshNoGroup");
  }
}

function RefusalWords({
  refusal,
  name,
  folderName,
}: {
  refusal: PersonRefusal;
  name: string;
  folderName: (uuid: string) => string;
}): ReactNode {
  const { t } = useTranslation();
  const slot = { name: <PersonNameText value={name} /> };
  switch (refusal.kind) {
    case "changed":
      return <Trans i18nKey="person.changedElsewhere" components={slot} />;
    case "gone":
      return <Trans i18nKey="person.gone" components={slot} />;
    case "self":
      return t("personCan.adminUnknownSelf");
    case "folderGone":
      return t("personPage.save.folderGone", {
        folders: listWords(refusal.folders.map(isolateName)),
      });
    case "folderChanged":
      return (
        <span className="flex flex-col gap-1">
          {refusal.folders.map((f) => (
            <span key={f.uuid}>
              <Trans
                i18nKey="access.changedElsewhere"
                components={{ folder: <FolderNameText value={f.name} /> }}
              />
            </span>
          ))}
        </span>
      );
    case "lastAccess":
      return (
        <span className="flex flex-col gap-1">
          {refusal.uuids.map((uuid) => (
            <span key={uuid}>
              {t("personPage.save.lastAccess", {
                name: isolateName(name),
                folder: isolateName(folderName(uuid)),
              })}
            </span>
          ))}
        </span>
      );
  }
}

const problemTarget = (problem: PersonProblem | PersonRefusal) => {
  switch (problem.kind) {
    case "description":
      return DETAILS_FIELDS.description;
    case "email":
      return DETAILS_FIELDS.email;
    case "lastAccess":
    case "folderChanged":
    case "folderGone":
      return PERSON_SECTIONS.open;
    case "selfAdmin":
    case "noGroup":
    case "self":
      return PERSON_SECTIONS.powers;
    default:
      return undefined;
  }
};

export function PersonSaveBar({
  name,
  changes,
  choices,
  flow,
  savedNote,
  folderName,
  onSave,
  onDiscard,
  onShowCurrent,
}: {
  name: string;
  changes: PersonChanges;
  /** The folder access choices, for what a change takes away. */
  choices: FolderChoices;
  flow: PersonSaveFlow;
  savedNote: SavedNote | null;
  /** A folder's name by UUID, for a refusal that names folders. */
  folderName: (uuid: string) => string;
  onSave: () => void;
  onDiscard: () => void;
  /** Reads again; the reader's changes stay, on what is stored now. */
  onShowCurrent: () => void;
}) {
  const { t } = useTranslation();
  const parts = useChangeParts();
  const cuts = usePersonCuts()(name, changes, choices);
  const stepWords = (step: PersonStep) =>
    step.kind === "account"
      ? t("personPage.save.account", { name: isolateName(name) })
      : t("personPage.save.access", { folder: isolateName(step.folder) });
  const running = flow.kind === "checking" || flow.kind === "running";
  const failed = flow.kind === "failed" ? flow : null;
  const refused =
    flow.kind === "problems" || flow.kind === "refused" || flow.kind === "busy";
  if (
    changes.count === 0 &&
    flow.kind !== "running" &&
    flow.kind !== "failed"
  ) {
    return savedNote === null ? null : (
      <div role="status" className="flex max-w-prose flex-col gap-1 text-sm">
        <p>
          {savedNote.admin
            ? t("personCan.savedNoteAdmin")
            : t("users.savedNote")}
        </p>
        {savedNote.groups ? <p>{t("personGroups.reconnect")}</p> : null}
      </div>
    );
  }
  const steps =
    flow.kind === "running" || flow.kind === "failed"
      ? flow.steps.map((step, i) => ({
          id: step.kind === "account" ? "account" : step.uuid,
          label: stepWords(step),
          state: flow.status[i] ?? "waiting",
        }))
      : [];
  const summary =
    flow.kind === "problems"
      ? flow.problems.map((p, i) => ({
          id: `${p.kind}-${String(i)}`,
          message: <ProblemWords problem={p} name={name} />,
          fieldId: problemTarget(p),
        }))
      : flow.kind === "refused"
        ? [
            {
              id: flow.refusal.kind,
              message: (
                <RefusalWords
                  refusal={flow.refusal}
                  name={name}
                  folderName={folderName}
                />
              ),
              fieldId: problemTarget(flow.refusal),
            },
          ]
        : flow.kind === "busy"
          ? [
              {
                id: "busy",
                message: t("personPage.save.busy", {
                  action: t(`users.action.${flow.action}`),
                }),
              },
            ]
          : [];
  const failedStep =
    failed === null || failed.failedAt < 0
      ? null
      : (failed.steps[failed.failedAt] ?? null);
  const error = failed?.error;
  const showCurrent =
    flow.kind === "refused" &&
    (flow.refusal.kind === "changed" || flow.refusal.kind === "folderChanged");
  return (
    <SaveDock
      role="region"
      aria-label={t("sharedFolder.page.save.region")}
      refused={refused || failed !== null}
    >
      {summary.length > 0 && "attempt" in flow ? (
        <ErrorSummary
          title={t("sharedFolder.page.save.refused")}
          problems={summary}
          attempt={flow.attempt}
        />
      ) : null}
      {showCurrent ? (
        <div>
          <Button variant="neutral" size="sm" onClick={onShowCurrent}>
            {t("person.showCurrent")}
          </Button>
        </div>
      ) : null}
      {steps.length > 0 ? (
        <RunSteps
          aria-label={t("personPage.save.steps", { name: isolateName(name) })}
          steps={steps}
          ring="selected"
          stateWords={{
            waiting: t("sharedFolder.page.save.state.waiting"),
            running: t("sharedFolder.page.save.state.running"),
            done: t("sharedFolder.page.save.state.done"),
            failed: t("sharedFolder.page.save.state.failed"),
          }}
        />
      ) : null}
      {failed !== null ? (
        <div role="alert" className="flex flex-col gap-1 text-sm">
          <p className="font-medium text-critical-label">
            {failedStep === null
              ? t("sharedFolder.page.save.state.failed")
              : t("sharedFolder.page.save.failed", {
                  step: stepWords(failedStep),
                })}
          </p>
          {error instanceof PersonStepRefused ? (
            <p>
              {error.reason === "folderGone" ? (
                t("personPage.save.folderGone", {
                  folders:
                    failedStep?.kind === "access"
                      ? isolateName(failedStep.folder)
                      : "",
                })
              ) : error.reason === "folderChanged" &&
                error.folder !== undefined ? (
                <Trans
                  i18nKey="access.changedElsewhere"
                  components={{
                    folder: <FolderNameText value={error.folder.name} />,
                  }}
                />
              ) : (
                t("personPage.save.busy", {
                  action: t("shares.action.access"),
                })
              )}
            </p>
          ) : isRpcError(error) ? (
            <ServerMessage label={t("app.serverMessage")}>
              {error.message}
            </ServerMessage>
          ) : null}
        </div>
      ) : null}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5">
        <div
          aria-live="polite"
          className="flex min-w-0 max-w-[60ch] flex-col gap-0.5"
        >
          {changes.count > 0 ? (
            <>
              <span className="font-semibold text-foreground">
                {t("sharedFolder.page.save.count", { count: changes.count })}
              </span>
              <span className="text-sm text-muted-foreground">
                {sentence(parts(changes))}
              </span>
            </>
          ) : null}
          {changes.count > 0 && !running && cuts.length > 0 ? (
            <div className="mt-1 flex flex-col gap-line">
              {cuts.map((cut) => (
                <ServiceWarnLine key={cut.id}>{cut.text}</ServiceWarnLine>
              ))}
            </div>
          ) : null}
        </div>
        {changes.count > 0 ? (
          <div className="ms-auto flex gap-2">
            <Button variant="neutral" disabled={running} onClick={onDiscard}>
              {t("sharedFolder.page.save.discard")}
            </Button>
            <Button variant="primary" loading={running} onClick={onSave}>
              {running
                ? t("sharedFolder.page.save.saving")
                : failed !== null
                  ? t("sharedFolder.page.save.tryAgain")
                  : t("sharedFolder.page.save.save", { count: changes.count })}
            </Button>
          </div>
        ) : null}
      </div>
    </SaveDock>
  );
}

/** Users 3.5's confirmation, before anything is written, with the save's other changes under it. */
export function PersonPowersDialog({
  open,
  name,
  changes,
  users,
  sshLine,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  name: string;
  changes: PersonChanges;
  /** Every listed person, for "only the built-in admin is left" (3.5). */
  users: readonly UserAccount[];
  sshLine: SshLine;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const { t } = useTranslation();
  const parts = useChangeParts();
  const slot = { name: <PersonNameText value={name} /> };
  const items: ReactNode[] = [];
  if (changes.admin !== null) {
    const key = changes.admin === "make" ? "makeAdmin" : "removeAdmin";
    items.push(
      <Trans
        key={key}
        i18nKey={`personCan.confirm.${key}`}
        components={slot}
      />,
    );
    if (changes.admin === "remove" && leavesNoAdmin(users, name)) {
      items.push(t("personCan.confirm.lastAdmin"));
    }
  }
  if (changes.ssh !== null) {
    const key = changes.ssh === "allow" ? "allowSsh" : "removeSsh";
    items.push(
      <Trans
        key={key}
        i18nKey={`personCan.confirm.${key}`}
        components={slot}
      />,
    );
    if (changes.ssh === "allow" && sshLine === "off") {
      items.push(t("personCan.sshOff"));
    }
  }
  const others = parts(changes, "powers");
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          onCancel();
        }
      }}
      title={t("personCan.confirm.title", { name: isolateName(name) })}
      description={
        <>
          {items.map((item, i) => (
            <span key={`c${String(i)}`} className="mb-2 block">
              {item}
            </span>
          ))}
          {changes.admin !== null ? (
            <>
              <span className="mb-2 block">
                {t("personCan.confirm.nextSignIn")}
              </span>
              {changes.ssh !== null ? (
                <span className="mb-2 block">
                  {t("personCan.confirm.sshNow")}
                </span>
              ) : null}
            </>
          ) : (
            <span className="mb-2 block">{t("personCan.confirm.now")}</span>
          )}
          {others.length === 0 ? null : (
            <span className="block text-muted-foreground">
              {t("personPage.save.also", { list: others.join(", ") })}
            </span>
          )}
        </>
      }
      cancelLabel={t("personCan.confirm.cancel")}
      confirmLabel={t("personCan.confirm.save")}
      onConfirm={onConfirm}
    />
  );
}
