// SPDX-License-Identifier: GPL-3.0-or-later
// System > Certificates (docs/design/redesign-system.md 7), the logic without React: a certificate's
// name and validity, why one cannot be deleted, and the requests of the dialogs, each with exactly the
// fields OMV takes.
//
// Facts read from OMV 8.6.1 (engined/rpc/certificatemgmt.inc, engined/module/certificates.inc and
// nginx.inc): every write marks the module `certificates`; changing a stored TLS certificate that the
// web interface uses also marks nginx. OMV refuses to delete a certificate or SSH key a setting
// refers to (`_used` in the lists): the web interface (or a plugin such as FTP) for a TLS
// certificate, a copy job for an SSH key. `create` uses the subject as the description when it is
// sent none. setSsh keeps a stored key's private half whatever is sent.
//
// The private keys: a key pasted or read from a file lives only in the open dialog's state and goes
// into one request. Nothing here keeps one.
import type {
  CertificateMgmtCreateRequest,
  CertificateMgmtCreateRequestSize,
  CertificateMgmtCreateSshRequest,
  CertificateMgmtCreateSshRequestType,
  CertificateMgmtSetRequest,
  CertificateMgmtSetSshRequest,
  RsyncJobRow,
  SshCertificate,
  SshCertificateListDataItem,
  SslCertificate,
} from "@atrium-ui/react-api-omv/generated";
import { NEW_OBJECT_UUID } from "../network/dto.ts";

/** The modules a certificate or SSH key write marks pending (read from source). */
export const CERTIFICATE_MODULE = "certificates";

// ---- The list ------------------------------------------------------------------------------------

/**
 * The common name in OpenSSL's subject ("/C=DE/O=Example/CN=nas.example.org"), or "" when it has
 * none. The last CN wins, as browsers read it.
 */
export function commonName(subject: string): string {
  const matches = [...subject.matchAll(/(?:^|\/)CN=([^/]*)/gu)];
  const last = matches.at(-1);
  return last === undefined ? "" : (last[1] ?? "").trim();
}

/** Whether a description is only the subject OMV wrote for it ("/C=DE/CN=nas.example.org"). */
const isSubject = (text: string): boolean =>
  /^(?:\/[A-Za-z]+=[^/]*)+$/u.test(text.trim());

/**
 * A certificate's name: the subject's common name, else its description (tags), else null for one
 * with neither (the page says "Certificate without a name").
 */
export function certificateName(c: SslCertificate): string | null {
  const cn = commonName(c.name);
  if (cn !== "") {
    return cn;
  }
  const comment = c.comment.trim();
  return comment === "" ? null : comment;
}

/** The description to show under the name: none when it repeats the name or is only the subject. */
export function certificateTags(c: SslCertificate): string {
  const comment = c.comment.trim();
  if (comment === "" || isSubject(comment)) {
    return "";
  }
  return comment === certificateName(c) ? "" : comment;
}

const DAY_MS = 86_400_000;
/**
 * A start this close ahead of this computer's clock counts as started: the NAS's clock may be a little
 * ahead, and a certificate made a moment ago starts at the NAS's "now".
 */
const CLOCK_SLACK_MS = 3_600_000;

/** Within this many days of its end a certificate shows the warning. */
export const ENDS_SOON_DAYS = 30;

export type Validity =
  /** OpenSSL could not read the certificate: OMV gives times of 0. */
  | { kind: "unknown" }
  | {
      kind: "valid" | "soon" | "expired" | "notYet";
      from: number;
      to: number;
      /** Whole days until the end; 0 or less once it has ended. */
      daysLeft: number;
      /** How much of the validity has passed, 0 to 1. */
      passed: number;
    };

