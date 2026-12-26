// SPDX-License-Identifier: GPL-3.0-or-later
// What needs the person (rethink 6.2 B), as the library's attention rows: the rules stay in
// dashboard/dashboard.ts (`attentionRows`), and this maps each row to its status, title, one line and
// next step. The next step goes to a route of this interface, named by where it goes (slice 20: no
// row leads to the classic interface any more). Server names are text (UI-2).
//
// A needed restart is a Warning, not pending gold: the band's Apply cannot fix it. One row stands for
// every service that is on but not running, because the fix is the same. A disk row says when it was
// read, since disk readings do not update by themselves. A pool whose last scrub is overdue is a
// Warning, with the pool's page as the next step, where "Scrub now…" is. Disk health not watched,
// and data disks not watched, are Warnings with the monitoring set-up as the next step. The disks at or over their
// temperature alert limit are one Warning row, in the temperatures' own sentence, with the Disks page
// as the next step. A clock difference is advice with no health to report, so it is Unknown. OMV's
// entry for "/" naming a file system that is not found is a Warning, never a missing disk: the NAS
// runs from it. Its next step is the Plugins page when the Share root file system plugin can make a
// new entry, else the File systems page.
import type { AttentionItem } from "@atrium-ui/react-ui-components";
import { Link } from "@tanstack/react-router";
import type { ReactElement, ReactNode } from "react";
import { Trans, useTranslation } from "react-i18next";
import { IdentifierText } from "../components/atoms/IdentifierText.tsx";
import { AttentionTitle } from "../components/molecules/AttentionTitle.tsx";
import { SystemEntryText } from "../components/molecules/SystemEntryText.tsx";
import { isCoreService, type AttentionRow } from "../dashboard/dashboard.ts";
import { isDiskName } from "../disks/diskWords.ts";
import { isolate } from "../format/isolate.ts";
import { useFormat } from "../format/useFormat.ts";
import { isPoolAddress } from "../zfs/zfsModel.ts";
import { useFileSystemNameText } from "./useFileSystemNameText.ts";
import { useNasWords } from "./useNasWords.ts";

const ZFS_BODY = {
  degraded: "dashboard.attention.zfsDegraded",
  unusable: "dashboard.attention.zfsUnusable",
  damaged: "dashboard.attention.zfsDamaged",
} as const;

/** A missing file system's sentence after "Check that its disk is connected", by what is on it. */
const MISSING_BODY = {
  folders: "dashboard.attention.fsMissing",
  other: "dashboard.attention.fsMissingOther",
  none: "dashboard.attention.fsMissingUnused",
} as const;

/** Where a row's next step goes: a route of this interface. */
interface Next {
  kind: "route";
  link: ReactElement;
  words: ReactNode;
}

interface Parts {
  health: AttentionItem["health"];
  body: ReactNode;
  next: Next;
}

