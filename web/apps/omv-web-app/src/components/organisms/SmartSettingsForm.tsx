// SPDX-License-Identifier: GPL-3.0-or-later
// Disk health > Settings, the form (phase 5 disks design 5.2, 5.3): edit, Save (Smart.setSettings with
// all five fields), then Apply in the pending band, which the transport's x-omv-dirty signal brings
// up. A refetch never overwrites unsaved edits; while clean, the form follows the server. A checkbox
// only switches (owner, 2026-12-24): the temperature under it stays in view, disabled while it is off,
// with one reason line under the checkbox; its number is kept and only sent while it is on.
import { SmartSetSettingsRequestSchema } from "@atrium-ui/react-api-omv/forms";
import type { SmartSettings } from "@atrium-ui/react-api-omv/generated";
import {
  getSmartGetSettingsQueryKey,
  useSmartSetSettings,
} from "@atrium-ui/react-api-omv/generated";
import { isRpcError } from "@atrium-ui/react-api-omv/transport";
import {
  Button,
  CheckboxField,
  Disclosure,
  DisclosurePanel,
  DisclosureTrigger,
  FitHeight,
  InlineAlert,
  NumberField,
  RadioGroupField,
  RadioOption,
  ServerMessage,
  SettingReason,
} from "@atrium-ui/react-ui-components";
import { useStore } from "@tanstack/react-form";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { ALERT_MARGIN } from "../../disks/diskWords.ts";
import {
  fromSettingsDraft,
  intervalIsOdd,
  isPowerMode,
  POWER_MODES,
  settingsDirty,
  settingsProblems,
  toSettingsDraft,
  type SettingsProblems,
  type SmartSettingsDraft,
} from "../../disks/smartSettingsForm.ts";
import { useFormat } from "../../format/useFormat.ts";
import { contractRefuses } from "../../forms/contractRefuses.ts";
import { useAtriumForm } from "../../forms/useAtriumForm.ts";
import { LeaveGuard } from "../molecules/LeaveGuard.tsx";

/** The typed numbers, each with the request field the contract checks it as. */
const NUMBER_FIELDS = {
  minutes: "interval",
  tempAt: "tempmax",
  tempDiffAt: "tempdiff",
} as const satisfies Record<keyof SettingsProblems, string>;

