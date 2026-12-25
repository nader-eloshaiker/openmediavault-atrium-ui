// SPDX-License-Identifier: GPL-3.0-or-later
// Create a self-signed certificate (docs/design/redesign-system.md 7): the common name (the NAS's host
// name filled in), how long it is valid, the key size and the country, with the other subject fields
// behind "More subject fields". One press of "Create the certificate" makes it (CertificateMgmt.create,
// which makes the key on the NAS); the dialog then closes and the new row is marked "Not applied yet".
// A refusal keeps the dialog open with the server's message.
//
// The draft is in the form layer (docs/design/forms.md): certificateModel's rules give the words, and
// the contract's schema for CertificateMgmt.create checks the request under them. The problems show
// once the reader has tried to create.
import { CertificateMgmtCreateRequestSchema } from "@atrium-ui/react-api-omv/forms";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Disclosure,
  DisclosurePanel,
  DisclosureTrigger,
  Field,
  FieldControl,
  FieldError,
  FieldHint,
  FieldLabel,
  SegmentedChoice,
  useToast,
  type FieldWidth,
} from "@atrium-ui/react-ui-components";
import { useId, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { contractRefuses } from "../../forms/contractRefuses.ts";
import { useAtriumForm } from "../../forms/useAtriumForm.ts";
import { useCertificateWrites } from "../../hooks/useCertificateWrites.ts";
import {
  CERTIFICATE_YEARS,
  createProblems,
  createRequest,
  KEY_SIZES,
  newCreateDraft,
  type CertificateYears,
  type CreateDraft,
  type CreateField,
  type CreateProblem,
} from "../../system/certificateModel.ts";
import { WriteFailed } from "../molecules/WriteFailed.tsx";

/** The fields the reader types, each with its words. */
const CREATE_FIELDS: readonly CreateField[] = [
  "cn",
  "c",
  "st",
  "l",
  "o",
  "ou",
  "email",
];

const NOTHING_REFUSED: ReadonlySet<string> = new Set();

export function CertificateCreateDialog({
  open,
  hostname,
  onClose,
}: {
  open: boolean;
  /** The NAS's host name, the common name it starts with. */
  hostname: string;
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
          className="w-[min(36rem,calc(100vw-2rem))]"
          helpStartShown
        >
          <CreateForm
            hostname={hostname}
            onRunning={setRunning}
            onClose={onClose}
          />
        </DialogContent>
      ) : null}
    </Dialog>
  );
}

const PROBLEM_WORD = {
  empty: "system.certificates.create.problem.cnEmpty",
  country: "system.certificates.create.problem.country",
  email: "system.certificates.create.problem.email",
  line: "system.certificates.create.problem.line",
} as const;

