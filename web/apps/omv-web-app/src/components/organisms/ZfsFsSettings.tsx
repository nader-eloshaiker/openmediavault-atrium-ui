// SPDX-License-Identifier: GPL-3.0-or-later
// A ZFS file system's settings (phase 5 ZFS design 4.4; redesign-zfs 5.3): its size limit and its
// compression, each asked as a question answered by choice cards, the size field under the "Up to" card
// while it is chosen (a card is a label, so no field sits inside one). A settings form by Phase 3's rules (read, edit, Save, the saved line, the pending mark). Save reads the
// file system again first (R4), refuses a limit below what it holds, and sends only what changed, each
// item marked modified (the plugin skips the others). The changes go to the band (0.9). Read-only
// while the pool is Unknown or cannot be used.
import { ZfsSetPropertiesRequestSchema } from "@atrium-ui/react-api-omv/forms";
import type { ZfsObject } from "@atrium-ui/react-api-omv/generated";
import { isRpcError } from "@atrium-ui/react-api-omv/transport";
import {
  Button,
  ChoiceCard,
  ChoiceCards,
  FitHeight,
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
import {
  compressionWord,
  findFs,
  limitFields,
  quotaBytes,
  quotaValue,
} from "../../zfs/zfsModel.ts";
import { recordSaved } from "../../zfs/zfsSession.ts";

type Compression = "lz4" | "off" | "keep";

const initialCompression = (row: ZfsObject): Compression => {
  const word = compressionWord(row.compression);
  return word === "off" ? "off" : word === "lz4" ? "lz4" : "keep";
};

interface SettingsDraft {
  limited: boolean;
  amount: string;
  unit: "G" | "T";
  compression: Compression;
}

const draftOf = (row: ZfsObject): SettingsDraft => ({
  limited: row.size !== null,
  ...limitFields(row.size),
  compression: initialCompression(row),
});

/** Whether the limit differs from the row as read. */
const limitChanged = (row: ZfsObject, draft: SettingsDraft): boolean => {
  const before = limitFields(row.size);
  return (
    draft.limited !== (row.size !== null) ||
    (draft.limited &&
      (before.amount !== draft.amount || before.unit !== draft.unit))
  );
};

export function ZfsFsSettings({
  id,
  pool,
  row,
  readOnly,
  onSaved,
}: {
  id: string;
  pool: string;
  row: ZfsObject;
  readOnly: boolean;
  onSaved: () => void;
}) {
  const { t } = useTranslation();
  const api = useZfsApi();
  const limitId = useId();
  const compressionId = useId();
  // The draft on the form layer (docs/design/forms.md): zfsModel's rule gives the amount's words, the
  // contract's schema for Zfs.setProperties is the floor under it. The amount's problem shows once Save
  // finds it and hides while the limit is edited, as before. What Save finds on the file system as it
  // is now (a limit below what it holds, a change made elsewhere) stays the page's own state.
  const form = useAtriumForm<SettingsDraft>({
    defaultValues: draftOf(row),
    isDirty: (draft) =>
      limitChanged(row, draft) || draft.compression !== initialCompression(row),
    validate: (draft) => {
      if (!draft.limited) {
        return {};
      }
      const value = quotaValue({ amount: draft.amount, unit: draft.unit });
      return {
        amount:
          value === null
            ? t("zfs.pages.settings.invalid")
            : contractAccepts(
                  ZfsSetPropertiesRequestSchema.options[0].entries.properties,
                  [{ property: "quota", value, modified: true }],
                )
              ? undefined
              : t("forms.refused"),
      };
    },
  });
  const { limited, amount, unit, compression } = form.values;
  const [problem, setProblem] = useState<"small" | "changed" | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState<false | "pending" | "nothing">(false);
  const [error, setError] = useState<unknown>(null);
  // A new read of the row resets the form, before it is painted (the form's store is not React state,
  // so it is not changed during render).
  const { discard: rest } = form;
  useLayoutEffect(() => {
    rest();
  }, [row.path, row.size, row.compression, rest]);
  /** Edited, the amount's problem hides until Save finds it again. */
  const hideAmount = () =>
    form.api.setFieldMeta("amount", (meta) => ({ ...meta, isBlurred: false }));
  const amountProblem = form.checked("amount")
    ? form.problems.amount
    : undefined;

  // What differs from the row as read: Save is offered only then, as on every settings form.
  const dirty = form.dirty;
  const noChangesId = useId();
  const discard = () => {
    form.discard();
    setProblem(null);
    setSaved(false);
    setError(null);
  };

  const otherKind =
    compressionWord(row.compression) === "other" ||
    compressionWord(row.compression) === "on";
  const save = async () => {
    if (saving || readOnly) {
      return;
    }
    setError(null);
    setSaved(false);
    const limit = limited ? { amount, unit } : null;
    const value = quotaValue(limit);
    if (value === null || form.problems.amount !== undefined) {
      setProblem(null);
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
        setProblem("changed");
        onSaved();
        return;
      }
      if (limit !== null && quotaBytes(limit.amount, limit.unit) < fresh.used) {
        setProblem("small");
        return;
      }
      const properties: (
        | { property: "quota"; value: string; modified: true }
        | { property: "compression"; value: "lz4" | "off"; modified: true }
      )[] = [];
      if (limitChanged(row, form.values)) {
        properties.push({ property: "quota", value, modified: true });
      }
      if (compression !== "keep" && compression !== initialCompression(row)) {
        properties.push({
          property: "compression",
          value: compression,
          modified: true,
        });
      }
      if (properties.length === 0) {
        setProblem(null);
        setSaved("nothing");
        return;
      }
      await api.setProperties({
        type: "Filesystem",
        name: row.path,
        properties,
      });
      recordSaved(row.path);
      setProblem(null);
      setSaved("pending");
      onSaved();
    } catch (cause) {
      setError(cause);
    } finally {
      setSaving(false);
    }
  };

  const limitError =
    amountProblem ??
    (problem === "small"
      ? t("zfsFsSettings.limitTooSmall", { used: formatBytes(row.used) })
      : undefined);

  // Read-only: each card that is not the current answer says why it cannot be chosen.
  const locked = (chosen: boolean) =>
    readOnly && !chosen ? t("zfsFsSettings.readOnly") : undefined;
  return (
    <PageSection
      id={id}
      heading={t("zfsFsSettings.title")}
      icon={<SlidersHorizontal />}
    >
      {readOnly ? (
        <p className="max-w-prose">{t("zfsFsSettings.readOnly")}</p>
      ) : null}
      <FitHeight
        className="max-w-2xl"
        contentClassName="flex flex-col gap-pair"
      >
        <h3 id={limitId} className="font-semibold text-foreground">
          {t("zfs.pages.settings.limit")}
        </h3>
        <ChoiceCards
          aria-labelledby={limitId}
          value={limited ? "upTo" : "none"}
          onValueChange={(value) => {
            if (readOnly) {
              return;
            }
            form.edit({ limited: value === "upTo" });
            hideAmount();
            setProblem(null);
            setSaved(false);
          }}
        >
          <ChoiceCard
            value="none"
            title={t("zfs.pages.settings.none")}
            line={t("zfs.pages.settings.noneLine", { pool })}
            unavailable={locked(!limited)}
          />
          <ChoiceCard
            value="upTo"
            title={t("zfs.pages.settings.upTo")}
            line={t("zfs.pages.settings.upToLine")}
            unavailable={locked(limited)}
          />
        </ChoiceCards>
        {limited ? (
          // Under its card, lined up with the card's title (redesign-zfs 10).
          <div className="max-w-[22rem] ps-[2.125rem]">
            <SizeField
              label={t("zfs.pages.settings.amount")}
              hint={t("zfs.pages.settings.amountHint", {
                used: formatBytes(row.used),
              })}
              hintKind="must-see"
              value={amount}
              onValueChange={(next) => {
                form.edit({ amount: next });
                hideAmount();
                setProblem(null);
                setSaved(false);
              }}
              unit={unit}
              units={[
                { value: "G", label: t("format.gib") },
                { value: "T", label: t("format.tib") },
              ]}
              onUnitChange={(next) =>
                form.edit({ unit: next === "T" ? "T" : "G" })
              }
              unitLabel={t("zfs.pages.settings.unit")}
              error={limitError}
              disabled={readOnly}
            />
          </div>
        ) : null}
        <p className="max-w-prose text-sm text-muted-foreground">
          {t("zfsFsSettings.limitHint")}
        </p>
      </FitHeight>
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
            line={t("zfs.pages.settings.onLine")}
            unavailable={locked(compression === "lz4")}
          />
          <ChoiceCard
            value="off"
            title={t("zfs.pages.settings.off")}
            line={t("zfs.pages.settings.offLine")}
            unavailable={locked(compression === "off")}
          />
          {otherKind ? (
            <ChoiceCard
              value="keep"
              title={t("zfs.pages.settings.keep", {
                value: row.compression ?? "",
              })}
              line={t("zfs.pages.settings.keepLine")}
              unavailable={locked(compression === "keep")}
            />
          ) : null}
        </ChoiceCards>
        <p className="max-w-prose text-sm text-muted-foreground">
          {t("zfsFsSettings.compressionHint")}
        </p>
      </div>
      {problem === "changed" ? (
        <InlineAlert tone="neutral" title={t("zfsFsSettings.changed")} />
      ) : null}
      {error === null ? null : (
        <InlineAlert tone="critical" title={t("zfsFsSettings.saveFailed")}>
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
          {saved === "pending"
            ? t("common.savedPending")
            : saved === "nothing"
              ? t("zfsFsSettings.nothingChanged")
              : ""}
        </p>
      </div>
    </PageSection>
  );
}
