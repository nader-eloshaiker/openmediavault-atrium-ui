// SPDX-License-Identifier: GPL-3.0-or-later
// The top bar's upkeep chip (UpkeepIndicator): where the NAS's updates and the restart after them
// stand, from what the shell already reads (System.getInformation) and the Updates page's tasks.
import type { AptUpgradePackage } from "@atrium-ui/react-api-omv/generated";
import type { UpkeepStage } from "@atrium-ui/react-ui-components";

export interface UpkeepFacts {
  /** `availablePkgUpdates`: how many updates wait. */
  updates: number;
  /** `rebootRequired`: OMV says the NAS needs a restart after an install. */
  restartNeeded: boolean;
  /** The install of updates runs (the Updates page's task). */
  installing: boolean;
  /** This chip asked the NAS to restart and waits for it. */
  restarting: boolean;
}

/**
 * The chip's stage. Restarting and installing come first, since they are under way. Waiting updates
 * come before a restart: install them, then restart once.
 */
export function upkeepStage(facts: UpkeepFacts): UpkeepStage | null {
  if (facts.restarting) {
    return "restarting";
  }
  if (facts.installing) {
    return "installing";
  }
  if (facts.updates > 0) {
    return "updates";
  }
  return facts.restartNeeded ? "restart" : null;
}

/**
 * A security update: it comes from a security archive, as Debian names them ("Debian/stable-security",
 * "Debian-Security/trixie-security"). The repository is "<label>/<archive>" or empty.
 */
export function isSecurityUpdate(
  pkg: Pick<AptUpgradePackage, "repository">,
): boolean {
  const archive = pkg.repository.split("/").pop()?.trim() ?? "";
  return /-security$/u.test(archive);
}

/** Security updates first, then by name: the panel lists what matters most at the top. */
export function upkeepOrder<
  P extends Pick<AptUpgradePackage, "name" | "repository">,
>(packages: readonly P[]): P[] {
  return [...packages].sort(
    (a, b) =>
      Number(isSecurityUpdate(b)) - Number(isSecurityUpdate(a)) ||
      a.name.localeCompare(b.name),
  );
}

/** The panel names this many packages; the rest are "and N more". */
export const UPKEEP_LISTED = 5;

/**
 * How far an install has come, from its output: each package is fetched ("Get:"), unpacked and set
 * up, so the three kinds of line over three times the count. It stays short of the end until the
 * task ends, because apt does more after the last package (triggers). An estimate for the track
 * only; the words never claim a number.
 */
export function installProgress(output: string, count: number): number {
  if (count <= 0) {
    return 0.05;
  }
  const lines = output.split("\n");
  const steps = lines.filter((line) =>
    /^(Get:\d+ |Unpacking |Setting up )/u.test(line),
  ).length;
  return Math.min(0.92, 0.05 + (steps / (3 * count)) * 0.87);
}
