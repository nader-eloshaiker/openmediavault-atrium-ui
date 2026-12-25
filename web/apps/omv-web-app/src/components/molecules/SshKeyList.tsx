// SPDX-License-Identifier: GPL-3.0-or-later
// The account's SSH keys, read-only in Phase 3 (phase 3 design 5.5): each by its comment, or "Key n",
// with the key shortened in the middle, a toggle to show all of it, and a copy button that copies the
// key exactly as stored. Every part of a key is rendered as text (UI-2). The same row is a person's key
// on their page (slice 20), with its Remove button in `action`; on the account page an administrator
// with no key is pointed to their own person page, where keys are added (`add`).
import {
  CopyButton,
  Disclosure,
  DisclosurePanel,
  DisclosureTrigger,
} from "@atrium-ui/react-ui-components";
import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { parseSshKey, shortKey } from "../../account/account.ts";

export function SshKey({
  text,
  n,
  note,
  action,
}: {
  text: string;
  n: number;
  /** A word beside the name, such as "Added, not saved yet". */
  note?: ReactNode;
  /** A control after Copy, such as Remove. */
  action?: ReactNode;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const key = parseSshKey(text);
  const name = key.comment ?? t("account.keyN", { n });
  return (
    <li className="flex flex-col gap-1 border-t border-border py-3 first:border-t-0 first:pt-0">
      <p className="flex flex-wrap items-baseline gap-x-3">
        <span dir="auto" className="font-medium break-words">
          {name}
        </span>
        {note === undefined ? null : (
          <span className="text-sm text-muted-foreground">{note}</span>
        )}
      </p>
      <p className="font-mono text-sm text-muted-foreground [overflow-wrap:anywhere]">
        {shortKey(key.body)}
      </p>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <Disclosure open={open} onOpenChange={setOpen}>
          <DisclosureTrigger variant="inline">
            {open ? t("account.hideKey") : t("account.showKey")}
          </DisclosureTrigger>
          <DisclosurePanel>
            <p className="font-mono text-sm break-all whitespace-pre-wrap">
              {text}
            </p>
          </DisclosurePanel>
        </Disclosure>
        <CopyButton
          text={text}
          size="sm"
          label={`${t("account.copyKey")}: ${name}`}
          copiedLabel={t("common.copied")}
          selectedLabel={t("common.copySelected")}
        >
          {t("account.copyKey")}
        </CopyButton>
        {action}
      </div>
    </li>
  );
}

export function SshKeyList({
  keys,
  add,
}: {
  keys: readonly string[];
  /**
   * For an administrator: the way to the page where keys are added, or null when there is none (the
   * built-in admin account); left out, the line says who adds them.
   */
  add?: ReactNode;
}) {
  const { t } = useTranslation();
  if (keys.length === 0) {
    return (
      <div className="flex flex-col gap-1">
        <p>{t("account.noKeys")}</p>
        <p className="text-muted-foreground">
          {add === undefined ? t("account.noKeysUser") : add}
        </p>
      </div>
    );
  }
  return (
    <ul className="flex flex-col">
      {keys.map((text, i) => (
        <SshKey key={`${String(i)}-${text}`} text={text} n={i + 1} />
      ))}
    </ul>
  );
}