function CreateForm({
  hostname,
  onRunning,
  onClose,
}: {
  hostname: string;
  onRunning: (running: boolean) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const writes = useCertificateWrites();
  const wordOf = (problem: CreateProblem): string => {
    if (problem.code === "tooLong") {
      return problem.field === "cn"
        ? t("system.certificates.create.problem.cnTooLong")
        : t("system.certificates.create.problem.tooLong");
    }
    return t(PROBLEM_WORD[problem.code]);
  };
  const [start] = useState(() => newCreateDraft(hostname));
  const form = useAtriumForm<CreateDraft>({
    defaultValues: start,
    validate: (shown) => {
      const problems = createProblems(shown);
      const request = createRequest(shown);
      const refused =
        request === null
          ? NOTHING_REFUSED
          : contractRefuses(CertificateMgmtCreateRequestSchema, request);
      const out: Partial<Record<CreateField, string>> = {};
      for (const field of CREATE_FIELDS) {
        const found = problems.find((p) => p.field === field);
        out[field] =
          found !== undefined
            ? wordOf(found)
            : refused.has(field)
              ? t("forms.refused")
              : undefined;
      }
      return out;
    },
  });
  const draft = form.values;
  const [running, setRunning] = useState(false);
  const [failure, setFailure] = useState<{ error: unknown } | null>(null);
  const yearsId = useId();
  const sizeId = useId();
  const edit = (change: Partial<CreateDraft>) => {
    setFailure(null);
    form.edit(change);
  };

  const problemOf = (field: CreateField): string | undefined =>
    form.tried ? form.problems[field] : undefined;

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    form.attempt();
    const data = createRequest(draft);
    if (data === null || !form.valid || running) {
      return;
    }
    setRunning(true);
    onRunning(true);
    setFailure(null);
    try {
      await writes.createCertificate(data);
      toast.show({ title: t("system.certificates.create.done") });
      onRunning(false);
      onClose();
    } catch (error) {
      setFailure({ error });
      setRunning(false);
      onRunning(false);
    }
  };

  const more = (["st", "l", "o", "ou", "email"] as const).filter(
    (field) => draft[field].trim() !== "",
  ).length;
  const moreProblem = (["st", "l", "o", "ou", "email"] as const).some(
    (field) => problemOf(field) !== undefined,
  );

  return (
    <form
      noValidate
      onSubmit={(event) => void submit(event)}
      className="flex flex-col gap-5"
    >
      <DialogHeader>
        <DialogTitle>{t("system.certificates.create.title")}</DialogTitle>
        <DialogDescription>
          {t("system.certificates.create.lead")}
        </DialogDescription>
      </DialogHeader>

      {failure === null ? null : (
        <WriteFailed
          title={t("system.certificates.create.failed")}
          error={failure.error}
        />
      )}

      <TextField
        label={t("system.certificates.create.cn")}
        hint={t("system.certificates.create.cnHint")}
        value={draft.cn}
        error={problemOf("cn")}
        readOnly={running}
        mono
        width="wide"
        onChange={(cn) => edit({ cn })}
      />

      <div className="flex min-w-0 flex-col gap-1.5">
        <span id={yearsId} className="text-base font-medium">
          {t("system.certificates.create.years")}
        </span>
        <SegmentedChoice<string>
          aria-labelledby={yearsId}
          aria-label={t("system.certificates.create.years")}
          options={CERTIFICATE_YEARS.map((years) => ({
            value: String(years),
            label: t("system.certificates.create.year", { count: years }),
          }))}
          value={String(draft.years)}
          disabled={running}
          onValueChange={(value) =>
            edit({ years: Number(value) as CertificateYears })
          }
        />
      </div>

      <div className="flex min-w-0 flex-col gap-1.5">
        <span id={sizeId} className="text-base font-medium">
          {t("system.certificates.create.size")}
        </span>
        <SegmentedChoice<string>
          aria-labelledby={sizeId}
          aria-label={t("system.certificates.create.size")}
          options={KEY_SIZES.map((size) => ({
            value: String(size),
            label: t("system.certificates.create.bits", { size }),
          }))}
          value={String(draft.size)}
          disabled={running}
          onValueChange={(value) =>
            edit({ size: Number(value) === 2048 ? 2048 : 4096 })
          }
        />
      </div>

      <TextField
        label={t("system.certificates.create.country")}
        hint={t("system.certificates.create.countryHint")}
        hintKind="rule"
        value={draft.c}
        error={problemOf("c")}
        readOnly={running}
        width="code"
        autoCapitalize="characters"
        maxLength={2}
        onChange={(c) => edit({ c: c.toUpperCase() })}
      />

      <Disclosure defaultOpen={moreProblem}>
        <DisclosureTrigger>
          {more === 0
            ? t("system.certificates.create.more")
            : `${t("system.certificates.create.more")} (${String(more)})`}
        </DisclosureTrigger>
        <DisclosurePanel>
          <div className="flex flex-col gap-5 pt-3">
            {(["st", "l", "o", "ou"] as const).map((field) => (
              <TextField
                key={field}
                label={t(`system.certificates.create.${field}`)}
                value={draft[field]}
                error={problemOf(field)}
                readOnly={running}
                width="wide"
                onChange={(value) => edit({ [field]: value })}
              />
            ))}
            <TextField
              label={t("system.certificates.create.email")}
              value={draft.email}
              error={problemOf("email")}
              readOnly={running}
              type="email"
              width="wide"
              autoComplete="off"
              onChange={(email) => edit({ email })}
            />
          </div>
        </DisclosurePanel>
      </Disclosure>

      <DialogFooter>
        <Button
          type="button"
          variant="neutral"
          disabled={running}
          onClick={onClose}
        >
          {t("system.certificates.create.cancel")}
        </Button>
        <Button type="submit" loading={running}>
          {t("system.certificates.create.submit")}
        </Button>
      </DialogFooter>
    </form>
  );
}

function TextField({
  label,
  hint,
  hintKind,
  value,
  error,
  readOnly,
  mono = false,
  width,
  type = "text",
  autoCapitalize,
  autoComplete = "off",
  maxLength,
  onChange,
}: {
  label: string;
  hint?: string;
  /** A rule (what the field accepts) stays in view; a note waits behind "Show help". */
  hintKind?: "note" | "rule";
  value: string;
  error: string | undefined;
  readOnly: boolean;
  mono?: boolean;
  width: FieldWidth;
  type?: "text" | "email";
  autoCapitalize?: string;
  autoComplete?: string;
  maxLength?: number;
  onChange: (value: string) => void;
}) {
  return (
    <Field invalid={error === undefined ? undefined : true}>
      <FieldLabel>{label}</FieldLabel>
      <FieldControl
        type={type}
        dir="auto"
        autoComplete={autoComplete}
        autoCapitalize={autoCapitalize}
        spellCheck={false}
        maxLength={maxLength}
        readOnly={readOnly}
        value={value}
        width={width}
        className={mono ? "font-mono" : undefined}
        onValueChange={(next: string) => onChange(next)}
      />
      {hint === undefined ? null : (
        <FieldHint kind={hintKind}>{hint}</FieldHint>
      )}
      {error === undefined ? null : <FieldError>{error}</FieldError>}
    </Field>
  );
}