export function useAttentionItems(
  rows: readonly AttentionRow[],
): AttentionItem[] {
  const { t } = useTranslation();
  const format = useFormat();
  const nameText = useFileSystemNameText();
  const words = useNasWords();

  const fsNext = (row: {
    name: Parameters<typeof nameText>[0];
    address: string | null;
  }): Next =>
    row.address === null
      ? {
          kind: "route",
          link: <Link to="/storage/filesystems" />,
          words: t("dashboard.storage.link"),
        }
      : {
          kind: "route",
          link: (
            <Link to="/storage/filesystems/$fs" params={{ fs: row.address }} />
          ),
          words: t("dashboard.storage.openFs", { name: nameText(row.name) }),
        };

  const serviceNext = (
    row: Extract<AttentionRow, { kind: "servicesDown" }>,
  ): Next => {
    const [only] = row.services;
    const one = row.services.length === 1 && only !== undefined;
    if (one && only.name === "ssh") {
      return {
        kind: "route",
        link: <Link to="/services/ssh" />,
        words: t("dashboard.attention.serviceLink.ssh"),
      };
    }
    if (one && only.name === "nfs") {
      return {
        kind: "route",
        link: <Link to="/services/nfs" />,
        words: t("dashboard.attention.serviceLink.nfs"),
      };
    }
    if (one && only.name === "rsyncd") {
      return {
        kind: "route",
        link: <Link to="/services/rsync/server" />,
        words: t("dashboard.attention.serviceLink.rsyncd"),
      };
    }
    if (one && only.name === "samba" && isCoreService(only.name)) {
      return {
        kind: "route",
        link: <Link to="/services/smb" />,
        words: t("dashboard.attention.serviceLink.samba"),
      };
    }
    return {
      kind: "route",
      link: <Link to="/diagnostics/system-logs" />,
      words: t("dashboard.attention.serviceLogs"),
    };
  };

  const poolNext = (pool: string): Next =>
    isPoolAddress(pool)
      ? {
          kind: "route",
          link: <Link to="/storage/zfs/pools/$pool" params={{ pool }} />,
          words: t("dashboard.attention.zfsLink", { pool }),
        }
      : {
          kind: "route",
          link: <Link to="/storage/zfs" />,
          words: t("dashboard.attention.zfsListLink"),
        };

  // Monitoring off and disks not watched have one fix: the set-up flow, which turns monitoring on
  // and chooses the disks.
  const smartNext: Next = {
    kind: "route",
    link: <Link to="/storage/smart/set-up" />,
    words: t("dashboard.attention.smartLink"),
  };

  const partsOf = (row: AttentionRow): Parts => {
    switch (row.kind) {
      case "fsFull":
        return {
          health: "critical",
          body: t("dashboard.attention.fsFull"),
          next: fsNext(row),
        };
      case "fsMissing":
        return {
          health: "critical",
          body: t(MISSING_BODY[row.use]),
          next: fsNext(row),
        };
      case "systemEntryStale":
        return {
          health: "warning",
          body: <SystemEntryText fix={row.fix} />,
          next:
            row.fix === "generic"
              ? {
                  kind: "route",
                  link: <Link to="/storage/filesystems" />,
                  words: t("dashboard.storage.link"),
                }
              : {
                  kind: "route",
                  link: <Link to="/system/plugins" />,
                  words: t("systemEntry.pluginsLink"),
                },
        };
      case "fsWarning":
        return {
          health: "warning",
          body: t("dashboard.attention.fsWarning", {
            percent: format.percent(row.percent),
            threshold: `${String(row.threshold)}%`,
          }),
          next: fsNext(row),
        };
      case "zfsPool":
        return {
          health: "critical",
          body: t(ZFS_BODY[row.health]),
          next: poolNext(row.pool),
        };
      case "zfsScrubOverdue":
        return {
          health: "warning",
          body: t("dashboard.attention.zfsScrubOverdue"),
          next: poolNext(row.pool),
        };
      case "smartOff":
        return {
          health: "warning",
          body: t("dashboard.attention.smartOff"),
          next: smartNext,
        };
      case "disksUnwatched":
        return {
          health: "warning",
          body: t("dashboard.attention.disksUnwatched", {
            count: row.disks.length,
            disks: new Intl.ListFormat(undefined, {
              type: "conjunction",
            }).format(row.disks),
          }),
          next: smartNext,
        };
      case "diskCritical":
      case "diskWarning": {
        const model = row.model.trim();
        const reason = t(`diskHealth.reason.${row.reason}`);
        return {
          health: row.kind === "diskCritical" ? "critical" : "warning",
          body: (
            <>
              {model === ""
                ? reason
                : t("dashboard.attention.diskBody", {
                    reason,
                    model: isolate(model),
                  })}
              {row.monitored ? null : (
                <> {t("dashboard.attention.diskUnmonitored")}</>
              )}{" "}
              {t("dashboard.attention.diskReadAt", {
                time: format.clock(row.readAt),
              })}
            </>
          ),
          next: isDiskName(row.devicename)
            ? {
                kind: "route",
                link: (
                  <Link
                    to="/storage/disks/$disk"
                    params={{ disk: row.devicename }}
                  />
                ),
                words: (
                  <Trans
                    i18nKey="dashboard.attention.diskLink"
                    components={{
                      device: <IdentifierText value={row.device} />,
                    }}
                  />
                ),
              }
            : {
                kind: "route",
                link: <Link to="/storage/smart/overview" />,
                words: t("dashboard.disks.link"),
              },
        };
      }
      case "disksHot":
        return {
          health: "warning",
          // The temperatures' own sentence, then what to check.
          body: `${words.overNote(row.disks)} ${t("dashboard.attention.disksHot")}`,
          next: {
            kind: "route",
            link: <Link to="/storage/disks" />,
            words: t("dashboard.attention.disksHotLink"),
          },
        };
      case "servicesDown": {
        const [only] = row.services;
        const one = row.services.length === 1 && only !== undefined;
        const list = new Intl.ListFormat(undefined, {
          type: "conjunction",
        }).format(row.services.map((s) => s.title));
        return {
          health: "critical",
          body: one
            ? t("dashboard.attention.serviceDown", { count: 1 })
            : t("dashboard.attention.serviceDown", {
                count: row.services.length,
                list,
              }),
          next: serviceNext(row),
        };
      }
      case "restart":
        return {
          health: "warning",
          body: t("dashboard.attention.restart"),
          next: {
            kind: "route",
            link: <Link to="/system/powermgmt" />,
            words: t("dashboard.attention.restartLink"),
          },
        };
      case "clock":
        return {
          health: "unknown",
          body: t("dashboard.attention.clock"),
          next: {
            kind: "route",
            link: <Link to="/system/date-time" />,
            words: t("dashboard.attention.clockLink"),
          },
        };
    }
  };

  return rows.map((row): AttentionItem => {
    const { health, body, next } = partsOf(row);
    return {
      id: row.key,
      health,
      healthLabel:
        health === "unknown"
          ? t("dashboard.needs.unknown")
          : t(`health.${health}`),
      title: <AttentionTitle row={row} />,
      detail: body,
      actionLabel: next.words,
      render: next.link,
    };
  });
}
