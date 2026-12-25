// SPDX-License-Identifier: GPL-3.0-or-later
// Changing a pool's disks (slice 23), after the pool's disks: add a cache, log, spare or special disk,
// add a group of disks to its data, attach a disk to make or extend a mirror, and detach a disk from a
// mirror. Each is a row with its one line and its button; one that cannot apply is unavailable with
// its reason under it. Each opens one dialog that holds its choices and its one confirmation, saying
// what changes and what cannot be undone. Confirming reads the pool's list, report and disks again
// first and stops when the pool changed meanwhile (R4). New disks are only empty ones, as the plugin
// offers them (getEmptyCandidates); the pool's disks are getPoolDevices' paths (UI-4).
import type {
  DiskDevice,
  ZfsPoolDevice,
} from "@atrium-ui/react-api-omv/generated";
import { isRpcError } from "@atrium-ui/react-api-omv/transport";
import {
  Button,
  CheckboxField,
  CheckboxListField,
  InlineAlert,
  PageSection,
  RadioGroupField,
  RadioOption,
  SegmentedChoice,
  ServerMessage,
} from "@atrium-ui/react-ui-components";
import { HardDriveDownload } from "lucide-react";
import { useRef, useState, type ReactNode, type RefObject } from "react";
import { Trans, useTranslation } from "react-i18next";
import { formatBytes } from "../../format/format.ts";
import { useZfsApi } from "../../hooks/useZfsApi.ts";
import { useZfsDiskChoices } from "../../hooks/useZfsDiskChoices.ts";
import { useZfsFormWords } from "../../hooks/useZfsFormWords.tsx";
import type { PoolView } from "../../hooks/useZfsView.ts";
import { useZfsWords } from "../../hooks/useZfsWords.tsx";
import { bytesOf } from "../../raid/raidChoices.ts";
import {
  deviceOf,
  minSizeFor,
  type ZfsDiskChoice,
} from "../../zfs/zfsChoices.ts";
import {
  findPool,
  matchDisks,
  parsePoolReport,
  poolState,
  type PoolDisk,
  type PoolDisks,
} from "../../zfs/zfsModel.ts";
import {
  addVdevDecision,
  addVdevRequest,
  attachDecision,
  attachRequest,
  attachTargets,
  copiesAfterAttach,
  copiesAfterDetach,
  detachDecision,
  detachTargets,
  expandDecision,
  expandProblem,
  expandRequest,
  joinsExisting,
  newDisksDecision,
  poolDataLayout,
  VDEV_ROLES,
  type ChangeBlocker,
  type ChangeDecision,
  type VdevRole,
} from "../../zfs/zfsPoolChanges.ts";
import { IdentifierText } from "../atoms/IdentifierText.tsx";
import {
  CheckedDialog,
  type CheckedPhase,
} from "../molecules/CheckedDialog.tsx";

export type PoolChange = "addVdev" | "expand" | "attach" | "detach";

const CHANGES: readonly PoolChange[] = [
  "addVdev",
  "expand",
  "attach",
  "detach",
];

interface Choices {
  role: VdevRole;
  /** The new disk, by the plugin's own name for it. */
  device: string;
  devices: readonly string[];
  /** The pool's disk, by its getPoolDevices path. */
  target: string;
}

const NO_CHOICES: Choices = {
  role: "cache",
  device: "",
  devices: [],
  target: "",
};

/** A pool disk's choice label: its device on this NAS, and what it is in the pool. */
const sizeOf = (c: ZfsDiskChoice) => formatBytes(bytesOf(c.disk.size));

interface Props {
  id: string;
  view: PoolView;
  disks: PoolDisks;
  omvDisks: readonly DiskDevice[] | undefined;
  changing: boolean;
  onChanged: () => void;
}

function useBlockerText() {
  const { t } = useTranslation();
  const words = useZfsWords();
  return (b: ChangeBlocker): string => {
    switch (b.kind) {
      case "disksLoading":
      case "disksUnread":
      case "noEmptyDisks":
      case "noAttachTarget":
      case "noMirror":
      case "layoutUnknown":
        return t(`zfs.poolActions.blocked.${b.kind}`);
      default:
        return words.blockerText(b);
    }
  };
}

