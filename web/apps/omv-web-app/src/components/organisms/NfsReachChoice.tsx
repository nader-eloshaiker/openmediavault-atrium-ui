// SPDX-License-Identifier: GPL-3.0-or-later
// "Which computers?" for Linux sharing (redesign-shares 3.5, 4; services 0.4, 0.5; 7.4), one component
// for the add form and a new entry on a folder's page: three cards, "Computers on my home network
// (192.0.2.0/24)" (the NAS's own network, recommended; unavailable when this page cannot tell it),
// "One computer" with its field under the cards, and "Any computer" with 0.5's warning; then Read and
// change or Read only. Controlled: the caller holds the answer (nfsReach) and says what is wrong.
import {
  ChoiceCard,
  ChoiceCards,
  Field,
  FieldControl,
  FieldError,
  FieldHint,
  FieldLabel,
  FitHeight,
  SegmentedChoice,
} from "@atrium-ui/react-ui-components";
import { TriangleAlert } from "lucide-react";
import type { ReactElement, ReactNode, Ref } from "react";
import { Trans, useTranslation } from "react-i18next";
import type { AccessChoice } from "../../services/nfsModel.ts";
import type { NfsReach, NfsReachAnswer } from "../../sharedFolders/nfsReach.ts";
import { NfsReachGlyph } from "../molecules/NfsReachGlyph.tsx";

export function NfsReachChoice({
  value,
  onChange,
  homeNetwork,
  folder,
  error,
  errorKey,
  computerRef,
  fieldName,
  disabled = false,
}: {
  value: NfsReachAnswer;
  onChange: (patch: Partial<NfsReachAnswer>) => void;
  /** The NAS's own network, "192.0.2.0/24", or null when this page cannot tell (homeNetwork). */
  homeNetwork: string | null;
  /** The folder's name, as "Any computer"'s warning names it. */
  folder: ReactElement;
  /** What is wrong with who may connect: under the field for One computer, else under the cards. */
  error?: ReactNode;
  /** Changes with each press of the primary, so the same error is said again. */
  errorKey?: number;
  /** The computer's field, for the error summary to move focus to. */
  computerRef?: Ref<HTMLInputElement>;
  /** The computer's field as the page's error summary finds it (`data-field`). */
  fieldName?: string;
  /**
   * NFS is off (a switch only switches, owner 2026-12-24): the question in view, every part of it
   * disabled and in the disabled ink. The line that says why stands under the switch.
   */
  disabled?: boolean;
}) {
  const { t } = useTranslation();
  const hasError = error !== undefined && error !== null && error !== false;
  const accessOptions: { value: AccessChoice; label: string }[] = [
    { value: "rw", label: t("nfsReach.rw") },
    { value: "ro", label: t("nfsReach.ro") },
  ];

  return (
    <div
      // Disabled, the question is a disabled group: its words are part of an inactive control.
      role={disabled ? "group" : undefined}
      aria-disabled={disabled || undefined}
      className="flex min-w-0 flex-col gap-group"
    >
      <FitHeight contentClassName="flex flex-col gap-2">
        <p
          className={
            disabled
              ? "font-semibold text-subtle-foreground"
              : "font-semibold text-foreground"
          }
        >
          {t("nfsReach.question")}
        </p>
        <ChoiceCards<NfsReach>
          aria-label={t("nfsReach.cards")}
          disabled={disabled}
          value={value.reach}
          invalid={hasError && value.reach !== "one"}
          onValueChange={(reach) => {
            onChange({ reach });
          }}
        >
          <ChoiceCard
            value="home"
            title={
              homeNetwork === null
                ? t("nfsReach.homeNoNetwork")
                : t("nfsReach.home", { network: homeNetwork })
            }
            line={
              homeNetwork === null
                ? undefined
                : t("nfsReach.homeLine", { network: homeNetwork })
            }
            unavailable={
              homeNetwork === null ? t("nfsReach.homeUnknown") : undefined
            }
            recommended={
              homeNetwork === null ? undefined : t("nfsReach.recommended")
            }
            glyph={<NfsReachGlyph reach="home" />}
          />
          <ChoiceCard
            value="one"
            title={t("nfsReach.one")}
            line={t("nfsReach.oneLine")}
            glyph={<NfsReachGlyph reach="one" />}
          />
          <ChoiceCard
            value="any"
            title={t("nfsReach.any")}
            line={t("nfsReach.anyLine")}
            warning={
              value.reach === "any" && !disabled ? (
                <Trans
                  i18nKey="folderNfs.form.anyWarn"
                  components={{ folder }}
                />
              ) : undefined
            }
            glyph={<NfsReachGlyph reach="any" />}
          />
        </ChoiceCards>
        {value.reach === "one" ? (
          <Field invalid={hasError ? true : undefined} className="max-w-sm">
            <FieldLabel>{t("folderNfs.form.oneField")}</FieldLabel>
            <FieldControl
              ref={computerRef}
              disabled={disabled}
              data-field={fieldName}
              value={value.text}
              onValueChange={(text) => {
                onChange({ text });
              }}
              placeholder="192.0.2.10"
              dir="ltr"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              className="font-mono"
            />
            {hasError ? (
              <FieldError key={errorKey} match>
                {error}
              </FieldError>
            ) : (
              <FieldHint kind="must-see">
                {t("folderNfs.form.nameHint")}
              </FieldHint>
            )}
          </Field>
        ) : hasError ? (
          <p
            key={errorKey}
            className="flex items-start gap-2 text-sm text-critical-label"
          >
            <TriangleAlert
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0 text-critical-stroke"
            />
            <span>{error}</span>
          </p>
        ) : null}
      </FitHeight>
      <div className="flex flex-col gap-1.5">
        <span
          className={
            disabled
              ? "text-sm font-medium text-subtle-foreground"
              : "text-sm font-medium text-foreground"
          }
        >
          {t("nfsReach.access")}
        </span>
        <SegmentedChoice<AccessChoice>
          size="sm"
          disabled={disabled}
          aria-label={t("nfsReach.access")}
          options={accessOptions}
          value={value.access}
          onValueChange={(access) => {
            onChange({ access });
          }}
        />
        <span
          className={
            disabled
              ? "text-sm text-subtle-foreground"
              : "text-sm text-muted-foreground"
          }
        >
          {t("folderNfs.form.accessHint")}
        </span>
      </div>
    </div>
  );
}