/** Where a certificate is in its validity at `now` (milliseconds). */
export function validityOf(c: SslCertificate, now: number): Validity {
  if (c.validto <= 0 || c.validfrom <= 0 || c.validto <= c.validfrom) {
    return { kind: "unknown" };
  }
  const from = c.validfrom * 1000;
  const to = c.validto * 1000;
  const daysLeft = Math.ceil((to - now) / DAY_MS);
  const passed = Math.min(1, Math.max(0, (now - from) / (to - from)));
  const kind =
    now >= to
      ? "expired"
      : now < from - CLOCK_SLACK_MS
        ? "notYet"
        : daysLeft <= ENDS_SOON_DAYS
          ? "soon"
          : "valid";
  return { kind, from, to, daysLeft, passed };
}

/** The page's answer (7): how many certificates have ended or end soon. */
export interface CertificatesAnswer {
  status: "ok" | "warning" | "critical" | "unknown";
  expired: number;
  soon: number;
}

export function certificatesAnswer(
  list: readonly SslCertificate[],
  now: number,
): CertificatesAnswer {
  let expired = 0;
  let soon = 0;
  for (const c of list) {
    const v = validityOf(c, now);
    if (v.kind === "expired") {
      expired += 1;
    } else if (v.kind === "soon") {
      soon += 1;
    }
  }
  const status =
    list.length === 0
      ? "unknown"
      : expired > 0
        ? "critical"
        : soon > 0
          ? "warning"
          : "ok";
  return { status, expired, soon };
}

/**
 * Why a TLS certificate cannot be deleted: the web interface uses it (its setting names it), another
 * setting does (OMV says only that one refers to it), or nothing does (null).
 */
export function sslUse(
  c: SslCertificate,
  webCertificate: string | undefined,
): "web" | "other" | null {
  if (c._used !== true) {
    return null;
  }
  return webCertificate !== undefined && webCertificate === c.uuid
    ? "web"
    : "other";
}

/** Why an SSH key cannot be deleted: the copy jobs that use it, another setting, or nothing. */
export function sshUse(
  key: SshCertificateListDataItem,
  jobs: readonly Pick<RsyncJobRow, "sshcertificateref">[] | undefined,
): { kind: "jobs"; count: number } | { kind: "other" } | null {
  if (key._used !== true) {
    return null;
  }
  const count = (jobs ?? []).filter(
    (job) => job.sshcertificateref === key.uuid,
  ).length;
  return count > 0 ? { kind: "jobs", count } : { kind: "other" };
}

/**
 * The public key shortened for a row: its type and the end of the key. The start says only the type
 * again (every Ed25519 key starts AAAAC3NzaC1lZDI1NTE5), so the end is what tells two keys apart.
 */
export function shortKey(publickey: string): string {
  const [type = "", body = ""] = publickey.trim().split(/\s+/u);
  if (body.length <= 20) {
    return `${type} ${body}`.trim();
  }
  return `${type} …${body.slice(-16)}`;
}

// ---- Text pasted into a field --------------------------------------------------------------------

const PEM_BLOCK =
  /^-----BEGIN ([A-Z0-9 ]+)-----\s*([A-Za-z0-9+/=\s]+?)\s*-----END \1-----$/u;

/**
 * A PEM block with its line breaks. A password field drops the line breaks of pasted text, and OMV
 * (OpenSSL) needs them: the header, the base64 body in lines of 64 (70 for OpenSSH's own form, as
 * ssh-keygen writes it), the footer. Text that already has line breaks, or is not one PEM block, is
 * only trimmed and left for OMV to judge.
 */
export function restorePemLines(text: string): string {
  const trimmed = text.replace(/\r\n?/gu, "\n").trim();
  if (trimmed.includes("\n")) {
    return trimmed;
  }
  const match = PEM_BLOCK.exec(trimmed);
  if (match === null) {
    return trimmed;
  }
  const label = match[1] ?? "";
  const body = (match[2] ?? "").replace(/\s+/gu, "");
  const width = label === "OPENSSH PRIVATE KEY" ? 70 : 64;
  const lines: string[] = [];
  for (let i = 0; i < body.length; i += width) {
    lines.push(body.slice(i, i + width));
  }
  return [`-----BEGIN ${label}-----`, ...lines, `-----END ${label}-----`].join(
    "\n",
  );
}

