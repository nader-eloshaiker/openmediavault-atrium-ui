// SPDX-License-Identifier: GPL-3.0-or-later
// What a disk is used for, one line per use, in reading order (phase 5 disks design 1.3.1). A file
// system's name is its label as text, else "EXT4 on /dev/sdb1" with the device in the mono face. Values
// from the server are rendered as text: they are placed into the sentence as elements, never passed
// through markup parsing (UI-2). In a table row that opens the disk (`linked={false}`) the names are
// text: the row has one destination, and the disk's page links each use (style guide 5.2).
import {
  CellList,
  Icon,
  Identifier,
  Skeleton,
} from "@atrium-ui/react-ui-components";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { Trans, useTranslation } from "react-i18next";
import { iconOfUse } from "../../disks/diskRowLook.ts";
import { fsName, SLOT, splitSlots } from "../../disks/disksList.ts";
import type { DiskUse, FsRef } from "../../disks/diskUse.ts";
import { useFormat } from "../../format/useFormat.ts";
import { useFsWords } from "../../hooks/useFsWords.ts";
import { routerLinkClass } from "../../shell/linkClass.ts";
import { isPoolAddress } from "../../zfs/zfsModel.ts";
import { ArrayLink } from "../atoms/ArrayLink.tsx";
import { PoolLink } from "../atoms/PoolLink.tsx";

const DEVICE_TAG = "<device></device>";
const ARRAY_TAG = "<array></array>";

/** A sentence with its slots filled by elements. */
function Filled({
  sentence,
  slots,
}: {
  sentence: string;
  slots: Readonly<Record<string, ReactNode>>;
}) {
  return (
    <>
      {splitSlots(sentence, Object.keys(slots)).map((part, i) =>
        "text" in part ? (
          <span key={`t${String(i)}`}>{part.text}</span>
        ) : (
          <span key={`s${String(i)}`}>{slots[part.slot]}</span>
        ),
      )}
    </>
  );
}

/** "EXT4 on /dev/sdb1". */
function FsOnDevice({ type, device }: { type: string; device: string }) {
  const { t } = useTranslation();
  const { typeWord } = useFsWords();
  return (
    <Filled
      sentence={t("disks.use.fsOnDevice", { type: SLOT })}
      slots={{
        [SLOT]: <span dir="auto">{typeWord(type)}</span>,
        [DEVICE_TAG]: <Identifier>{device}</Identifier>,
      }}
    />
  );
}

type FsKey = "disks.use.fsInUse" | "disks.use.fsSetUp" | "disks.use.fsUnused";

/** A use sentence naming a file system: its label as text, else its type and device. */
export function FsSentence({
  i18nKey,
  fs,
  linked: withLink = true,
}: {
  i18nKey: FsKey;
  fs: FsRef;
  linked?: boolean;
}) {
  const { t } = useTranslation();
  const words = useFsWords();
  const name = fsName(fs);
  const shown =
    name.kind === "label" ? (
      <span dir="auto">{name.label}</span>
    ) : (
      <FsOnDevice type={name.type} device={name.device} />
    );
  // The file system's page, when OMV has it set up (file-systems design 9).
  const linked =
    fs.address == null || !withLink ? (
      shown
    ) : (
      <Link
        to="/storage/filesystems/$fs"
        params={{ fs: fs.address }}
        aria-label={t("filesystems.open", {
          name:
            name.kind === "label"
              ? name.label
              : words.nameOf({
                  kind: "onDevice",
                  type: name.type,
                  device: name.device,
                }),
        })}
        className={routerLinkClass}
      >
        {shown}
      </Link>
    );
  return (
    <Filled sentence={t(i18nKey, { name: SLOT })} slots={{ [SLOT]: linked }} />
  );
}

