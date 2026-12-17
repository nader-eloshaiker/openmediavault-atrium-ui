// SPDX-License-Identifier: GPL-3.0-or-later
// The Updates page's model (docs/design/redesign-system.md 8): what the list of upgradeable packages
// says (how many, which are new, whether the kernel or openmediavault itself is among them), the
// search over its rows, why "Check for updates" is unavailable, and the two settings as the page edits
// them with what changed and the requests (read-change-write: the settings read just before the write,
// with only the changed fields replaced). Pure.
import type {
  AptSetSoftwareSettingsRequest,
  AptSetUpdatesSettingsRequest,
  AptSoftwareSettings,
  AptUpdatesSettings,
  AptUpgradePackage,
} from "@atrium-ui/react-api-omv/generated";
import { isRpcError } from "@atrium-ui/react-api-omv/transport";

/**
 * OMV's refusal of Apt.enumerateUpgraded before the package lists were ever refreshed (OMV 8.6.1,
 * System::getAptUpgradeList). Its message is the only signal: OMV answers it with code 0.
 */
const NOT_CHECKED_MESSAGE = "The index of upgradeable packages does not exist.";

/** The list cannot be read because the NAS never checked for updates (not a failure to show). */
export const isNotCheckedYet = (error: unknown): boolean =>
  isRpcError(error) && error.message.startsWith(NOT_CHECKED_MESSAGE);

/** What may need a restart after the upgrade: the Linux kernel, openmediavault itself. */
export type RestartReason = "kernel" | "openmediavault";

/** A package of the Linux kernel itself (Debian's linux-image-*, the versioned and the meta package). */
const isKernel = (name: string): boolean => name.startsWith("linux-image-");

export interface UpgradeSummary {
  /** Every package the upgrade installs or replaces. */
  count: number;
  /** The packages the upgrade adds (no installed version). */
  added: number;
  /** What among them may need a restart after, in a fixed order. */
  restart: RestartReason[];
}

export function upgradeSummary(
  packages: readonly Pick<AptUpgradePackage, "name" | "oldversion">[],
): UpgradeSummary {
  const restart: RestartReason[] = [];
  if (packages.some((p) => isKernel(p.name))) {
    restart.push("kernel");
  }
  if (packages.some((p) => p.name === "openmediavault")) {
    restart.push("openmediavault");
  }
  return {
    count: packages.length,
    added: packages.filter((p) => p.oldversion === "").length,
    restart,
  };
}

/** The list shows its search from this many rows: a short list is read at a glance. */
export const SEARCH_FROM = 6;

/** The rows whose name, summary or source holds every word of the search, case ignored. */
export function searchPackages<
  P extends Pick<AptUpgradePackage, "name" | "summary" | "repository">,
>(packages: readonly P[], search: string): P[] {
  const words = search.trim().toLowerCase().split(/\s+/u).filter(Boolean);
  if (words.length === 0) {
    return [...packages];
  }
  return packages.filter((p) => {
    const text = `${p.name} ${p.summary} ${p.repository}`.toLowerCase();
    return words.every((w) => text.includes(w));
  });
}

/** Why "Check for updates" cannot start now, or null when it can. */
export type CheckBlocker = "pending" | "running" | "installing" | null;

/**
 * OMV refuses Apt.update while the module "apt" is pending (engined/rpc/apt.inc): a saved change to
 * the automatic updates, the package sources, the proxy or the notifications waits to be applied.
 */
export function checkBlocker({
  pending,
  checking,
  installing,
}: {
  /** The pending modules; undefined while not read. */
  pending: readonly string[] | undefined;
  checking: boolean;
  installing: boolean;
}): CheckBlocker {
  if (installing) {
    return "installing";
  }
  if (checking) {
    return "running";
  }
  return pending?.includes("apt") === true ? "pending" : null;
}

export type NotifySchedule =
  AptSetUpdatesSettingsRequest["notificationschedule"];
export const NOTIFY_SCHEDULES: readonly NotifySchedule[] = ["daily", "weekly"];

/** The stored schedule as one OMV accepts; OMV's own default for anything else. */
export const scheduleOf = (stored: string): NotifySchedule =>
  stored === "weekly" ? "weekly" : "daily";

export interface UpdatesDraft {
  unattendedupgrade: boolean;
  notificationschedule: NotifySchedule;
  proposed: boolean;
  partner: boolean;
}

export type UpdatesField = keyof UpdatesDraft;

export const toUpdatesDraft = (
  updates: AptUpdatesSettings,
  software: AptSoftwareSettings,
): UpdatesDraft => ({
  unattendedupgrade: updates.unattendedupgrade,
  notificationschedule: scheduleOf(updates.notificationschedule),
  proposed: software.proposed,
  partner: software.partner,
});

/** The fields that wait for Apply (Apt.setUpdatesSettings). */
export const PENDING_FIELDS = [
  "unattendedupgrade",
  "notificationschedule",
] as const satisfies readonly UpdatesField[];

/** The fields OMV applies in the same call (Apt.setSoftwareSettings). */
export const AT_ONCE_FIELDS = [
  "proposed",
  "partner",
] as const satisfies readonly UpdatesField[];

/** The fields that differ from the stored ones, in the page's order. */
export function updatesChanges(
  stored: UpdatesDraft,
  draft: UpdatesDraft,
): UpdatesField[] {
  return [...PENDING_FIELDS, ...AT_ONCE_FIELDS].filter(
    (field) => stored[field] !== draft[field],
  );
}

/** The writes a save makes, in order: the pending settings first, then the ones applied at once. */
export function updatesSaveSteps(
  changed: readonly UpdatesField[],
): ("updates" | "software")[] {
  const steps: ("updates" | "software")[] = [];
  if (changed.some((f) => (PENDING_FIELDS as readonly string[]).includes(f))) {
    steps.push("updates");
  }
  if (changed.some((f) => (AT_ONCE_FIELDS as readonly string[]).includes(f))) {
    steps.push("software");
  }
  return steps;
}

/** Apt.setUpdatesSettings: the settings read just now, with only the fields changed here replaced. */
export function updatesRequest(
  now: AptUpdatesSettings,
  stored: UpdatesDraft,
  draft: UpdatesDraft,
): AptSetUpdatesSettingsRequest {
  return {
    unattendedupgrade:
      draft.unattendedupgrade === stored.unattendedupgrade
        ? now.unattendedupgrade
        : draft.unattendedupgrade,
    notificationschedule:
      draft.notificationschedule === stored.notificationschedule
        ? scheduleOf(now.notificationschedule)
        : draft.notificationschedule,
  };
}

/** Apt.setSoftwareSettings: the sources read just now, with only the fields changed here replaced. */
export function softwareRequest(
  now: AptSoftwareSettings,
  stored: UpdatesDraft,
  draft: UpdatesDraft,
): AptSetSoftwareSettingsRequest {
  return {
    proposed:
      draft.proposed === stored.proposed ? now.proposed : draft.proposed,
    partner: draft.partner === stored.partner ? now.partner : draft.partner,
  };
}
