// SPDX-License-Identifier: GPL-3.0-or-later
// A private key to import (docs/design/redesign-system.md 7, UI-6): pasted into a masked field, or read
// from a file. The key is never shown: the field masks it until the reader asks to see it, and a key
// from a file shows only the file's name. The text goes to the dialog's state through `onChange` and
// nowhere else; it is gone when the dialog closes. A password field drops the line breaks of pasted
// text; the dialog's request puts them back (certificateModel.restorePemLines).
import { Button, SecretField } from "@atrium-ui/react-ui-components";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { PemFileButton } from "./PemFileButton.tsx";

export function PrivateKeyField({
  label,
  what,
  hint,
  error,
  revealLabel,
  disabled,
  onChange,
  onFileRefused,
}: {
  label: string;
  /** What the file holds, for the file button's name: "private key". */
  what: string;
  hint: string;
  error: string | undefined;
  revealLabel: string;
  disabled: boolean;
  onChange: (text: string) => void;
  onFileRefused: (message: string) => void;
}) {
  const { t } = useTranslation();
  const [file, setFile] = useState<string | null>(null);
  return (
    <div className="flex min-w-0 flex-col gap-2">
      {file === null ? (
        <SecretField
          label={label}
          hint={hint}
          hintKind="rule"
          error={error}
          revealLabel={revealLabel}
          disabled={disabled}
          autoComplete="off"
          onChange={(event) => onChange(event.target.value)}
        />
      ) : (
        <div className="flex min-w-0 flex-col gap-1.5">
          <span className="text-base font-medium">{label}</span>
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="[overflow-wrap:anywhere] text-foreground">
              {t("system.certificates.import.fromFile", { name: file })}
            </span>
            <Button
              type="button"
              variant="neutral"
              size="sm"
              disabled={disabled}
              onClick={() => {
                setFile(null);
                onChange("");
              }}
            >
              {t("system.certificates.import.clearFile")}
            </Button>
          </p>
          {error === undefined ? null : (
            <p className="text-sm text-critical-label">{error}</p>
          )}
        </div>
      )}
      <div>
        <PemFileButton
          what={what}
          accept=".pem,.key,application/x-pem-file"
          disabled={disabled}
          onText={(text, name) => {
            setFile(name);
            onChange(text);
          }}
          onRefused={onFileRefused}
        />
      </div>
    </div>
  );
}
