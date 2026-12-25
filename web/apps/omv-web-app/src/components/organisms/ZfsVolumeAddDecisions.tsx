// SPDX-License-Identifier: GPL-3.0-or-later
// Create a volume as one short form (slice 23): what it is called, how large it is (whole MiB, GiB or
// TiB), and whether its space is set aside on the pool now (full) or taken as data is written (thin).
// The rail draws the pool's space with the new volume as a dashed part, and says what pressing the
// button does. Nothing is erased, so there is no typed confirmation. The press reads the pool's list
// again and checks the name is still free (the plugin does not), makes the volume, reads again to see
// it listed, then opens its page. A volume marks configuration changes pending (read from the source):
// the shell's banner offers to apply them.
import { ZfsAddObjectRequestSchema } from "@atrium-ui/react-api-omv/forms";
import type { ZfsObject } from "@atrium-ui/react-api-omv/generated";
import { isRpcError } from "@atrium-ui/react-api-omv/transport";
import {
  ActionBar,
  ChoiceCard,
  ChoiceCards,
  ConsequenceList,
  ErrorSummary,
  Field,
  FieldControl,
  FieldError,
  FieldHint,
  FieldLabel,
  FieldRule,
  FormLayout,
  FormReviewSheet,
  FormSection,
  InlineAlert,
  ServerMessage,
  SizeField,
  useFormLayoutWide,
} from "@atrium-ui/react-ui-components";
import { useStore } from "@tanstack/react-form";
import { useNavigate } from "@tanstack/react-router";
import { useId, useRef, useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import { formatBytes } from "../../format/format.ts";
import { contractAccepts } from "../../forms/contractRefuses.ts";
import { useAtriumForm } from "../../forms/useAtriumForm.ts";
import { useSystemInformation } from "../../hooks/useSystemInformation.ts";
import { useZfsApi } from "../../hooks/useZfsApi.ts";
import { useZfsFormWords } from "../../hooks/useZfsFormWords.tsx";
import type { PoolView } from "../../hooks/useZfsView.ts";
import { findFs } from "../../zfs/zfsModel.ts";
import { poolSpace } from "../../zfs/zfsPages.ts";
import {
  volumeNameProblem,
  volumeSizeBytes,
  volumeSizeValue,
  type VolumeUnit,
} from "../../zfs/zfsVolumes.ts";
import { IdentifierText } from "../atoms/IdentifierText.tsx";
import { StrongText } from "../atoms/StrongText.tsx";
import { PoolSpaceBar } from "../molecules/PoolSpaceBar.tsx";

const SHORTCUT = { apple: "⌘ Enter", other: "Ctrl Enter" } as const;

type Space = "thin" | "full";

interface VolumeForm {
  name: string;
  amount: string;
  unit: VolumeUnit;
  space: Space;
}

const BLANK: VolumeForm = { name: "", amount: "", unit: "G", space: "thin" };

export function ZfsVolumeAddDecisions({
  view,
  rows,
  onRead,
}: {
  view: PoolView;
  rows: readonly ZfsObject[];
  onRead: () => Promise<unknown>;
}) {
  const { t } = useTranslation();
  const words = useZfsFormWords();
  const zfsApi = useZfsApi();
  const info = useSystemInformation();
  const navigate = useNavigate();
  const pool = view.row.path;
  const space = poolSpace(rows, view.row);
  const free = space?.free ?? view.root?.available ?? 0;
  const volumeSchema = ZfsAddObjectRequestSchema.options[1].entries;
  // The form on the form layer (docs/design/forms.md): the volume model's rules give the words, in
  // their order; the contract's schema for a volume's Zfs.addObject is the floor under them.
  const fields = useAtriumForm<VolumeForm>({
    defaultValues: BLANK,
    validate: (draft) => {
      const nameProblem =
        draft.name === "" ? "empty" : volumeNameProblem(draft.name, rows, pool);
      const value = volumeSizeValue(draft);
      const bytes = volumeSizeBytes(draft);
      return {
        name:
          nameProblem !== null
            ? t(`zfs.volumes.name.${nameProblem}`, {
                name: draft.name,
                pool,
              })
            : contractAccepts(volumeSchema.name, draft.name)
              ? undefined
              : t("forms.refused"),
        amount:
          value === null || bytes === null
            ? t("zfs.volumes.size.invalid")
            : draft.space === "full" && bytes > free
              ? t("zfs.volumes.size.tooLarge", { free: formatBytes(free) })
              : contractAccepts(volumeSchema.size, value)
                ? undefined
                : t("forms.refused"),
      };
    },
  });
  const form = fields.values;
  const attempt = useStore(fields.api.store, (s) => s.submissionAttempts);
  const [review, setReview] = useState(false);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [notListed, setNotListed] = useState(false);
  const layoutRef = useRef<HTMLDivElement>(null);
  const wide = useFormLayoutWide(layoutRef);
  const nameRef = useRef<HTMLInputElement>(null);
  const amountRef = useRef<HTMLInputElement>(null);
  const railHeadingId = useId();

  const bytes = volumeSizeBytes(form) ?? 0;
  const path = `${pool}/${form.name}`;
  const problems = fields.tried
    ? (["name", "amount"] as const).flatMap((field) => {
        const message = fields.problems[field];
        return message === undefined ? [] : [{ id: field, message }];
      })
    : [];
  const nameProblem = fields.tried ? fields.problems.name : undefined;
  const amountProblem = fields.tried ? fields.problems.amount : undefined;
  const primary = t("zfs.volumes.add.confirm");
  const shownName = form.name === "" ? t("zfs.volumes.add.newVolume") : path;
  const sizeText = bytes > 0 ? formatBytes(bytes) : t("zfs.volumes.add.noSize");
  const items = [
    {
      id: "made",
      words: t("zfs.volumes.add.madePlain", {
        volume: shownName,
        size: sizeText,
      }),
      content: (
        <Trans
          i18nKey="zfs.volumes.add.made"
          values={{ size: sizeText }}
          components={{ volume: <StrongText value={shownName} /> }}
        />
      ),
    },
    {
      id: "space",
      words: t(`zfs.volumes.add.space.${form.space}`, {
        size: sizeText,
        pool,
      }),
    },
    ...(form.space === "thin" && bytes > free
      ? [
          {
            id: "overcommit",
            tone: "warning" as const,
            words: t("zfs.volumes.add.overcommit", {
              pool,
              free: formatBytes(free),
            }),
          },
        ]
      : []),
    {
      id: "device",
      words: t("zfs.volumes.add.device", { device: `/dev/zvol/${path}` }),
    },
    {
      id: "pending",
      words: t("zfs.volumes.add.pending", { primary }),
    },
  ];

  const press = async () => {
    if (running) {
      return;
    }
    const value = volumeSizeValue(form);
    if (!fields.valid || value === null) {
      fields.attempt();
      return;
    }
    setReview(false);
    setRunning(true);
    setError(null);
    setNotListed(false);
    try {
      // The plugin answers a taken name as if it made it, so the name is checked again first.
      const before = await zfsApi.list();
      if (volumeNameProblem(form.name, before, pool) !== null) {
        await onRead();
        fields.attempt();
        return;
      }
      await zfsApi.addVolume({
        type: "volume",
        path: pool,
        name: form.name,
        size: value,
        thinvol: form.space === "thin",
      });
      const after = await zfsApi.list();
      void info.refetch();
      await onRead();
      if (findFs(after, path) === undefined) {
        setNotListed(true);
        return;
      }
      void navigate({
        to: "/storage/zfs/volumes/$",
        params: { _splat: path },
      });
    } catch (cause) {
      setError(cause);
    } finally {
      setRunning(false);
    }
  };

  const goTo = (id: string) => {
    const input = id === "amount" ? amountRef.current : nameRef.current;
    input?.focus();
    input?.scrollIntoView?.({ block: "nearest" });
  };

  const errorSummary = (
    <ErrorSummary
      title={t("addStorage.problems", { count: problems.length })}
      problems={problems}
      attempt={problems.length > 0 ? attempt : 0}
      onGo={goTo}
    />
  );

  const outcome =
    error !== null ? (
      <InlineAlert tone="critical" title={t("zfs.volumes.add.failed")}>
        {isRpcError(error) ? (
          <ServerMessage label={t("app.serverMessage")}>
            {error.message}
          </ServerMessage>
        ) : null}
      </InlineAlert>
    ) : notListed ? (
      <InlineAlert
        tone="neutral"
        icon="warning"
        title={t("zfs.volumes.add.notListed")}
      />
    ) : null;
  const questions = (
    <div className="flex flex-col">
      {wide ? null : outcome}
      <a
        href={`#${railHeadingId}`}
        className="sr-only rounded-control focus:not-sr-only focus:mb-4 focus:self-start focus:px-2 focus:py-1 focus:underline"
      >
        {t("addStorage.skipToSummary")}
      </a>
      {wide ? null : errorSummary}
      <FormSection question={t("zfs.volumes.add.question.name")}>
        <Field
          invalid={nameProblem === undefined ? undefined : true}
          className="max-w-[40rem]"
        >
          <FieldLabel>{t("zfs.volumes.add.name")}</FieldLabel>
          <FieldControl
            ref={nameRef}
            width="name"
            className="font-mono"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            placeholder={t("zfs.volumes.add.namePlaceholder")}
            value={form.name}
            disabled={running}
            onChange={(event) => fields.edit({ name: event.target.value })}
          />
          {nameProblem ? (
            <FieldError key={attempt} match>
              {nameProblem}
            </FieldError>
          ) : form.name === "" ? (
            <FieldRule>{t("zfsFsAdd.nameRule")}</FieldRule>
          ) : (
            <FieldHint kind="must-see" aria-live="polite">
              <Trans
                i18nKey="zfs.volumes.add.deviceHint"
                components={{
                  device: <IdentifierText value={`/dev/zvol/${path}`} />,
                }}
              />
            </FieldHint>
          )}
        </Field>
      </FormSection>

      <FormSection question={t("zfs.volumes.add.question.size")}>
        <div className="max-w-[22rem]">
          <SizeField
            label={t("zfs.volumes.add.size")}
            hint={t("zfs.volumes.add.sizeHint", { free: formatBytes(free) })}
            inputRef={amountRef}
            value={form.amount}
            onValueChange={(amount) => fields.edit({ amount })}
            unit={form.unit}
            units={[
              { value: "M", label: t("zfs.volumes.size.mib") },
              { value: "G", label: t("format.gib") },
              { value: "T", label: t("format.tib") },
            ]}
            onUnitChange={(unit) =>
              fields.edit({
                unit: unit === "T" ? "T" : unit === "M" ? "M" : "G",
              })
            }
            unitLabel={t("zfs.volumes.size.unit")}
            error={amountProblem}
            disabled={running}
          />
        </div>
      </FormSection>

      <FormSection question={t("zfs.volumes.add.question.space")}>
        <ChoiceCards<Space>
          width="column"
          aria-label={t("zfs.volumes.add.spaceLabel")}
          value={form.space}
          onValueChange={(next) => fields.edit({ space: next })}
        >
          <ChoiceCard
            value="thin"
            title={t("zfs.volumes.thin.thin")}
            line={t("zfs.volumes.add.thinLine")}
            recommended={t("addStorage.recommended")}
          />
          <ChoiceCard
            value="full"
            title={t("zfs.volumes.thin.full")}
            line={t("zfs.volumes.add.fullLine")}
          />
        </ChoiceCards>
      </FormSection>
    </div>
  );

  const picture =
    space === null ? null : (
      <div className="py-1">
        <p className="mb-2.5 text-sm text-muted-foreground">
          <Trans
            i18nKey="zfsFsAdd.space.caption"
            values={{ size: formatBytes(space.total) }}
            components={{ pool: <StrongText value={pool} /> }}
          />
        </p>
        <PoolSpaceBar
          total={space.total}
          parts={space.parts}
          ownFolder={space.own}
          size="rail"
          format={formatBytes}
          words={{
            ...words.spaceWords(),
            planned: (name, size) => (
              <Trans
                i18nKey={`zfs.volumes.add.planned.${form.space}`}
                values={{ size }}
                components={{ name: <StrongText value={name} /> }}
              />
            ),
          }}
          planned={{
            name: form.name === "" ? t("zfs.volumes.add.newVolume") : form.name,
            limit: bytes > 0 ? bytes : null,
          }}
        />
      </div>
    );
  const summary = (
    <ConsequenceList aria-label={t("addStorage.summaryLabel")} items={items} />
  );
  const cancel = () => {
    void navigate({ to: "/storage/zfs/pools/$pool", params: { pool } });
  };
  const actionBar = (placement: "rail" | "bar") => (
    <ActionBar
      placement={placement}
      primaryLabel={running ? t("zfs.volumes.add.running") : primary}
      onPrimary={() => void press()}
      pending={running}
      cancelLabel={t("addStorage.cancel")}
      onCancel={cancel}
      shortcut={SHORTCUT}
      summary={placement === "bar" ? items[0]?.words : undefined}
      reviewLabel={placement === "bar" ? t("addStorage.review") : undefined}
      onReview={placement === "bar" ? () => setReview(true) : undefined}
    />
  );

  const rail = (
    <>
      {picture}
      {wide ? errorSummary : null}
      <h2
        id={railHeadingId}
        tabIndex={-1}
        className="text-section text-foreground outline-hidden"
      >
        {t("addStorage.whatThisDoes")}
      </h2>
      {summary}
      {outcome}
      {wide ? actionBar("rail") : null}
    </>
  );

  return (
    <>
      <FormLayout
        ref={layoutRef}
        wide={wide}
        busy={running}
        railLabel={t("addStorage.whatThisDoes")}
        questions={questions}
        rail={rail}
        bar={actionBar("bar")}
      />
      <FormReviewSheet
        open={review}
        onOpenChange={setReview}
        title={t("addStorage.whatThisDoes")}
      >
        {picture}
        {summary}
        <ActionBar
          primaryLabel={primary}
          onPrimary={() => void press()}
          cancelLabel={t("addStorage.cancel")}
          onCancel={() => setReview(false)}
        />
      </FormReviewSheet>
    </>
  );
}