export function SmartSettingsForm({
  saved,
  pending,
}: {
  saved: SmartSettings;
  /** smartmontools has saved changes waiting to be applied. */
  pending: boolean;
}) {
  const { t } = useTranslation();
  const format = useFormat();
  const queryClient = useQueryClient();
  const save = useSmartSetSettings();
  // The draft on the form layer (docs/design/forms.md): smartSettingsForm's rules give the words, the
  // contract's schema for Smart.setSettings is the floor under them. A number's problem shows once the
  // reader leaves it or Save finds it, and hides while it is edited, as before.
  const form = useAtriumForm<SmartSettingsDraft>({
    defaultValues: toSettingsDraft(saved),
    isDirty: (draft) => settingsDirty(saved, draft),
    validate: (draft) => {
      const problems = settingsProblems(draft);
      const refused = contractRefuses(
        SmartSetSettingsRequestSchema,
        fromSettingsDraft(draft),
      );
      const word = (key: keyof SettingsProblems, range: string) =>
        problems[key]
          ? range
          : refused.has(NUMBER_FIELDS[key])
            ? t("forms.refused")
            : undefined;
      return {
        minutes: word("minutes", t("smart.settings.intervalRange")),
        tempAt: word("tempAt", t("smart.settings.tempRange")),
        tempDiffAt: word("tempDiffAt", t("smart.settings.tempRange")),
      };
    },
  });
  // Untouched, the form shows what the server holds (the odd interval's note says so).
  const touched = useStore(form.api.store, (s) => s.isTouched);
  const [savedNotice, setSavedNotice] = useState(false);
  const [wasPending, setWasPending] = useState(pending);
  const alertRef = useRef<HTMLDivElement>(null);
  const noChangesId = useId();

  if (pending !== wasPending) {
    setWasPending(pending);
    if (!pending) {
      setSavedNotice(false);
    }
  }

  const values = form.values;
  const dirty = form.dirty;
  const saving = save.isPending;
  const failure = save.error;

  useEffect(() => {
    if (failure) {
      alertRef.current?.focus();
    }
  }, [failure]);

  const edit = (change: Partial<SmartSettingsDraft>) => {
    form.edit(change);
    setSavedNotice(false);
  };
  /** Edited, a number's problem hides until it is left or Save finds it again. */
  const hide = (key: keyof SettingsProblems) =>
    form.api.setFieldMeta(key, (meta) => ({ ...meta, isBlurred: false }));
  const shownError = (key: keyof SettingsProblems) =>
    form.checked(key) ? form.problems[key] : undefined;

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!dirty || saving) {
      return;
    }
    const draft = values;
    if (!form.valid) {
      // Save shows the problems it found (not form.attempt(): an edit still hides its field's).
      for (const key of Object.keys(
        NUMBER_FIELDS,
      ) as (keyof SettingsProblems)[]) {
        if (form.problems[key] !== undefined) {
          form.blur(key);
        }
      }
      return;
    }
    save.reset();
    save.mutate(
      { data: fromSettingsDraft(draft) },
      {
        onSuccess: () => {
          void queryClient.invalidateQueries({
            queryKey: getSmartGetSettingsQueryKey(),
          });
          form.discard();
          setSavedNotice(true);
        },
      },
    );
  };

  const discard = () => {
    form.discard();
    save.reset();
  };

  const check = (key: keyof SettingsProblems) => form.blur(key);

  const tempLimit = Number(values.tempAt.trim());
  const alert =
    Number.isInteger(tempLimit) && tempLimit > 0
      ? format.celsius(tempLimit + ALERT_MARGIN)
      : "";

  return (
    <form
      noValidate
      onSubmit={submit}
      aria-label={t("smart.tab.settings")}
      className="flex max-w-[40rem] flex-col gap-5"
    >
      <LeaveGuard when={dirty} />
      {failure ? (
        <InlineAlert
          ref={alertRef}
          tabIndex={-1}
          tone="critical"
          title={t("smart.settings.saveFailed")}
          className="outline-hidden"
        >
          {isRpcError(failure) ? (
            <ServerMessage label={t("app.serverMessage")}>
              {failure.message}
            </ServerMessage>
          ) : null}
        </InlineAlert>
      ) : null}

      <FitHeight contentClassName="flex flex-col gap-2">
        <CheckboxField
          label={t("smart.settings.watch")}
          hint={t("smart.settings.watchHint")}
          checked={values.enable}
          readOnly={saving}
          onCheckedChange={(enable: boolean) => edit({ enable })}
        />
        {values.enable ? null : (
          <p className="ps-6 text-sm">{t("smart.settings.watchOffWarn")}</p>
        )}
      </FitHeight>

      <NumberField
        label={t("smart.settings.interval")}
        unit={t("smart.settings.minutes")}
        hint={
          intervalIsOdd(saved.interval) && !touched
            ? `${t("smart.settings.intervalHint")} ${t("smart.settings.intervalOdd", { seconds: saved.interval })}`
            : t("smart.settings.intervalHint")
        }
        hintKind={
          intervalIsOdd(saved.interval) && !touched ? "must-see" : "note"
        }
        error={shownError("minutes")}
        value={values.minutes}
        readOnly={saving}
        onValueChange={(minutes) => {
          edit({ minutes });
          hide("minutes");
        }}
        onBlur={() => check("minutes")}
      />

      <RadioGroupField
        legend={t("smart.settings.asleep")}
        hint={t("smart.settings.asleepHint")}
        value={values.powermode}
        readOnly={saving}
        onValueChange={(mode) => {
          if (isPowerMode(mode)) {
            edit({ powermode: mode });
          }
        }}
      >
        {POWER_MODES.map((mode) => (
          <RadioOption
            key={mode}
            value={mode}
            label={t(`smart.settings.mode.${mode}`)}
          />
        ))}
      </RadioGroupField>

      <FitHeight contentClassName="flex flex-col gap-3">
        <CheckboxField
          label={t("smart.settings.tempWarn")}
          checked={values.tempWarn}
          readOnly={saving}
          onCheckedChange={(tempWarn: boolean) => {
            edit({ tempWarn });
            hide("tempAt");
          }}
        />
        {values.tempWarn ? null : (
          <SettingReason className="ps-6">
            {t("settings.dependentOff", {
              name: t("smart.settings.tempWarn"),
            })}
          </SettingReason>
        )}
        <NumberField
          className="ps-6"
          label={t("smart.settings.tempAt")}
          unit="°C"
          hint={t("smart.settings.tempHint", { alert })}
          hintKind="must-see"
          error={values.tempWarn ? shownError("tempAt") : undefined}
          value={values.tempAt}
          readOnly={saving}
          disabled={!values.tempWarn}
          onValueChange={(tempAt) => {
            edit({ tempAt });
            hide("tempAt");
          }}
          onBlur={() => check("tempAt")}
        />
      </FitHeight>

      <Disclosure defaultOpen={saved.tempdiff > 0}>
        <DisclosureTrigger>{t("smart.settings.more")}</DisclosureTrigger>
        <DisclosurePanel>
          <FitHeight contentClassName="flex flex-col gap-3">
            <CheckboxField
              label={t("smart.settings.tempDiff")}
              checked={values.tempDiffOn}
              readOnly={saving}
              onCheckedChange={(tempDiffOn: boolean) => {
                edit({ tempDiffOn });
                hide("tempDiffAt");
              }}
            />
            {values.tempDiffOn ? null : (
              <SettingReason className="ps-6">
                {t("settings.dependentOff", {
                  name: t("smart.settings.tempDiff"),
                })}
              </SettingReason>
            )}
            <NumberField
              className="ps-6"
              label={t("smart.settings.tempDiffAt")}
              unit="°C"
              hint={t("smart.settings.tempDiffHint")}
              error={values.tempDiffOn ? shownError("tempDiffAt") : undefined}
              value={values.tempDiffAt}
              readOnly={saving}
              disabled={!values.tempDiffOn}
              onValueChange={(tempDiffAt) => {
                edit({ tempDiffAt });
                hide("tempDiffAt");
              }}
              onBlur={() => check("tempDiffAt")}
            />
          </FitHeight>
        </DisclosurePanel>
      </Disclosure>

      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="submit"
            loading={saving}
            disabled={!dirty}
            focusableWhenDisabled
            aria-describedby={dirty ? undefined : noChangesId}
          >
            {saving ? t("common.saving") : t("common.save")}
          </Button>
          <Button
            type="button"
            variant="neutral"
            disabled={!dirty || saving}
            focusableWhenDisabled
            aria-describedby={dirty ? undefined : noChangesId}
            onClick={discard}
          >
            {t("common.discard")}
          </Button>
          {dirty ? null : (
            <span id={noChangesId} className="text-sm text-muted-foreground">
              {t("common.noChanges")}
            </span>
          )}
        </div>
        <p role="status" className="text-sm text-foreground empty:hidden">
          {savedNotice ? t("common.savedPending") : ""}
        </p>
      </div>
    </form>
  );
}
