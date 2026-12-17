// SPDX-License-Identifier: GPL-3.0-or-later
// The NAS's SSH keys (docs/design/redesign-system.md 7), one row each: the tags (or the shortened
// public key for a key without tags), the public key shortened, what uses it, and "Not applied yet"
// for one made or imported this session. The whole row opens "Change the tags"; Copy copies the whole
// public key; Delete asks first, and is unavailable while something uses the key, with what uses it
// beside the name. The private half never reaches the page (OMV removes it from the list). Tags and
// keys are the server's text and are rendered as text (UI-2).
import type { SshCertificateListDataItem } from "@atrium-ui/react-api-omv/generated";
import {
  Button,
  CopyButton,
  List,
  ListRow,
  RowControl,
  RowIcon,
  RowLink,
} from "@atrium-ui/react-ui-components";
import { KeyRound } from "lucide-react";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import { shortKey, type sshUse } from "../../system/certificateModel.ts";

export interface SshKeyRow {
  key: SshCertificateListDataItem;
  /** The tags, or the shortened public key for a key without tags. */
  name: string;
  use: ReturnType<typeof sshUse>;
  notApplied: boolean;
}

export function NasSshKeysList({
  rows,
  onOpen,
  onDelete,
}: {
  rows: readonly SshKeyRow[];
  onOpen: (row: SshKeyRow) => void;
  onDelete: (row: SshKeyRow) => void;
}) {
  const { t } = useTranslation();
  return (
    <List aria-label={t("system.certificates.tab.ssh")} className="max-w-4xl">
      {rows.map((row) => (
        <KeyRow
          key={row.key.uuid}
          row={row}
          onOpen={() => onOpen(row)}
          onDelete={() => onDelete(row)}
        />
      ))}
    </List>
  );
}

function KeyRow({
  row,
  onOpen,
  onDelete,
}: {
  row: SshKeyRow;
  onOpen: () => void;
  onDelete: () => void;
}) {
  const { t } = useTranslation();
  const reasonId = useId();
  const { key, name, use, notApplied } = row;
  const short = shortKey(key.publickey);
  return (
    <ListRow className="flex-wrap gap-y-2">
      <RowIcon>
        <KeyRound />
      </RowIcon>
      <span className="flex min-w-0 flex-[1_1_16rem] flex-col gap-1">
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <RowLink
            render={<button type="button" onClick={onOpen} />}
            className="text-start"
          >
            <span dir="auto">{name}</span>
          </RowLink>
          {use === null ? null : (
            <span id={reasonId} className="text-sm text-muted-foreground">
              {use.kind === "jobs"
                ? t("system.certificates.ssh.usedJobs", { count: use.count })
                : t("system.certificates.ssh.usedOther")}
            </span>
          )}
        </span>
        {name === short ? null : (
          <span className="font-mono text-sm [overflow-wrap:anywhere] text-muted-foreground">
            {short}
          </span>
        )}
        {notApplied ? (
          <span className="text-sm font-semibold text-pending-label">
            {t("system.certificates.notApplied")}
          </span>
        ) : null}
      </span>
      <RowControl className="flex shrink-0 items-center gap-2">
        <CopyButton
          text={key.publickey}
          label={t("system.certificates.ssh.copy", { name })}
          copiedLabel={t("common.copied")}
          selectedLabel={t("common.copySelected")}
          size="icon-sm"
        />
        <Button
          variant="neutral"
          size="sm"
          disabled={use !== null}
          focusableWhenDisabled
          aria-describedby={use === null ? undefined : reasonId}
          aria-label={t("system.certificates.ssh.deleteNamed", { name })}
          onClick={onDelete}
        >
          {t("system.certificates.ssh.delete")}
        </Button>
      </RowControl>
    </ListRow>
  );
}
