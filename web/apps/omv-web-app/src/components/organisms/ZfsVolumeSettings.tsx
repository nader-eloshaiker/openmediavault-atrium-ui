// SPDX-License-Identifier: GPL-3.0-or-later
// A ZFS volume's settings (slice 23): its size and its compression. The size only grows: ZFS would take
// a smaller one too and cut off what is written past it, which the computer that uses the volume reads
// as a damaged disk. A settings form by Phase 3's rules (read, edit, Save, the saved line). Save reads
// the volume again first (R4) and sends only what changed, each item marked modified (the plugin
// skips the others). A volume's change marks nothing pending (read from the source). Read-only while
// the pool is Unknown or cannot be used.
import { ZfsSetPropertiesRequestSchema } from "@atrium-ui/react-api-omv/forms";
import type { ZfsObject } from "@atrium-ui/react-api-omv/generated";
import { isRpcError } from "@atrium-ui/react-api-omv/transport";
import {
  Button,
  ChoiceCard,
  ChoiceCards,
  InlineAlert,
  PageSection,
  ServerMessage,
  SizeField,
} from "@atrium-ui/react-ui-components";
import { SlidersHorizontal } from "lucide-react";
import { useId, useLayoutEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { formatBytes } from "../../format/format.ts";
import { contractAccepts } from "../../forms/contractRefuses.ts";
import { useAtriumForm } from "../../forms/useAtriumForm.ts";
import { useZfsApi } from "../../hooks/useZfsApi.ts";
import { compressionWord, findFs } from "../../zfs/zfsModel.ts";
import {
  resizeProblem,
  thinOf,
  volumeSizeFields,
  volumeSizeValue,
  type VolumeUnit,
} from "../../zfs/zfsVolumes.ts";

type Compression = "lz4" | "off" | "keep";

const initialCompression = (row: ZfsObject): Compression => {
  const word = compressionWord(row.compression);
  return word === "off" ? "off" : word === "lz4" ? "lz4" : "keep";
};

interface VolumeDraft {
  amount: string;
  unit: VolumeUnit;
  compression: Compression;
}

const draftOf = (row: ZfsObject): VolumeDraft => ({
  ...volumeSizeFields(row.size ?? 0),
  compression: initialCompression(row),
});

const sizeChanged = (row: ZfsObject, draft: VolumeDraft): boolean => {
  const before = volumeSizeFields(row.size ?? 0);
  return before.amount !== draft.amount || before.unit !== draft.unit;
};

export function ZfsVolumeSettings({
  id,
  row,
  readOnly,
  onSaved,
}: {
  id: string;
  row: ZfsObject;
  readOnly: boolean;
  onSaved: () => void;
}) {
  const { t } = useTranslation();
  const api = useZfsApi();
  const compressionId = useId();
  const noChangesId = useId();
  const current = row.size ?? 0;
  // The draft on the form layer (docs/design/forms.md): the volume model's rule gives the size's
  // words, and the contract's schema for a volume's Zfs.setProperties is the floor under it.
  const form = useAtriumForm<VolumeDraft>({
    defaultValues: draftOf(row),
    isDirty: (draft) =>
      sizeChanged(row, draft) || draft.compression !== initialCompression(row),
    validate: (draft) => {
      if (!sizeChanged(row, draft)) {
        return {};
      }
      const problem = resizeProblem(draft, current);
      const value = volumeSizeValue(draft);
      return {
        amount:
          problem === "invalid"
            ? t("zfs.volumes.size.invalid")
            : problem === "notLarger"
              ? t("zfs.volumes.settings.notLarger", {
                  size: formatBytes(current),
                })
              : value !== null &&
                  contractAccepts(
                    ZfsSetPropertiesRequestSchema.options[1].entries.properties,
                    [{ property: "volsize", value, modified: true }],
                  )
                ? undefined
                : t("forms.refused"),
      };
    },
  });
  const { amount, unit, compression } = form.values;
  const [changed, setChanged] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<unknown>(null);
  // A new read of the row resets the form, before it is painted.
  const { discard: rest } = form;
  useLayoutEffect(() => {
    rest();
  }, [row.path, row.size, row.compression, rest]);
  const hideAmount = () =>
    form.api.setFieldMeta("amount", (meta) => ({ ...meta, isBlurred: false }));
  const amountProblem = form.checked("amount")
    ? form.problems.amount
    : undefined;
  const dirty = form.dirty;
  const otherKind =
    compressionWord(row.compression) === "other" ||
    compressionWord(row.compression) === "on";

  const discard = () => {
    form.discard();
    setChanged(false);
    setSaved(false);
    setError(null);
  };

  const save = async () => {
    if (saving || readOnly) {
      return;
    }
    setError(null);
    setSaved(false);
    if (form.problems.amount !== undefined) {
      form.blur("amount");
      return;
    }
    setSaving(true);
    try {
      const fresh = findFs(await api.list(), row.path);
      if (
        fresh === undefined ||
        fresh.size !== row.size ||
        fresh.compression !== row.compression
      ) {
        setChanged(true);
        onSaved();
        return;
      }
      const properties: (
        | { property: "volsize"; value: string; modified: true }
        | { property: "compression"; value: "lz4" | "off"; modified: true }
      )[] = [];
      const value = volumeSizeValue(form.values);
      if (sizeChanged(row, form.values) && value !== null) {
        properties.push({ property: "volsize", value, modified: true });
      }
      if (compression !== "keep" && compression !== initialCompression(row)) {
        properties.push({
          property: "compression",
          value: compression,
          modified: true,
        });
      }
      if (properties.length === 0) {
        return;
      }
      await api.setProperties({ type: "Volume", name: row.path, properties });
      setChanged(false);
      setSaved(true);
      onSaved();
    } catch (cause) {
      setError(cause);
    } finally {
      setSaving(false);
    }
  };

  const locked = (chosen: boolean) =>
    readOnly && !chosen ? t("zfsFsSettings.readOnly") : undefined;
  return (
    <PageSection
      id={id}
      heading={t("zfs.volumes.settings.title")}
      icon={<SlidersHorizontal />}
    >
      {readOnly ? (
        <p className="max-w-prose">{t("zfsFsSettings.readOnly")}</p>
      ) : null}
      <div className="flex max-w-2xl flex-col gap-pair">
        <div className="max-w-[22rem]">
          <SizeField
            label={t("zfs.volumes.settings.size")}
            hint={t("zfs.volumes.settings.sizeHint", {
              size: formatBytes(current),
            })}
            hintKind="must-see"
            value={amount}
            onValueChange={(next) => {
              form.edit({ amount: next });
              hideAmount();
              setSaved(false);
            }}
            unit={unit}
            units={[
              { value: "M", label: t("zfs.volumes.size.mib") },
              { value: "G", label: t("format.gib") },
              { value: "T", label: t("format.tib") },
            ]}
            onUnitChange={(next) => {
              form.edit({
                unit: next === "T" ? "T" : next === "M" ? "M" : "G",
              });
              hideAmount();
            }}
            unitLabel={t("zfs.volumes.size.unit")}
            error={amountProblem}
            disabled={readOnly}
          />
        </div>
        <p className="max-w-prose text-sm text-muted-foreground">
          {thinOf(row) === "full"
            ? t("zfs.volumes.settings.growFull")
            : t("zfs.volumes.settings.grow")}
        </p>
      </div>
      <div className="flex max-w-2xl flex-col gap-pair">
        <h3 id={compressionId} className="font-semibold text-foreground">
          {t("zfs.pages.settings.compression")}
        </h3>
        <ChoiceCards
          aria-labelledby={compressionId}
          value={compression}
          onValueChange={(value) => {
            if (readOnly) {
              return;
            }
            form.edit({
              compression:
                value === "lz4" ? "lz4" : value === "off" ? "off" : "keep",
            });
            setSaved(false);
          }}
        >
          <ChoiceCard
            value="lz4"
            title={t("zfs.pages.settings.on")}
            term={t("zfs.pages.settings.onTerm")}
            recommended={t("zfs.pages.settings.recommended")}
            line={t("zfs.volumes.settings.onLine")}
            unavailable={locked(compression === "lz4")}
          />
          <ChoiceCard
            value="off"
            title={t("zfs.pages.settings.off")}
            line={t("zfs.volumes.settings.offLine")}
            unavailable={locked(compression === "off")}
          />
          {otherKind ? (
            <ChoiceCard
              value="keep"
              title={t("zfs.pages.settings.keep", {
                value: row.compression ?? "",
              })}
              line={t("zfs.volumes.settings.keepLine")}
              unavailable={locked(compression === "keep")}
            />
          ) : null}
        </ChoiceCards>
        <p className="max-w-prose text-sm text-muted-foreground">
          {t("zfs.volumes.settings.compressionHint")}
        </p>
      </div>
      {changed ? (
        <InlineAlert tone="neutral" title={t("zfs.volumes.settings.changed")} />
      ) : null}
      {error === null ? null : (
        <InlineAlert tone="critical" title={t("zfs.volumes.settings.failed")}>
          {isRpcError(error) ? (
            <ServerMessage label={t("app.serverMessage")}>
              {error.message}
            </ServerMessage>
          ) : null}
        </InlineAlert>
      )}
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant={dirty ? "primary" : "neutral"}
            loading={saving}
            disabled={readOnly || !dirty}
            focusableWhenDisabled
            aria-describedby={dirty || readOnly ? undefined : noChangesId}
            onClick={() => void save()}
          >
            {saving ? t("zfsFsSettings.saving") : t("zfsFsSettings.save")}
          </Button>
          <Button
            variant="neutral"
            disabled={readOnly || !dirty || saving}
            focusableWhenDisabled
            aria-describedby={dirty || readOnly ? undefined : noChangesId}
            onClick={discard}
          >
            {t("common.discard")}
          </Button>
          {dirty || readOnly ? null : (
            <span id={noChangesId} className="text-sm text-muted-foreground">
              {t("common.noChanges")}
            </span>
          )}
        </div>
        <p role="status" className="text-sm empty:hidden">
          {saved ? t("zfs.volumes.settings.saved") : ""}
        </p>
      </div>
    </PageSection>
  );
}