export function ZfsPoolChanges(props: Props) {
  const { id, view, disks, changing } = props;
  const { t } = useTranslation();
  const blockerText = useBlockerText();
  const openerRef = useRef<HTMLButtonElement | null>(null);
  const [open, setOpen] = useState<PoolChange | null>(null);
  const [opening, setOpening] = useState(0);
  // The empty disks are read only once a dialog opens (phase 5 ZFS design: the create and replace
  // flows read them, never the pool's page by itself); the dialog says when there is none.
  const decisions: Record<PoolChange, ChangeDecision> = {
    addVdev: addVdevDecision(view.state, disks, null, changing),
    expand: expandDecision(view.state, disks, view.report, null, changing),
    attach: attachDecision(view.state, disks, null, changing),
    detach: detachDecision(view.state, disks, changing),
  };

  return (
    <PageSection
      id={id}
      heading={t("zfs.poolActions.title")}
      icon={<HardDriveDownload />}
      lead={t("zfs.poolActions.lead")}
      leadVisible
    >
      <ul className="flex flex-col divide-y divide-border">
        {CHANGES.map((change) => {
          const decision = decisions[change];
          const reasonId = `${id}-${change}-why`;
          return (
            <li
              key={change}
              className="grid gap-x-6 gap-y-2 py-4 first:pt-0 last:pb-0 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start"
            >
              <div className="flex flex-col gap-1">
                <h3 className="font-semibold text-foreground">
                  {t(`zfs.poolActions.${change}.title`)}
                </h3>
                <p className="max-w-prose text-sm text-muted-foreground">
                  {t(`zfs.poolActions.${change}.line`)}
                </p>
                {decision.allowed ? null : (
                  <p id={reasonId} className="max-w-prose text-sm">
                    {blockerText(decision.blocker)}
                  </p>
                )}
              </div>
              <Button
                variant="neutral"
                className="justify-self-start"
                disabled={!decision.allowed}
                focusableWhenDisabled
                aria-describedby={decision.allowed ? undefined : reasonId}
                onClick={(event) => {
                  if (decision.allowed) {
                    openerRef.current = event.currentTarget;
                    setOpening((n) => n + 1);
                    setOpen(change);
                  }
                }}
              >
                {t(`zfs.poolActions.${change}.open`)}
              </Button>
            </li>
          );
        })}
      </ul>
      {opening === 0 ? null : (
        <ChangeDialog
          {...props}
          open={open}
          opening={opening}
          openerRef={openerRef}
          onClose={() => setOpen(null)}
        />
      )}
    </PageSection>
  );
}