/** Text from a field or a file, with Windows line ends made plain and the ends trimmed. */
const tidy = (text: string): string => text.replace(/\r\n?/gu, "\n").trim();

// ---- Create a self-signed certificate ------------------------------------------------------------

export const CERTIFICATE_YEARS = [1, 2, 5, 10] as const;
export type CertificateYears = (typeof CERTIFICATE_YEARS)[number];

export const KEY_SIZES = [
  4096, 2048,
] as const satisfies readonly CertificateMgmtCreateRequestSize[];

export interface CreateDraft {
  cn: string;
  years: CertificateYears;
  size: CertificateMgmtCreateRequestSize;
  c: string;
  st: string;
  l: string;
  o: string;
  ou: string;
  email: string;
}

export const newCreateDraft = (hostname: string): CreateDraft => ({
  cn: hostname,
  years: 1,
  size: 4096,
  c: "",
  st: "",
  l: "",
  o: "",
  ou: "",
  email: "",
});

export type CreateField = "cn" | "c" | "st" | "l" | "o" | "ou" | "email";
export type CreateProblem =
  | { field: "cn"; code: "empty" | "tooLong" | "line" }
  | { field: "c"; code: "country" }
  | { field: "st" | "l" | "o" | "ou"; code: "tooLong" | "line" }
  | { field: "email"; code: "email" };

