// SPDX-License-Identifier: GPL-3.0-or-later
// "Choose a file…" for a certificate or a key (docs/design/redesign-system.md 7): the browser's own
// file picker, read here as text and handed to the dialog. Nothing is uploaded and nothing is kept:
// the text goes into the dialog's state only. A file over 64 KiB (the contract's limit for a PEM
// text) is refused before it is read.
import { Button } from "@atrium-ui/react-ui-components";
import { useRef } from "react";
import { useTranslation } from "react-i18next";

const MAX_BYTES = 65_536;

export function PemFileButton({
  what,
  accept,
  disabled = false,
  onText,
  onRefused,
}: {
  /** What the file holds, for the button's name: "certificate", "private key". */
  what: string;
  /** The file types offered first: ".pem,.crt". */
  accept: string;
  disabled?: boolean;
  /** The file's text and its name. */
  onText: (text: string, name: string) => void;
  /** Why the file was not read, as a sentence. */
  onRefused: (message: string) => void;
}) {
  const { t } = useTranslation();
  const inputRef = useRef<HTMLInputElement>(null);
  const label = t("system.certificates.file.chooseNamed", { what });
  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        aria-label={t("system.certificates.file.input", { what })}
        // The button below is the control; this input is only the browser's picker behind it.
        aria-hidden="true"
        tabIndex={-1}
        className="sr-only"
        onChange={(event) => {
          const file = event.target.files?.[0];
          // Cleared at once, so the same file can be chosen again and no reference stays.
          event.target.value = "";
          if (file === undefined) {
            return;
          }
          if (file.size > MAX_BYTES) {
            onRefused(
              t("system.certificates.file.tooLarge", { name: file.name }),
            );
            return;
          }
          file.text().then(
            (text) => onText(text, file.name),
            () =>
              onRefused(
                t("system.certificates.file.unreadable", { name: file.name }),
              ),
          );
        }}
      />
      <Button
        type="button"
        variant="neutral"
        size="sm"
        disabled={disabled}
        aria-label={label}
        onClick={() => inputRef.current?.click()}
      >
        {t("system.certificates.file.choose")}
      </Button>
    </>
  );
}