/** The one dialog of a change: its choices and its confirmation. Mounted from the first opening. */
function ChangeDialog({
  view,
  disks,
  omvDisks,
  onChanged,
  open,
  opening,
  openerRef,
  onClose,
}: Props & {
  open: PoolChange | null;
  /** Counts the openings: each one starts from fresh choices. */
  opening: number;
  openerRef: RefObject<HTMLButtonElement | null>;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const words = useZfsWords();
  const formWords = useZfsFormWords();
  const blockerText = useBlockerText();
  const api = useZfsApi();
  const { choices } = useZfsDiskChoices();
  const pool = view.row.path;
  const [phase, setPhase] = useState<CheckedPhase>({ kind: "confirm" });
  const [error, setError] = useState<{ text: string; cause: unknown } | null>(
    null,
  );
  const [chosen, setChosen] = useState<Choices>(NO_CHOICES);
  const [presetFor, setPresetFor] = useState(0);
  const empty = choices.state === "known" ? choices.empty : [];
  const data = poolDataLayout(view.report);
  const known = disks.known ? disks.disks : [];
  const attachable = attachTargets(disks);
  const detachable = detachTargets(disks);

  const deviceName = (d: PoolDisk) => deviceOf(d, omvDisks);
  const targetOf = (path: string) => known.find((d) => d.path === path);
  const minFor = (d: PoolDisk | undefined) =>
    d === undefined ? null : minSizeFor(d, known, omvDisks);
  const bigEnough = (c: ZfsDiskChoice, d: PoolDisk | undefined) => {
    const min = minFor(d);
    return min === null || bytesOf(c.disk.size) >= min;
  };
  const choiceOf = (device: string) => empty.find((c) => c.byId === device);

  // Each opening starts from the first fitting disks, once the empty disks are read.
  const [openedFor, setOpenedFor] = useState(0);
  if (open !== null && openedFor !== opening) {
    setOpenedFor(opening);
    setError(null);
    setPhase({ kind: "confirm" });
    setChosen(NO_CHOICES);
  }
  if (open !== null && choices.state === "known" && presetFor !== opening) {
    setPresetFor(opening);
    setChosen(preset(open));
  }

  function preset(change: PoolChange): Choices {
    const first = empty[0]?.byId ?? "";
    const target =
      change === "attach"
        ? (attachable[0]?.path ?? "")
        : change === "detach"
          ? (detachable[0]?.path ?? "")
          : "";
    const width = data === null || data.layout === "basic" ? 1 : data.width;
    return {
      role: "cache",
      device:
        change === "attach"
          ? (empty.find((c) => bigEnough(c, targetOf(target)))?.byId ?? "")
          : first,
      devices: empty.slice(0, width).map((c) => c.byId),
      target,
    };
  }

  // What the dialog's choices still lack; null when the confirmation may be pressed.
  const missing = (): string | null => {
    if (open !== null && open !== "detach") {
      const disksNow = newDisksDecision(choices);
      if (!disksNow.allowed) {
        return blockerText(disksNow.blocker);
      }
    }
    switch (open) {
      case "addVdev":
        return choiceOf(chosen.device) === undefined
          ? t("zfs.poolActions.chooseDisk")
          : null;
      case "expand": {
        if (data === null) {
          return t("zfs.poolActions.blocked.layoutUnknown");
        }
        const problem = expandProblem(data.layout, chosen.devices.length);
        if (problem !== null) {
          return t(`zfs.poolActions.expand.${problem}`, {
            count: data.layout === "basic" ? 1 : data.width,
          });
        }
        return data.layout !== "basic" && chosen.devices.length !== data.width
          ? t("zfs.poolActions.expand.width", { count: data.width })
          : null;
      }
      case "attach":
        return targetOf(chosen.target) === undefined
          ? t("zfs.poolActions.chooseTarget")
          : choiceOf(chosen.device) === undefined
            ? t("zfs.poolActions.chooseDisk")
            : null;
      case "detach":
        return targetOf(chosen.target) === undefined
          ? t("zfs.poolActions.chooseTarget")
          : null;
      case null:
        return null;
    }
  };

  const confirm = async () => {
    if (open === null || missing() !== null) {
      return;
    }
    const change = open;
    setError(null);
    setPhase({ kind: "confirm", rechecking: true });
    try {
      const [rows, text, devices, candidates] = await Promise.all([
        api.list(),
        api.report(pool),
        api.devices(pool),
        api.candidates(),
      ]);
      if (!stillApplies(change, rows, text, devices, candidates)) {
        setPhase({ kind: "confirm" });
        setError({ text: t("zfsDevice.changed"), cause: undefined });
        return;
      }
      setPhase({ kind: "confirm", running: true });
      if (change === "addVdev") {
        await api.addVdev(addVdevRequest(pool, chosen.role, chosen.device));
      } else if (change === "expand" && data !== null) {
        await api.expand(expandRequest(pool, data.layout, chosen.devices));
      } else if (change === "attach") {
        await api.attach(attachRequest(pool, chosen.target, chosen.device));
      } else {
        await api.detach(pool, chosen.target);
      }
      onClose();
      onChanged();
    } catch (cause) {
      setPhase({ kind: "confirm" });
      setError({ text: t(`zfs.poolActions.${change}.failed`), cause });
    }
  };

  /** The fresh reads still allow the change with these choices. */
  const stillApplies = (
    change: PoolChange,
    rows: Parameters<typeof findPool>[0],
    text: string,
    devices: ZfsPoolDevice[],
    candidates: readonly { devicefile: string }[],
  ): boolean => {
    const row = findPool(rows, pool);
    const report = parsePoolReport(text);
    const nowDisks = matchDisks(report, devices);
    const state = row === undefined ? null : poolState(row, report);
    if (state === null) {
      return false;
    }
    const offered = new Set(candidates.map((c) => c.devicefile));
    const newOnes =
      change === "expand"
        ? chosen.devices
        : change === "detach"
          ? []
          : [chosen.device];
    if (!newOnes.every((d) => offered.has(d))) {
      return false;
    }
    const knownNow = choices.state === "known" ? choices : null;
    if (knownNow === null) {
      return false;
    }
    switch (change) {
      case "addVdev":
        return addVdevDecision(state, nowDisks, knownNow, false).allowed;
      case "expand": {
        const now = poolDataLayout(report);
        return (
          now !== null &&
          data !== null &&
          now.layout === data.layout &&
          now.width === data.width &&
          expandDecision(state, nowDisks, report, knownNow, false).allowed
        );
      }
      case "attach":
        return attachTargets(nowDisks).some((d) => d.path === chosen.target);
      case "detach":
        return (
          detachDecision(state, nowDisks, false).allowed &&
          detachTargets(nowDisks).some((d) => d.path === chosen.target)
        );
    }
  };

  const target = targetOf(chosen.target);
  const targetName = target === undefined ? "" : deviceName(target);
  const newName = (device: string) =>
    choiceOf(device)?.disk.canonicaldevicefile ?? device;
  const roleJoins = joinsExisting(chosen.role, view.report);

  const diskOptions = (only: (c: ZfsDiskChoice) => boolean) =>
    empty.filter(only).map((c) => (
      <RadioOption
        key={c.byId}
        value={c.byId}
        label={<span className="font-mono">{c.disk.canonicaldevicefile}</span>}
        hint={t("zfs.poolActions.diskHint", {
          model: c.disk.model.trim(),
          size: sizeOf(c),
        })}
      />
    ));

  const poolDiskOptions = (list: readonly PoolDisk[]) =>
    list.map((d) => (
      <RadioOption
        key={d.path}
        value={d.path}
        label={<span className="font-mono">{deviceName(d)}</span>}
        hint={t("zfs.poolActions.poolDiskHint", {
          layout: words.layoutWord(d.group.layout),
          role: words.roleWord(d.role),
          count: d.group.entries.length,
        })}
      />
    ));

  const dialog: Record<
    PoolChange,
    {
      title: string;
      description: ReactNode;
      body: ReactNode;
      destructive: boolean;
      typed?: { confirmText: string; prompt: string; hint: string };
    }
  > = {
    addVdev: {
      title: t("zfs.poolActions.addVdev.dialogTitle", { pool }),
      description: t(`zfs.poolActions.addVdev.effect.${chosen.role}`, {
        pool,
        device: newName(chosen.device),
      }),
      destructive: chosen.role === "special",
      body: (
        <div className="flex flex-col gap-pair">
          <SegmentedChoice<VdevRole>
            aria-label={t("zfs.poolActions.addVdev.roleLabel")}
            options={VDEV_ROLES.map((role) => ({
              value: role,
              label: t(`zfs.poolActions.addVdev.role.${role}`),
            }))}
            value={chosen.role}
            onValueChange={(role) => setChosen((c) => ({ ...c, role }))}
          />
          <p className="max-w-prose text-sm">
            {t(`zfs.poolActions.addVdev.roleLine.${chosen.role}`)}
          </p>
          {roleJoins ? (
            <p className="max-w-prose text-sm">
              {t(`zfs.poolActions.addVdev.joins.${chosen.role}`)}
            </p>
          ) : null}
          {chosen.role === "special" ? (
            <InlineAlert
              tone="neutral"
              icon="warning"
              title={t("zfs.poolActions.addVdev.specialWarning")}
            />
          ) : null}
          <RadioGroupField
            legend={t("zfs.poolActions.newDisk")}
            value={chosen.device}
            onValueChange={(device) => setChosen((c) => ({ ...c, device }))}
          >
            {diskOptions(() => true)}
          </RadioGroupField>
        </div>
      ),
    },
    expand: {
      title: t("zfs.poolActions.expand.dialogTitle", { pool }),
      description: (
        <>
          <span className="block">
            {t("zfs.poolActions.expand.effect", {
              pool,
              count: chosen.devices.length,
              layout: data === null ? "" : formWords.layoutNoun(data.layout),
            })}
          </span>
          <span className="block">
            <Trans
              i18nKey="zfs.poolActions.expand.consequence"
              components={{ pool: <IdentifierText value={pool} /> }}
            />
          </span>
        </>
      ),
      destructive: true,
      typed: {
        confirmText: pool,
        prompt: t("zfs.poolActions.expand.typePrompt", { pool }),
        hint: t("zfs.poolActions.expand.typeHint"),
      },
      body: (
        <div className="flex flex-col gap-pair">
          {/* The layout is the pool's: ZFS refuses another without force, so there is no choice. */}
          <p className="max-w-prose text-sm">
            {data === null
              ? null
              : data.layout === "basic"
                ? t("zfs.poolActions.expand.layoutBasic")
                : t("zfs.poolActions.expand.layoutSame", {
                    layout: formWords.layoutNoun(data.layout),
                    count: data.width,
                  })}
          </p>
          <CheckboxListField legend={t("zfs.poolActions.newDisks")}>
            {empty.map((c) => (
              <CheckboxField
                key={c.byId}
                label={
                  <span className="font-mono">
                    {c.disk.canonicaldevicefile}
                  </span>
                }
                hint={t("zfs.poolActions.diskHint", {
                  model: c.disk.model.trim(),
                  size: sizeOf(c),
                })}
                hintKind="must-see"
                checked={chosen.devices.includes(c.byId)}
                onCheckedChange={(on: boolean) =>
                  setChosen((x) => ({
                    ...x,
                    devices: on
                      ? [...x.devices, c.byId]
                      : x.devices.filter((d) => d !== c.byId),
                  }))
                }
              />
            ))}
          </CheckboxListField>
        </div>
      ),
    },
    attach: {
      title: t("zfs.poolActions.attach.dialogTitle", { pool }),
      description:
        target === undefined
          ? ""
          : t("zfs.poolActions.attach.effect", {
              device: newName(chosen.device),
              target: targetName,
              count: copiesAfterAttach(target),
            }),
      destructive: false,
      body: (
        <div className="flex flex-col gap-pair">
          <RadioGroupField
            legend={t("zfs.poolActions.attach.target")}
            value={chosen.target}
            onValueChange={(path) =>
              setChosen((c) => ({
                ...c,
                target: path,
                device: empty.some(
                  (x) => x.byId === c.device && bigEnough(x, targetOf(path)),
                )
                  ? c.device
                  : (empty.find((x) => bigEnough(x, targetOf(path)))?.byId ??
                    ""),
              }))
            }
          >
            {poolDiskOptions(attachable)}
          </RadioGroupField>
          <RadioGroupField
            legend={t("zfs.poolActions.newDisk")}
            hint={
              minFor(target) === null
                ? undefined
                : t("zfs.poolActions.attach.minSize", {
                    size: formatBytes(minFor(target) ?? 0),
                  })
            }
            value={chosen.device}
            onValueChange={(device) => setChosen((c) => ({ ...c, device }))}
          >
            {diskOptions((c) => bigEnough(c, target))}
          </RadioGroupField>
          <p className="max-w-prose text-sm">
            {t("zfs.poolActions.attach.resilver")}
          </p>
        </div>
      ),
    },
    detach: {
      title: t("zfs.poolActions.detach.dialogTitle", { pool }),
      description:
        target === undefined
          ? ""
          : copiesAfterDetach(target) === 1
            ? t("zfs.poolActions.detach.effectSingle", { device: targetName })
            : t("zfs.poolActions.detach.effect", {
                device: targetName,
                count: copiesAfterDetach(target),
              }),
      destructive: true,
      body: (
        <div className="flex flex-col gap-pair">
          <RadioGroupField
            legend={t("zfs.poolActions.detach.target")}
            value={chosen.target}
            onValueChange={(path) => setChosen((c) => ({ ...c, target: path }))}
          >
            {poolDiskOptions(detachable)}
          </RadioGroupField>
          <p className="max-w-prose text-sm">
            {t("zfs.poolActions.detach.after")}
          </p>
        </div>
      ),
    },
  };
  const shown = open === null ? null : dialog[open];
  const lacking = missing();

  return (
    <CheckedDialog
      open={open !== null}
      onClose={onClose}
      phase={phase}
      checkingTitle=""
      checkingLabel=""
      destructive={shown?.destructive ?? false}
      typed={shown?.typed}
      title={shown?.title ?? ""}
      description={shown?.description ?? ""}
      confirmLabel={open === null ? "" : t(`zfs.poolActions.${open}.confirm`)}
      recheckingLabel={t("zfsDevice.checkingAgain")}
      runningLabel={
        open === null ? "" : t(`zfs.poolActions.${open}.running`, { pool })
      }
      cancelLabel={t("zfsDevice.cancel")}
      closeLabel={t("zfsDevice.close")}
      error={
        error === null ? undefined : (
          <>
            <p className="text-critical-label">{error.text}</p>
            {isRpcError(error.cause) ? (
              <ServerMessage label={t("app.serverMessage")}>
                {error.cause.message}
              </ServerMessage>
            ) : null}
          </>
        )
      }
      unavailable={lacking ?? undefined}
      onConfirm={() => void confirm()}
      openerRef={openerRef}
    >
      {shown?.body}
    </CheckedDialog>
  );
}