/** The contract's e-mail pattern (Email.yaml): a subset of what OMV accepts. */
const EMAIL =
  /^(?=[^@]{1,64}@)[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+)*@(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?$/u;

const LIMITS = { st: 128, l: 128, o: 64, ou: 64 } as const;

/** What OMV (or the contract, which is stricter) refuses in a new certificate. */
export function createProblems(draft: CreateDraft): CreateProblem[] {
  const problems: CreateProblem[] = [];
  const cn = draft.cn.trim();
  if (cn === "") {
    problems.push({ field: "cn", code: "empty" });
  } else if (/[\r\n]/u.test(cn)) {
    problems.push({ field: "cn", code: "line" });
  } else if (cn.length > 64) {
    problems.push({ field: "cn", code: "tooLong" });
  }
  if (!/^(?:[A-Z]{2})?$/u.test(draft.c.trim())) {
    problems.push({ field: "c", code: "country" });
  }
  for (const field of ["st", "l", "o", "ou"] as const) {
    const value = draft[field].trim();
    if (/[\r\n]/u.test(value)) {
      problems.push({ field, code: "line" });
    } else if (value.length > LIMITS[field]) {
      problems.push({ field, code: "tooLong" });
    }
  }
  const email = draft.email.trim();
  if (email !== "" && (email.length > 254 || !EMAIL.test(email))) {
    problems.push({ field: "email", code: "email" });
  }
  return problems;
}

/** Days for a number of years, as OMV counts them (365 a year). */
export const daysFor = (years: CertificateYears): number => years * 365;

/**
 * CertificateMgmt.create: the nine fields OMV requires, the optional ones empty. No description is
 * sent, so OMV uses the subject, as its own page does. Null while the draft has a problem.
 */
export function createRequest(
  draft: CreateDraft,
): CertificateMgmtCreateRequest | null {
  if (createProblems(draft).length > 0) {
    return null;
  }
  return {
    size: draft.size,
    days: daysFor(draft.years),
    c: draft.c.trim(),
    st: draft.st.trim(),
    l: draft.l.trim(),
    o: draft.o.trim(),
    ou: draft.ou.trim(),
    cn: draft.cn.trim(),
    email: draft.email.trim(),
  };
}

// ---- Import a certificate ------------------------------------------------------------------------

export interface ImportDraft {
  certificate: string;
  /** Pasted or read from a file; only in the open dialog's state. */
  privatekey: string;
  comment: string;
}

export const NEW_IMPORT: ImportDraft = {
  certificate: "",
  privatekey: "",
  comment: "",
};

export type ImportProblem =
  | { field: "certificate"; code: "empty" | "notPem" | "tooLong" }
  | { field: "privatekey"; code: "empty" | "notPem" | "tooLong" }
  | { field: "comment"; code: "tooLong" | "line" };

const COMMENT_MAX = 255;
const PEM_MAX = 65_536;

function commentProblems(comment: string): ImportProblem[] {
  if (/[\r\n]/u.test(comment)) {
    return [{ field: "comment", code: "line" }];
  }
  return comment.trim().length > COMMENT_MAX
    ? [{ field: "comment", code: "tooLong" }]
    : [];
}

/** What the page can tell before OMV checks that the two are PEM data that belong together. */
export function importProblems(draft: ImportDraft): ImportProblem[] {
  const problems: ImportProblem[] = [];
  const certificate = tidy(draft.certificate);
  if (certificate === "") {
    problems.push({ field: "certificate", code: "empty" });
  } else if (certificate.length > PEM_MAX) {
    problems.push({ field: "certificate", code: "tooLong" });
  } else if (!certificate.includes("-----BEGIN CERTIFICATE-----")) {
    problems.push({ field: "certificate", code: "notPem" });
  }
  const key = restorePemLines(draft.privatekey);
  if (key === "") {
    problems.push({ field: "privatekey", code: "empty" });
  } else if (key.length > PEM_MAX) {
    problems.push({ field: "privatekey", code: "tooLong" });
  } else if (!/-----BEGIN [A-Z ]*PRIVATE KEY-----/u.test(key)) {
    problems.push({ field: "privatekey", code: "notPem" });
  }
  return [...problems, ...commentProblems(draft.comment)];
}

/** CertificateMgmt.set for an import: OMV's placeholder UUID, the certificate, its key, the tags. */
export function importRequest(
  draft: ImportDraft,
): CertificateMgmtSetRequest | null {
  if (importProblems(draft).length > 0) {
    return null;
  }
  return {
    uuid: NEW_OBJECT_UUID,
    certificate: tidy(draft.certificate),
    privatekey: restorePemLines(draft.privatekey),
    comment: draft.comment.trim(),
  };
}

// ---- SSH keys ------------------------------------------------------------------------------------

/**
 * The key types OMV makes, by its version: 8.8.4 replaced rsa and ed25519 with <algorithm>-<bits>,
 * and each version refuses the other's values (CertificateMgmtCreateSshRequest.yaml). The first of
 * each set is the one chosen when the dialog opens: Ed25519 before, OMV's own default (ECDSA P-384)
 * from 8.8.4.
 */
const SSH_KEY_TYPES_BEFORE_8_8_4 = [
  "ed25519",
  "rsa",
] as const satisfies readonly CertificateMgmtCreateSshRequestType[];
const SSH_KEY_TYPES_FROM_8_8_4 = [
  "ecdsa-384",
  "ecdsa-521",
  "rsa-3072",
  "rsa-4096",
] as const satisfies readonly CertificateMgmtCreateSshRequestType[];

export type OmvVersion = readonly [number, number, number];

/** The version in System.getInformation's `version` ("8.9.4-1 (Synchrony)"), or null. */
export function omvVersion(text: string | undefined): OmvVersion | null {
  const match = /^(\d+)\.(\d+)\.(\d+)/u.exec(text ?? "");
  return match ? [Number(match[1]), Number(match[2]), Number(match[3])] : null;
}

/**
 * The key types the server at `version` makes. An unknown version (the system's information not
 * read yet) is taken as the current one: OMV only moves forward, and a refused type is answered in
 * the server's own words.
 */
export function sshKeyTypes(
  version: OmvVersion | null,
): readonly CertificateMgmtCreateSshRequestType[] {
  if (version === null) {
    return SSH_KEY_TYPES_FROM_8_8_4;
  }
  const [major, minor, patch] = version;
  const before =
    major < 8 || (major === 8 && (minor < 8 || (minor === 8 && patch < 4)));
  return before ? SSH_KEY_TYPES_BEFORE_8_8_4 : SSH_KEY_TYPES_FROM_8_8_4;
}

export interface SshCreateDraft {
  type: CertificateMgmtCreateSshRequestType;
  comment: string;
}

export type SshProblem =
  | { field: "publickey"; code: "empty" | "notKey" }
  | { field: "privatekey"; code: "empty" | "notKey" }
  | { field: "comment"; code: "tooLong" | "line" };

function sshCommentProblems(comment: string): SshProblem[] {
  if (/[\r\n]/u.test(comment)) {
    return [{ field: "comment", code: "line" }];
  }
  return comment.trim().length > COMMENT_MAX
    ? [{ field: "comment", code: "tooLong" }]
    : [];
}

export const sshCreateProblems = (draft: SshCreateDraft): SshProblem[] =>
  sshCommentProblems(draft.comment);

/** CertificateMgmt.createSsh: the type and the tags. */
export function sshCreateRequest(
  draft: SshCreateDraft,
): CertificateMgmtCreateSshRequest | null {
  if (sshCreateProblems(draft).length > 0) {
    return null;
  }
  return { type: draft.type, comment: draft.comment.trim() };
}

export interface SshImportDraft {
  publickey: string;
  /** Pasted or read from a file; only in the open dialog's state. */
  privatekey: string;
  comment: string;
}

export const NEW_SSH_IMPORT: SshImportDraft = {
  publickey: "",
  privatekey: "",
  comment: "",
};

/** The contract's public key form (SshPublicKeyOpenSsh.yaml). */
const SSH_PUBLIC =
  /^(?:sk-ssh-ed25519@openssh\.com|sk-ecdsa-sha2-nistp256@openssh\.com|ecdsa-sha2-nistp(?:256|384|521)|ssh-(?:rsa|ed25519)) AAAA[0-9A-Za-z+/]+={0,3}(?: [^\r\n]*)?$/u;
/** The contract's private key form (SshPrivateKeyPem.yaml). */
const SSH_PRIVATE =
  /^-----BEGIN (?:OPENSSH|RSA|EC) PRIVATE KEY-----[\n\r\f][\s\S]+[\n\r\f]-----END (?:OPENSSH|RSA|EC) PRIVATE KEY-----$/u;

export function sshImportProblems(draft: SshImportDraft): SshProblem[] {
  const problems: SshProblem[] = [];
  const publickey = tidy(draft.publickey);
  if (publickey === "") {
    problems.push({ field: "publickey", code: "empty" });
  } else if (publickey.length > 16_384 || !SSH_PUBLIC.test(publickey)) {
    problems.push({ field: "publickey", code: "notKey" });
  }
  const privatekey = restorePemLines(draft.privatekey);
  if (privatekey === "") {
    problems.push({ field: "privatekey", code: "empty" });
  } else if (privatekey.length > PEM_MAX || !SSH_PRIVATE.test(privatekey)) {
    problems.push({ field: "privatekey", code: "notKey" });
  }
  return [...problems, ...sshCommentProblems(draft.comment)];
}

/** CertificateMgmt.setSsh for an import: the placeholder UUID, both halves and the tags. */
export function sshImportRequest(
  draft: SshImportDraft,
): CertificateMgmtSetSshRequest | null {
  if (sshImportProblems(draft).length > 0) {
    return null;
  }
  return {
    uuid: NEW_OBJECT_UUID,
    publickey: tidy(draft.publickey),
    privatekey: restorePemLines(draft.privatekey),
    comment: draft.comment.trim(),
  };
}

/**
 * CertificateMgmt.setSsh for new tags on a stored key: the key as read just before, with only the
 * tags replaced. No private half is sent: OMV keeps the stored one.
 */
export function sshTagsRequest(
  now: SshCertificate,
  comment: string,
): CertificateMgmtSetSshRequest | null {
  if (sshCommentProblems(comment).length > 0) {
    return null;
  }
  return { uuid: now.uuid, publickey: now.publickey, comment: comment.trim() };
}
