// SPDX-License-Identifier: GPL-3.0-or-later
// Each disk's kind, kept in OMV's per-user store (journal 2026-11-28, the owner's option 4): read
// once from a disk that is awake anyway, then drawn from the store, so a sleeping disk is never woken
// for it. The store is OMV's own (WebGui.getLocalStorageItems and setLocalStorageItem), one JSON file
// per user; the stock interface copies each of its keys into the browser's storage at sign-in.
//
// So the value is one JSON string under a key without dots (a dot is read as a path), and no serial
// number is in it (UI-13): each disk is keyed by a short hash of its model and serial number, which
// DiskMgmt.getList gives without waking a disk. The model alone is not enough: virtual disks and USB
// enclosures share one. The hash is not a cryptographic one: Web Crypto needs HTTPS, and many a NAS
// is reached over plain HTTP. It only keeps the serial out of sight.
//
// Version 2 (2026-12-26) keeps each drive's form (`DriveForm`: an M.2 SATA SSD apart from a 2.5"
// one), not only its kind. A version 1 store's hard disks and NVMe SSDs are read as they are, since
// their form is their kind; its SSDs are left out, so each is read once more, while awake, for its
// form. A USB flash drive is never stored: its links say it without a read.
import type { DriveForm } from "@atrium-ui/react-ui-components";

/** The key in the store. No dot: OMV would read one as a path into nested objects. */
export const DRIVE_KINDS_KEY = "atriumui_drivekinds";
/** The store this interface uses; the stock interface keeps its own settings in both. */
export const STORE_DEVICE_TYPE = "desktop";
/** The most disks kept; the oldest go first. Far more than a NAS holds, so it only bounds the file. */
export const MAX_STORED_KINDS = 256;

const VERSION = 2;
const FORMS: readonly DriveForm[] = [
  "hdd",
  "ssd",
  "sata-ssd",
  "m2-sata",
  "nvme",
];
/** What version 1 kept that is already a form. */
const V1_FORMS: readonly DriveForm[] = ["hdd", "nvme"];

/** cyrb53: a fast 53-bit string hash with good spread. Not for secrets; see the top. */
function hash53(text: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507);
  h1 ^= Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507);
  h2 ^= Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

/**
 * A disk's key in the store: a hash of its model and serial number. `null` for a disk without a
 * serial number, which is never stored, since its model alone may be shared by others.
 */
export function diskKindKey(disk: {
  model: string;
  serialnumber: string;
}): string | null {
  const serial = disk.serialnumber.trim();
  if (serial === "") {
    return null;
  }
  return hash53(`${disk.model.trim()}\u0000${serial}`);
}

const isForm = (
  value: unknown,
  forms: readonly DriveForm[],
): value is DriveForm => forms.includes(value as DriveForm);

/**
 * The forms in the store's reply, by key, oldest first. Anything else in the store, or a value this
 * version does not read, gives none: the forms are then learned again.
 */
export function readStoredKinds(
  items: unknown,
): ReadonlyMap<string, DriveForm> {
  const kinds = new Map<string, DriveForm>();
  if (items === null || typeof items !== "object" || Array.isArray(items)) {
    return kinds;
  }
  const raw = (items as Record<string, unknown>)[DRIVE_KINDS_KEY];
  if (typeof raw !== "string") {
    return kinds;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return kinds;
  }
  if (parsed === null || typeof parsed !== "object") {
    return kinds;
  }
  const { v, kinds: stored } = parsed as { v?: unknown; kinds?: unknown };
  if (
    (v !== VERSION && v !== 1) ||
    stored === null ||
    typeof stored !== "object"
  ) {
    return kinds;
  }
  const known = v === VERSION ? FORMS : V1_FORMS;
  for (const [key, kind] of Object.entries(stored)) {
    if (isForm(kind, known)) {
      kinds.set(key, kind);
    }
  }
  return kinds;
}

/**
 * The stored forms with the newly learned ones added at the end, as the value to store (always this
 * version's), or `null` when nothing is new. Past `MAX_STORED_KINDS` the oldest are dropped.
 */
export function withLearnedKinds(
  stored: ReadonlyMap<string, DriveForm>,
  learned: Iterable<readonly [string, DriveForm]>,
): string | null {
  const next = new Map(stored);
  let changed = false;
  for (const [key, kind] of learned) {
    if (next.get(key) !== kind) {
      next.delete(key);
      next.set(key, kind);
      changed = true;
    }
  }
  if (!changed) {
    return null;
  }
  const kept = [...next].slice(-MAX_STORED_KINDS);
  return JSON.stringify({ v: VERSION, kinds: Object.fromEntries(kept) });
}
