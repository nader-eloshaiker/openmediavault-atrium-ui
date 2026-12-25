// SPDX-License-Identifier: GPL-3.0-or-later
// A person's SSH keys on their page (slice 20; phase 5 users design P14's alternative): one pasted
// public key at a time, checked here, and kept in the page's draft as OMV stores keys, in RFC 4716
// form (UserMgmt.getUser). The contract sends only that form back (SshPublicKeyRfc4716.yaml), so a
// key pasted in OpenSSH's one-line form (`ssh-ed25519 AAAA… alex@laptop`) is written in RFC 4716 form
// here: the same key data, in lines of 70 characters as ssh-keygen writes them, with its comment as
// the `Comment` header when it fits on one line. Pure, so every case is tested.
import { parseSshKey } from "../account/account.ts";

/** OMV keeps at most this many keys per person here (the contract's `maxItems`). */
export const MAX_KEYS = 100;

/** The contract's limit on one key. */
const MAX_LENGTH = 16_384;

/** The key types OMV accepts in the one-line form (SshPublicKeyOpenSsh.yaml). */
const OPENSSH =
  /^(sk-ssh-ed25519@openssh\.com|sk-ecdsa-sha2-nistp256@openssh\.com|ecdsa-sha2-nistp(?:256|384|521)|ssh-(?:rsa|ed25519)) (AAAA[0-9A-Za-z+/]+={0,3})(?: ([^\r\n]*))?$/u;

/** The contract's RFC 4716 form (SshPublicKeyRfc4716.yaml). */
const RFC4716 =
  /^---- BEGIN SSH2 PUBLIC KEY ----\r?\n[\s\S]*\r?\n---- END SSH2 PUBLIC KEY ----\r?\n?$/u;

/** A comment kept as the header: printable ASCII without `"` or `\`, short enough for one line. */
const COMMENT = /^[\x20\x21\x23-\x5b\x5d-\x7e]{1,60}$/u;

const BASE64 = /^[0-9A-Za-z+/]+={0,3}$/u;

export type KeyProblem = "empty" | "notKey" | "duplicate" | "tooMany";

/** The key type written inside the key data, or null when the data is not a key at all. */
function typeInside(data: string): string | null {
  if (!BASE64.test(data) || data.length % 4 !== 0) {
    return null;
  }
  let raw: string;
  try {
    raw = atob(data);
  } catch {
    return null;
  }
  if (raw.length < 4) {
    return null;
  }
  const length =
    ((raw.charCodeAt(0) << 24) |
      (raw.charCodeAt(1) << 16) |
      (raw.charCodeAt(2) << 8) |
      raw.charCodeAt(3)) >>>
    0;
  if (length === 0 || length > 64 || raw.length < 4 + length) {
    return null;
  }
  return raw.slice(4, 4 + length);
}

/** RFC 4716's form of one key: its data in lines of 70, its comment as a header when it fits. */
function rfc4716(data: string, comment: string | undefined): string {
  const lines = data.match(/.{1,70}/gu) ?? [];
  const header =
    comment !== undefined && COMMENT.test(comment)
      ? [`Comment: "${comment}"`]
      : [];
  return [
    "---- BEGIN SSH2 PUBLIC KEY ----",
    ...header,
    ...lines,
    "---- END SSH2 PUBLIC KEY ----",
  ].join("\n");
}

/**
 * The pasted text as OMV stores a key, or null when it is not one public key: OpenSSH's one line (its
 * type the same as the type inside its data), or one RFC 4716 block, trimmed and with plain line ends.
 */
export function storedKeyOf(pasted: string): string | null {
  const text = pasted.trim().replace(/\r\n?/gu, "\n");
  if (text === "" || text.length > MAX_LENGTH) {
    return null;
  }
  const line = OPENSSH.exec(text);
  if (line !== null) {
    const [, type, data, comment] = line;
    if (type === undefined || data === undefined) {
      return null;
    }
    return typeInside(data) === type
      ? rfc4716(data, comment?.trim() || undefined)
      : null;
  }
  if (RFC4716.test(text)) {
    const body = parseSshKey(text).body;
    return typeInside(body) === null ? null : text;
  }
  return null;
}

/** Whether two stored keys hold the same key, whatever their comments say. */
export const sameKey = (a: string, b: string): boolean =>
  parseSshKey(a).body === parseSshKey(b).body;

/** Why the pasted text cannot be added beside the keys already shown, or null. */
export function keyProblem(
  pasted: string,
  keys: readonly string[],
): KeyProblem | null {
  if (pasted.trim() === "") {
    return "empty";
  }
  const stored = storedKeyOf(pasted);
  if (stored === null) {
    return "notKey";
  }
  if (keys.some((k) => sameKey(k, stored))) {
    return "duplicate";
  }
  return keys.length >= MAX_KEYS ? "tooMany" : null;
}