/** One use in words; `linked={false}` names the file system, array or pool as text. */
export function DiskUseWords({
  use,
  linked = true,
}: {
  use: DiskUse;
  linked?: boolean;
}) {
  const { t } = useTranslation();
  const format = useFormat();
  switch (use.kind) {
    case "system":
      return <>{t("disks.use.system")}</>;
    case "fsInUse":
      return (
        <FsSentence i18nKey="disks.use.fsInUse" fs={use.fs} linked={linked} />
      );
    case "fsSetUp":
      return (
        <FsSentence i18nKey="disks.use.fsSetUp" fs={use.fs} linked={linked} />
      );
    case "fsUnused":
      return (
        <FsSentence i18nKey="disks.use.fsUnused" fs={use.fs} linked={linked} />
      );
    case "fsCreating":
      return <>{t("disks.use.fsCreating")}</>;
    case "swap":
      return <>{t("disks.use.swap")}</>;
    case "bcache":
      return <>{t("disks.use.bcache")}</>;
    case "lvm":
      return (
        <>
          {use.group === ""
            ? t("disks.use.lvmNoGroup")
            : t("disks.use.lvm", { group: use.group })}
        </>
      );
    case "raid":
      return (
        <Filled
          sentence={t("disks.use.raid")}
          slots={{
            // The array's page (RAID design 9.2), named by its device: never mdadm's "host:name".
            [ARRAY_TAG]: (
              <ArrayLink
                devicefile={use.array.devicefile}
                deviceOnly
                linked={linked}
              />
            ),
          }}
        />
      );
    case "zfs":
      // The pool's page (ZFS design 10.2), named by the pool; as text for a name with no page.
      return isPoolAddress(use.pool) ? (
        <Trans
          i18nKey="disks.use.zfsLinked"
          components={{ pool: <PoolLink pool={use.pool} linked={linked} /> }}
        />
      ) : (
        <>{t("disks.use.zfs", { pool: use.pool })}</>
      );
    case "wiping":
      return <>{t("disks.use.wiping")}</>;
    case "wiped":
      return <>{t("disks.use.wiped", { time: format.clock(use.at) })}</>;
    case "none":
      return <>{t("disks.use.none")}</>;
    case "unknown":
      return (
        <span className="text-muted-foreground">{t("disks.use.unknown")}</span>
      );
  }
}

/**
 * One use as a chip: the thing's icon (a pool, an array, a file system, the system) and its words, as
 * text in a hairline frame. Not pressable and with no hover: the row it stands in opens the disk. A
 * use that is no thing (no file system found, not known, swap, being created) is its words alone.
 */
function UseChip({ use }: { use: DiskUse }) {
  const icon = iconOfUse(use);
  if (icon === null) {
    return <DiskUseWords use={use} linked={false} />;
  }
  return (
    <span className="inline-flex max-w-full items-start gap-1.5 rounded-sm border border-border px-1.5 py-0.5 text-sm leading-snug">
      <Icon
        name={icon}
        size={16}
        motion="none"
        className="mt-px text-muted-foreground"
      />
      <span className="min-w-0 [overflow-wrap:anywhere]">
        <DiskUseWords use={use} linked={false} />
      </span>
    </span>
  );
}

/**
 * Every use of a disk, one per line; a skeleton while the checks are still being read. `shown`: in a
 * table row, only that many lines and a button for the rest (CellList), so a disk with many
 * partitions does not make its row tall. `chips`: each use as a chip with its thing's icon, as text
 * (the Disks list's rows, which open the disk).
 */
export function DisksUseLines({
  uses,
  loading = false,
  shown,
  linked = true,
  chips = false,
}: {
  uses: readonly DiskUse[] | undefined;
  loading?: boolean;
  shown?: number;
  /** False in a row that opens the disk: the uses as text, linked on the disk's page. */
  linked?: boolean;
  /** Each use as a chip with its icon, never linked. */
  chips?: boolean;
}) {
  const { t } = useTranslation();
  if (loading || uses === undefined) {
    return <Skeleton className="w-40" />;
  }
  const items = uses.map((use, i) => ({
    key: `${use.kind}-${String(i)}`,
    content: chips ? (
      <UseChip use={use} />
    ) : (
      <DiskUseWords use={use} linked={linked} />
    ),
  }));
  if (shown !== undefined) {
    return (
      <CellList
        items={items}
        shown={shown}
        moreLabel={(count) => t("table.showMore", { count })}
        fewerLabel={t("table.showFewer")}
      />
    );
  }
  return (
    <ul className="flex flex-col gap-0.5">
      {items.map((item) => (
        <li key={item.key}>{item.content}</li>
      ))}
    </ul>
  );
}
