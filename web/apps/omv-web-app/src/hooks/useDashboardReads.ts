// SPDX-License-Identifier: GPL-3.0-or-later
// The administrator's dashboard's reads (journal 2026-11-27, binding), each its own query so a slow
// one never holds up the others, each on the cache entry its own pages use:
// - System.getInformation from the shell's poll (a background call, UI-14);
// - the mounted file systems (polled every 20 s in the background) and every configured one (once
//   per visit), and the ones found but not mounted (FileSystemMgmt.getMountCandidates, once per
//   visit: since OMV 8.6 it reads the udev database and no disk, journal 2027-01-02), the services (polled), the interfaces (the shell's poll);
// - DiskMgmt.getList and Smart.getSettings, once per visit; each disk's form and kind (useDriveForms);
// - the shared folders and the SMB and NFS share lists, once per visit;
// - with the ZFS plugin installed, Zfs.getPoolStatus, each pool's Zfs.getPoolDevices and Zfs.listPools
//   (each pool's last scrub, for the overdue rows), once per visit, never polled. On the test VM none
//   of the plugin's reads moved the member disks' I/O counters (journal 2026-11-22). Zfs.listPools is
//   the ZFS pages' own cache entry (useZfsList);
// - disk health (Smart.getListBg) only when the person asks (useDiskCheck).
// MdMgmt is never read here: its enumeration reads a member disk's superblock.
//
// "Try again" for a lane is a foreground read of its entries (useForegroundRead), because the person
// asked.
import {
  getDiskMgmtGetListQueryOptions,
  getFileSystemMgmtEnumerateMountedFilesystemsQueryOptions,
  getFileSystemMgmtGetListQueryOptions,
  getFileSystemMgmtGetMountCandidatesQueryOptions,
  getNetworkEnumerateDevicesListQueryOptions,
  getNfsGetShareListQueryOptions,
  getServicesGetStatusQueryOptions,
  getShareMgmtGetListQueryOptions,
  getSmbGetShareListQueryOptions,
  getZfsGetPoolStatusQueryOptions,
  getZfsListPoolsQueryOptions,
} from "@atrium-ui/react-api-omv/generated";
import type { NasLane } from "@atrium-ui/react-ui-components";
import { useDiskCheck } from "./useDiskCheck.ts";
import { ALL_DISKS, useDiskList, useSmartSettings } from "./useDiskReads.ts";
import { kindsOfForms, useDriveForms } from "./useDriveKinds.ts";
import { useMountCandidates } from "./useFsReads.ts";
import {
  ALL_CONFIGURED,
  ALL_INTERFACES,
  MOUNTED_REQUEST,
  useConfiguredFilesystems,
  useForegroundRead,
  useMountedFilesystems,
  useNetworkInterfaces,
  useServiceStatus,
} from "./useMonitoringReads.ts";
import { useNfsShares } from "./useNfsReads.ts";
import {
  SHARES_ALL,
  useSharedFoldersAll,
  useSmbShares,
} from "./useSharesReads.ts";
import { useSystemInformation } from "./useSystemInformation.ts";
import {
  ALL_ROWS,
  usePoolDevices,
  useZfsList,
  useZfsPlugin,
  useZfsPoolHealth,
} from "./useZfsReads.ts";

export function useDashboardReads() {
  const info = useSystemInformation();
  const mounted = useMountedFilesystems();
  const configured = useConfiguredFilesystems();
  const candidates = useMountCandidates();
  const services = useServiceStatus();
  const network = useNetworkInterfaces();
  const diskList = useDiskList();
  const smart = useSmartSettings();
  const folders = useSharedFoldersAll();
  const smb = useSmbShares();
  const nfs = useNfsShares();
  const zfsPlugin = useZfsPlugin(true);
  const pools = useZfsPoolHealth(zfsPlugin === "installed");
  const zfsList = useZfsList(zfsPlugin === "installed");
  const check = useDiskCheck();
  const forms = useDriveForms(diskList.data?.data, true);
  const kinds = kindsOfForms(forms);

  const poolDevices = usePoolDevices(
    (pools.data ?? []).map((p) => p.name),
    zfsPlugin === "installed",
  );

  const read = useForegroundRead();
  const retry: Record<NasLane, () => void> = {
    disks: () => void read(getDiskMgmtGetListQueryOptions(ALL_DISKS)),
    storage: () => {
      void read(
        getFileSystemMgmtEnumerateMountedFilesystemsQueryOptions(
          MOUNTED_REQUEST,
        ),
      );
      void read(getFileSystemMgmtGetListQueryOptions(ALL_CONFIGURED));
      void read(getFileSystemMgmtGetMountCandidatesQueryOptions());
      if (zfsPlugin === "installed") {
        void read({ ...getZfsGetPoolStatusQueryOptions(), retry: false });
        void read({ ...getZfsListPoolsQueryOptions(ALL_ROWS), retry: false });
      }
    },
    folders: () => void read(getShareMgmtGetListQueryOptions(SHARES_ALL)),
    ways: () => {
      void read(getServicesGetStatusQueryOptions());
      void read(getSmbGetShareListQueryOptions(SHARES_ALL));
      void read(getNfsGetShareListQueryOptions(SHARES_ALL));
    },
    network: () =>
      void read(getNetworkEnumerateDevicesListQueryOptions(ALL_INTERFACES)),
  };
  const fetching: Record<NasLane, boolean> = {
    disks: diskList.isFetching,
    storage:
      mounted.isFetching ||
      configured.isFetching ||
      candidates.isFetching ||
      pools.isFetching ||
      zfsList.isFetching,
    folders: folders.isFetching,
    ways: services.isFetching || smb.isFetching || nfs.isFetching,
    network: network.isFetching,
  };

  return {
    info,
    mounted,
    configured,
    candidates,
    services,
    network,
    diskList,
    smart,
    folders,
    smb,
    nfs,
    zfsPlugin,
    pools,
    zfsList,
    poolDevices,
    check,
    forms,
    kinds,
    retry,
    fetching,
  };
}
