// SPDX-License-Identifier: GPL-3.0-or-later
// The NAS's SSH keys (docs/design/redesign-system.md 7): create one (Ed25519 first, then RSA), import
// one (its public and private halves, each pasted or from a file), or change a stored key's tags. Each
// is one write on one press; a refusal keeps the dialog open with the server's message.
//
// Changing the tags reads the key just before and sends it back with only the tags replaced; no
// private half is sent, and OMV keeps the stored one. An imported private key (UI-6) lives only in this
// dialog's state while it is open (useSecretField, never in the form library's state), masked, and is
// sent once. Each form checks with certificateModel's rules for their words, and with the contract's
// schema for the write under them; a problem shows once the reader has tried to send.
import {
  CertificateMgmtCreateSshRequestSchema,
  CertificateMgmtSetSshRequestSchema,
} from "@atrium-ui/react-api-omv/forms";
import type { SshCertificateListDataItem } from "@atrium-ui/react-api-omv/generated";
import {
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  FieldControl,
  FieldError,
  FieldHint,
  FieldLabel,
  InlineAlert,
  SegmentedChoice,
  TextareaField,
  useToast,
} from "@atrium-ui/react-ui-components";
import { useId, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import {
  contractAccepts,
  contractRefuses,
} from "../../forms/contractRefuses.ts";
import { useAtriumForm } from "../../forms/useAtriumForm.ts";
import { useSecretField } from "../../forms/useSecretField.ts";
import { useCertificateWrites } from "../../hooks/useCertificateWrites.ts";
import { useSystemInformation } from "../../hooks/useSystemInformation.ts";
import {
  NEW_SSH_IMPORT,
  omvVersion,
  sshCreateProblems,
  sshCreateRequest,
  sshImportProblems,
  sshImportRequest,
  sshKeyTypes,
  type SshCreateDraft,
  type SshImportDraft,
  type SshProblem,
} from "../../system/certificateModel.ts";
import { PemFileButton } from "../molecules/PemFileButton.tsx";
import { PrivateKeyField } from "../molecules/PrivateKeyField.tsx";
import { WriteFailed } from "../molecules/WriteFailed.tsx";

/** What the dialog is for. */
export type SshKeyTarget =
  | { mode: "create" }
  | { mode: "import" }
  | { mode: "tags"; key: SshCertificateListDataItem; name: string };

export function SshKeyDialog({
  target,
  onClose,
}: {
  target: SshKeyTarget | null;
  onClose: () => void;
}) {
  const [running, setRunning] = useState(false);
  return (
    <Dialog
      open={target !== null}
      onOpenChange={(next) => {
        if (!next && !running) {
          onClose();
        }
      }}
    >
      {target === null ? null : (
        <DialogContent
          className="w-[min(40rem,calc(100vw-2rem))]"
          helpStartShown={target.mode !== "tags"}
        >
          {target.mode === "create" ? (
            <CreateForm onRunning={setRunning} onClose={onClose} />
          ) : target.mode === "import" ? (
            <ImportForm onRunning={setRunning} onClose={onClose} />
          ) : (
            <TagsForm
              key={target.key.uuid}
              target={target}
              onRunning={setRunning}
              onClose={onClose}
            />
          )}
        </DialogContent>
      )}
    </Dialog>
  );
}

/** "field.code" for each problem the model can give. */
type ProblemKey<P> = P extends { field: infer F; code: infer C }
  ? `${F & string}.${C & string}`
  : never;

const PROBLEM_WORD = {
  "publickey.empty": "system.certificates.ssh.dialog.problem.publickeyEmpty",
  "publickey.notKey": "system.certificates.ssh.dialog.problem.publickeyNotKey",
  "privatekey.empty": "system.certificates.ssh.dialog.problem.privatekeyEmpty",
  "privatekey.notKey":
    "system.certificates.ssh.dialog.problem.privatekeyNotKey",
  "comment.tooLong": "system.certificates.ssh.dialog.problem.tagsTooLong",
  "comment.line": "system.certificates.ssh.dialog.problem.tagsLine",
} as const satisfies Record<ProblemKey<SshProblem>, string>;

/** The state every form here shares: running and the failure, with one write. */
function useWriteForm(onRunning: (running: boolean) => void) {
  const [running, setRunning] = useState(false);
  const [failure, setFailure] = useState<{ error: unknown } | null>(null);
  const run = async (write: () => Promise<unknown>, done: () => void) => {
    if (running) {
      return;
    }
    setRunning(true);
    onRunning(true);
    setFailure(null);
    try {
      await write();
      onRunning(false);
      done();
    } catch (error) {
      setFailure({ error });
      setRunning(false);
      onRunning(false);
    }
  };
  return {
    running,
    failure,
    clearFailure: () => setFailure(null),
    run,
  };
}

const NOTHING_REFUSED: ReadonlySet<string> = new Set();

/** The catalogue keys a field's words come from. */
type WordKey =
  (typeof PROBLEM_WORD)[keyof typeof PROBLEM_WORD] | "forms.refused";

/** A field's words (their catalogue key): the model's first problem with it, else the contract's. */
function fieldWord(
  problems: readonly SshProblem[],
  refused: ReadonlySet<string>,
  field: SshProblem["field"],
): WordKey | undefined {
  const found = problems.find((p) => p.field === field);
  if (found !== undefined) {
    return PROBLEM_WORD[
      `${found.field}.${found.code}` as ProblemKey<SshProblem>
    ];
  }
  return refused.has(field) ? "forms.refused" : undefined;
}

function TagsField({
  value,
  hint,
  error,
  readOnly,
  onChange,
}: {
  value: string;
  hint: string;
  error: string | undefined;
  readOnly: boolean;
  onChange: (value: string) => void;
}) {
  const { t } = useTranslation();
  return (
    <Field invalid={error === undefined ? undefined : true}>
      <FieldLabel>{t("system.certificates.ssh.dialog.tags")}</FieldLabel>
      <FieldControl
        width="wide"
        dir="auto"
        autoComplete="off"
        readOnly={readOnly}
        value={value}
        onValueChange={(next: string) => onChange(next)}
      />
      <FieldHint>{hint}</FieldHint>
      {error === undefined ? null : <FieldError>{error}</FieldError>}
    </Field>
  );
}

function Footer({
  running,
  submit,
  onClose,
}: {
  running: boolean;
  submit: string;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  return (
    <DialogFooter>
      <Button
        type="button"
        variant="neutral"
        disabled={running}
        onClick={onClose}
      >
        {t("system.certificates.ssh.dialog.cancel")}
      </Button>
      <Button type="submit" loading={running}>
        {submit}
      </Button>
    </DialogFooter>
  );
}

function CreateForm({
  onRunning,
  onClose,
}: {
  onRunning: (running: boolean) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const say = (key: WordKey | undefined) =>
    key === undefined ? undefined : t(key);
  const toast = useToast();
  const writes = useCertificateWrites();
  const form = useWriteForm(onRunning);
  // The key types of the server this talks to (OMV 8.8.4 changed them).
  const information = useSystemInformation();
  const types = sshKeyTypes(omvVersion(information.data?.version));
  const fields = useAtriumForm<SshCreateDraft>({
    defaultValues: { type: types[0] ?? "rsa-3072", comment: "" },
    validate: (draft) => {
      const request = sshCreateRequest(draft);
      const refused =
        request === null
          ? NOTHING_REFUSED
          : contractRefuses(CertificateMgmtCreateSshRequestSchema, request);
      return {
        comment: say(fieldWord(sshCreateProblems(draft), refused, "comment")),
      };
    },
  });
  const chosen = fields.values;
  // A type of the other set (the information arrived after the dialog opened) becomes this set's first.
  const draft: SshCreateDraft = types.includes(chosen.type)
    ? chosen
    : { ...chosen, type: types[0] ?? chosen.type };
  const typeId = useId();

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    fields.attempt();
    const data = sshCreateRequest(draft);
    if (data === null || !fields.valid) {
      return;
    }
    void form.run(
      () => writes.createSshKey(data),
      () => {
        toast.show({ title: t("system.certificates.ssh.dialog.created") });
        onClose();
      },
    );
  };

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-5">
      <DialogHeader>
        <DialogTitle>
          {t("system.certificates.ssh.dialog.createTitle")}
        </DialogTitle>
      </DialogHeader>
      {form.failure === null ? null : (
        <WriteFailed
          title={t("system.certificates.ssh.dialog.createFailed")}
          error={form.failure.error}
        />
      )}
      <div className="flex min-w-0 flex-col gap-1.5">
        <span id={typeId} className="text-base font-medium">
          {t("system.certificates.ssh.dialog.type")}
        </span>
        <SegmentedChoice<SshCreateDraft["type"]>
          aria-labelledby={typeId}
          aria-label={t("system.certificates.ssh.dialog.type")}
          options={types.map((type) => ({
            value: type,
            label: t(`system.certificates.ssh.dialog.types.${type}`),
          }))}
          value={draft.type}
          disabled={form.running}
          onValueChange={(type) => {
            form.clearFailure();
            fields.set({ ...draft, type });
          }}
        />
      </div>
      <TagsField
        value={draft.comment}
        hint={t("system.certificates.ssh.dialog.tagsHint")}
        error={fields.tried ? fields.problems.comment : undefined}
        readOnly={form.running}
        onChange={(comment) => {
          form.clearFailure();
          fields.set({ ...draft, comment });
        }}
      />
      <Footer
        running={form.running}
        submit={t("system.certificates.ssh.dialog.create")}
        onClose={onClose}
      />
    </form>
  );
}

function ImportForm({
  onRunning,
  onClose,
}: {
  onRunning: (running: boolean) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const say = (key: WordKey | undefined) =>
    key === undefined ? undefined : t(key);
  const toast = useToast();
  const writes = useCertificateWrites();
  const form = useWriteForm(onRunning);
  // The private half (UI-6) is kept apart from the form's state.
  const privateKey = useSecretField();
  /** The model's problems and the contract's refusals of the whole import. */
  const checks = (draft: SshImportDraft) => {
    const request = sshImportRequest(draft);
    return {
      problems: sshImportProblems(draft),
      refused:
        request === null
          ? NOTHING_REFUSED
          : contractRefuses(CertificateMgmtSetSshRequestSchema, request),
    };
  };
  const fields = useAtriumForm<Omit<SshImportDraft, "privatekey">>({
    defaultValues: {
      publickey: NEW_SSH_IMPORT.publickey,
      comment: NEW_SSH_IMPORT.comment,
    },
    validate: (shown) => {
      const { problems, refused } = checks({
        ...shown,
        privatekey: privateKey.value,
      });
      return {
        publickey: say(fieldWord(problems, refused, "publickey")),
        comment: say(fieldWord(problems, refused, "comment")),
      };
    },
  });
  const draft: SshImportDraft = {
    ...fields.values,
    privatekey: privateKey.value,
  };
  const whole = checks(draft);
  const privateWord = say(
    fieldWord(whole.problems, whole.refused, "privatekey"),
  );
  const wordOf = (field: "publickey" | "comment") =>
    fields.tried ? fields.problems[field] : undefined;
  const [fileProblem, setFileProblem] = useState<string | null>(null);
  const edit = (change: Partial<SshImportDraft>) => {
    form.clearFailure();
    setFileProblem(null);
    const { privatekey, ...rest } = change;
    if (privatekey !== undefined) {
      privateKey.onChange(privatekey);
    }
    if (Object.keys(rest).length > 0) {
      fields.edit(rest);
    }
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    fields.attempt();
    const data = sshImportRequest(draft);
    if (data === null || !fields.valid || privateWord !== undefined) {
      return;
    }
    void form.run(
      () => writes.importSshKey(data),
      () => {
        toast.show({ title: t("system.certificates.ssh.dialog.imported") });
        onClose();
      },
    );
  };

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-5">
      <DialogHeader>
        <DialogTitle>
          {t("system.certificates.ssh.dialog.importTitle")}
        </DialogTitle>
      </DialogHeader>
      {form.failure === null ? null : (
        <WriteFailed
          title={t("system.certificates.ssh.dialog.importFailed")}
          error={form.failure.error}
        />
      )}
      {fileProblem === null ? null : (
        <InlineAlert tone="neutral">{fileProblem}</InlineAlert>
      )}
      <div className="flex min-w-0 flex-col gap-2">
        <TextareaField
          label={t("system.certificates.ssh.dialog.publickey")}
          hint={t("system.certificates.ssh.dialog.publickeyHint")}
          hintKind="rule"
          error={wordOf("publickey")}
          mono
          rows={2}
          maxRows={6}
          readOnly={form.running}
          value={draft.publickey}
          onChange={(event) => edit({ publickey: event.target.value })}
        />
        <div>
          <PemFileButton
            what={t("system.certificates.file.publickey")}
            accept=".pub,text/plain"
            disabled={form.running}
            onText={(publickey) => edit({ publickey })}
            onRefused={setFileProblem}
          />
        </div>
      </div>
      <PrivateKeyField
        label={t("system.certificates.ssh.dialog.privatekey")}
        what={t("system.certificates.file.privatekey")}
        hint={t("system.certificates.ssh.dialog.privatekeyHint")}
        error={fields.tried ? privateWord : undefined}
        revealLabel={t("system.certificates.import.reveal")}
        disabled={form.running}
        onChange={(privatekey) => edit({ privatekey })}
        onFileRefused={setFileProblem}
      />
      <TagsField
        value={draft.comment}
        hint={t("system.certificates.ssh.dialog.tagsOnlyHint")}
        error={wordOf("comment")}
        readOnly={form.running}
        onChange={(comment) => edit({ comment })}
      />
      <Footer
        running={form.running}
        submit={t("system.certificates.ssh.dialog.importSubmit")}
        onClose={onClose}
      />
    </form>
  );
}

function TagsForm({
  target,
  onRunning,
  onClose,
}: {
  target: Extract<SshKeyTarget, { mode: "tags" }>;
  onRunning: (running: boolean) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const say = (key: WordKey | undefined) =>
    key === undefined ? undefined : t(key);
  const toast = useToast();
  const writes = useCertificateWrites();
  const form = useWriteForm(onRunning);
  const fields = useAtriumForm<{ comment: string }>({
    defaultValues: { comment: target.key.comment },
    validate: ({ comment: tags }) => {
      const problems = sshCreateProblems({ type: "ed25519", comment: tags });
      const refused =
        problems.length === 0 &&
        !contractAccepts(
          CertificateMgmtSetSshRequestSchema.entries.comment,
          tags.trim(),
        )
          ? new Set(["comment"])
          : NOTHING_REFUSED;
      return { comment: say(fieldWord(problems, refused, "comment")) };
    },
  });
  const comment = fields.values.comment;

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    fields.attempt();
    if (!fields.valid) {
      return;
    }
    if (comment.trim() === target.key.comment.trim()) {
      onClose();
      return;
    }
    void form.run(
      () => writes.changeSshTags(target.key.uuid, comment),
      () => {
        toast.show({ title: t("system.certificates.ssh.dialog.changed") });
        onClose();
      },
    );
  };

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-5">
      <DialogHeader>
        <DialogTitle className="[overflow-wrap:anywhere]">
          {t("system.certificates.ssh.dialog.tagsTitle", {
            name: target.name,
          })}
        </DialogTitle>
      </DialogHeader>
      {form.failure === null ? null : (
        <WriteFailed
          title={t("system.certificates.ssh.dialog.changeFailed")}
          error={form.failure.error}
        />
      )}
      <TagsField
        value={comment}
        hint={t("system.certificates.ssh.dialog.tagsOnlyHint")}
        error={fields.tried ? fields.problems.comment : undefined}
        readOnly={form.running}
        onChange={(next) => {
          form.clearFailure();
          fields.edit({ comment: next });
        }}
      />
      <Footer
        running={form.running}
        submit={t("system.certificates.ssh.dialog.change")}
        onClose={onClose}
      />
    </form>
  );
}
