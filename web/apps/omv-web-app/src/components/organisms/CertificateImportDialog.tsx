// SPDX-License-Identifier: GPL-3.0-or-later
// Import a TLS certificate (docs/design/redesign-system.md 7): the certificate and its private key,
// each pasted or read from a file, and the tags. One press of "Import the certificate" sends them
// (CertificateMgmt.set with OMV's placeholder UUID); OMV checks that they are PEM data that belong
// together and refuses them otherwise, with its message shown here.
//
// The private key (UI-6) lives only in this dialog's state while it is open (useSecretField, never in
// the form library's state): it is masked, never shown back, sent once, and dropped with the form when
// the dialog closes. The certificate and the tags are in the form layer (docs/design/forms.md):
// certificateModel's rules give the words, and the contract's schema for CertificateMgmt.set checks
// the request under them. The problems show once the reader has tried to import.
import { CertificateMgmtSetRequestSchema } from "@atrium-ui/react-api-omv/forms";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  FieldControl,
  FieldError,
  FieldHint,
  FieldLabel,
  InlineAlert,
  TextareaField,
  useToast,
} from "@atrium-ui/react-ui-components";
import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { contractRefuses } from "../../forms/contractRefuses.ts";
import { useAtriumForm } from "../../forms/useAtriumForm.ts";
import { useSecretField } from "../../forms/useSecretField.ts";
import { useCertificateWrites } from "../../hooks/useCertificateWrites.ts";
import {
  importProblems,
  importRequest,
  NEW_IMPORT,
  type ImportDraft,
  type ImportProblem,
} from "../../system/certificateModel.ts";
import { PemFileButton } from "../molecules/PemFileButton.tsx";
import { PrivateKeyField } from "../molecules/PrivateKeyField.tsx";
import { WriteFailed } from "../molecules/WriteFailed.tsx";

export function CertificateImportDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [running, setRunning] = useState(false);
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !running) {
          onClose();
        }
      }}
    >
      {open ? (
        <DialogContent
          className="w-[min(40rem,calc(100vw-2rem))]"
          helpStartShown
        >
          <ImportForm onRunning={setRunning} onClose={onClose} />
        </DialogContent>
      ) : null}
    </Dialog>
  );
}

/** "field.code" for each problem the model can give. */
type ProblemKey<P> = P extends { field: infer F; code: infer C }
  ? `${F & string}.${C & string}`
  : never;

const PROBLEM_WORD = {
  "certificate.empty": "system.certificates.import.problem.certificateEmpty",
  "certificate.notPem": "system.certificates.import.problem.certificateNotPem",
  "certificate.tooLong": "system.certificates.import.problem.tooLong",
  "privatekey.empty": "system.certificates.import.problem.keyEmpty",
  "privatekey.notPem": "system.certificates.import.problem.keyNotPem",
  "privatekey.tooLong": "system.certificates.import.problem.tooLong",
  "comment.tooLong": "system.certificates.import.problem.tagsTooLong",
  "comment.line": "system.certificates.import.problem.tagsLine",
} as const satisfies Record<ProblemKey<ImportProblem>, string>;

const NOTHING_REFUSED: ReadonlySet<string> = new Set();

