// SPDX-License-Identifier: GPL-3.0-or-later
// A file system's scheduled jobs, after its snapshots (slice 31): the ZFS plugin's snapshot jobs that
// take it (of it, or of one above it with its children), then its replication jobs (those that copy
// it, and those that write into it). Without the plugin's pages here, the link to its snapshot jobs
// as before, and no replication part.
import { useTranslation } from "react-i18next";
import { replicationJobCovers, snapshotJobCovers } from "../../zfs/zfsJobs.ts";
import { PluginPageLink } from "../molecules/PluginPageLink.tsx";
import { ZfsJobList } from "./ZfsJobList.tsx";

const SNAPSHOT_JOBS: `/#/${string}` = "/#/storage/zfs/snapshotjobs";

export function ZfsFsJobs({ fs }: { fs: string }) {
  const { t } = useTranslation();
  return (
    <>
      <ZfsJobList
        page="snapshotjobs"
        covers={(row) => snapshotJobCovers(row, fs)}
        heading={t("zfsJobs.snapshot.heading")}
        label={t("zfsJobs.snapshot.label", { fs })}
        empty={t("zfsJobs.snapshot.empty", { fs })}
        failed={t("zfsJobs.snapshot.failed")}
        addWords={t("zfsJobs.snapshot.add")}
        fallback={
          <p className="text-sm">
            <PluginPageLink
              plugin="zfs"
              page="snapshotjobs"
              classic={SNAPSHOT_JOBS}
            >
              {t("classicTask.snapshotSchedules")}
            </PluginPageLink>
          </p>
        }
      />
      <ZfsJobList
        page="replicationjobs"
        covers={(row) => replicationJobCovers(row, fs)}
        heading={t("zfsJobs.replication.heading")}
        label={t("zfsJobs.replication.label", { fs })}
        empty={t("zfsJobs.replication.empty", { fs })}
        failed={t("zfsJobs.replication.failed")}
        addWords={t("zfsJobs.replication.add")}
      />
    </>
  );
}