function ImportForm({
  onRunning,
  onClose,
}: {
  onRunning: (running: boolean) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const writes = useCertificateWrites();
  // The private key (UI-6) is kept apart from the form's state.
  const privateKey = useSecretField();
  /** The words of a field: the model's first problem with it, else the contract's refusal. */
  const wordsOf = (whole: ImportDraft) => {
    const problems = importProblems(whole);
    const request = importRequest(whole);
    const refused =
      request === null
        ? NOTHING_REFUSED
        : contractRefuses(CertificateMgmtSetRequestSchema, request);
    return (field: ImportProblem["field"]): string | undefined => {
      const found = problems.find((p) => p.field === field);
      if (found !== undefined) {
        return t(
          PROBLEM_WORD[
            `${found.field}.${found.code}` as ProblemKey<ImportProblem>
          ],
        );
      }
      return refused.has(field) ? t("forms.refused") : undefined;
    };
  };
  const form = useAtriumForm<Omit<ImportDraft, "privatekey">>({
    defaultValues: {
      certificate: NEW_IMPORT.certificate,
      comment: NEW_IMPORT.comment,
    },
    validate: (shown) => {
      const words = wordsOf({ ...shown, privatekey: privateKey.value });
      return { certificate: words("certificate"), comment: words("comment") };
    },
  });
  const draft: ImportDraft = { ...form.values, privatekey: privateKey.value };
  const privateWord = wordsOf(draft)("privatekey");
  const [running, setRunning] = useState(false);
  const [failure, setFailure] = useState<{ error: unknown } | null>(null);
  const [fileProblem, setFileProblem] = useState<string | null>(null);
  const edit = (change: Partial<ImportDraft>) => {
    setFailure(null);
    setFileProblem(null);
    const { privatekey, ...rest } = change;
    if (privatekey !== undefined) {
      privateKey.onChange(privatekey);
    }
    if (Object.keys(rest).length > 0) {
      form.edit(rest);
    }
  };
  const problemOf = (field: ImportProblem["field"]): string | undefined => {
    if (!form.tried) {
      return undefined;
    }
    return field === "privatekey" ? privateWord : form.problems[field];
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    form.attempt();
    const data = importRequest(draft);
    if (data === null || !form.valid || privateWord !== undefined || running) {
      return;
    }
    setRunning(true);
    onRunning(true);
    setFailure(null);
    try {
      await writes.importCertificate(data);
      toast.show({ title: t("system.certificates.import.done") });
      onRunning(false);
      onClose();
    } catch (error) {
      setFailure({ error });
      setRunning(false);
      onRunning(false);
    }
  };

  return (
    <form
      noValidate
      onSubmit={(event) => void submit(event)}
      className="flex flex-col gap-5"
    >
      <DialogHeader>
        <DialogTitle>{t("system.certificates.import.title")}</DialogTitle>
        <DialogDescription>
          {t("system.certificates.import.lead")}
        </DialogDescription>
      </DialogHeader>

      {failure === null ? null : (
        <WriteFailed
          title={t("system.certificates.import.failed")}
          error={failure.error}
        />
      )}
      {fileProblem === null ? null : (
        <InlineAlert tone="neutral">{fileProblem}</InlineAlert>
      )}

      <div className="flex min-w-0 flex-col gap-2">
        <TextareaField
          label={t("system.certificates.import.certificate")}
          hint={t("system.certificates.import.certificateHint")}
          hintKind="rule"
          error={problemOf("certificate")}
          mono
          rows={4}
          maxRows={10}
          readOnly={running}
          value={draft.certificate}
          onChange={(event) => edit({ certificate: event.target.value })}
        />
        <div>
          <PemFileButton
            what={t("system.certificates.file.certificate")}
            accept=".pem,.crt,.cer,application/x-pem-file"
            disabled={running}
            onText={(certificate) => edit({ certificate })}
            onRefused={setFileProblem}
          />
        </div>
      </div>

      <PrivateKeyField
        label={t("system.certificates.import.privatekey")}
        what={t("system.certificates.file.privatekey")}
        hint={t("system.certificates.import.privatekeyHint")}
        error={problemOf("privatekey")}
        revealLabel={t("system.certificates.import.reveal")}
        disabled={running}
        onChange={(privatekey) => edit({ privatekey })}
        onFileRefused={setFileProblem}
      />

      <Field invalid={problemOf("comment") === undefined ? undefined : true}>
        <FieldLabel>{t("system.certificates.import.tags")}</FieldLabel>
        <FieldControl
          width="wide"
          dir="auto"
          autoComplete="off"
          readOnly={running}
          value={draft.comment}
          onValueChange={(comment: string) => edit({ comment })}
        />
        <FieldHint>{t("system.certificates.import.tagsHint")}</FieldHint>
        {problemOf("comment") === undefined ? null : (
          <FieldError>{problemOf("comment")}</FieldError>
        )}
      </Field>

      <DialogFooter>
        <Button
          type="button"
          variant="neutral"
          disabled={running}
          onClick={onClose}
        >
          {t("system.certificates.import.cancel")}
        </Button>
        <Button type="submit" loading={running}>
          {t("system.certificates.import.submit")}
        </Button>
      </DialogFooter>
    </form>
  );
}
