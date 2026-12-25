// SPDX-License-Identifier: GPL-3.0-or-later
// "SSH keys" on a person's page (slice 20; phase 5 users design P14's alternative): each key the page
// shows, by its comment or "Key n", with Copy and Remove; "Add an SSH key…" opens a dialog that takes
// one pasted public key, checked here (users/sshKeys.ts) before it joins the list. Adding and removing
// are changes of the page's draft: the one save bar saves them with the account's setUser, and SSH is
// then pending (OMV marks it on every change of a person). A key added and not saved says so. Every
// part of a key is text (UI-2). Keys are public: nothing here is secret. The dialog's one field is held
// by the form layer (forms.md): sshKeys' rules for their words, the contract's UserMgmt.setUser schema
// for a key under them, shown once Add is pressed.
import { UserMgmtSetUserRequestSchema } from "@atrium-ui/react-api-omv/forms";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  PageSection,
  TextareaField,
} from "@atrium-ui/react-ui-components";
import { KeyRound, Plus } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { parseSshKey } from "../../account/account.ts";
import { isolateName } from "../../format/isolate.ts";
import { contractAccepts } from "../../forms/contractRefuses.ts";
import { useAtriumForm } from "../../forms/useAtriumForm.ts";
import { keyProblem, storedKeyOf } from "../../users/sshKeys.ts";
import { SshKey } from "../molecules/SshKeyList.tsx";

export function PersonSshKeysSection({
  id,
  name,
  keys,
  stored,
  onChange,
  saving,
}: {
  id: string;
  name: string;
  /** The keys as the page shows them (the draft over what is stored). */
  keys: readonly string[];
  /** The keys as stored, so a key added here says it is not saved yet. */
  stored: readonly string[];
  onChange: (keys: string[]) => void;
  saving: boolean;
}) {
  const { t } = useTranslation();
  const [adding, setAdding] = useState(false);
  const shown = isolateName(name);
  return (
    <PageSection
      id={id}
      heading={t("personKeys.title")}
      icon={<KeyRound />}
      lead={t("personKeys.lead", { name: shown })}
    >
      <div className="flex max-w-3xl flex-col gap-group">
        {keys.length === 0 ? (
          <p>{t("personKeys.none", { name: shown })}</p>
        ) : (
          <ul
            aria-label={t("personKeys.list", { name: shown })}
            className="flex flex-col"
          >
            {keys.map((text, i) => {
              const keyName =
                parseSshKey(text).comment ?? t("account.keyN", { n: i + 1 });
              return (
                <SshKey
                  key={text}
                  text={text}
                  n={i + 1}
                  note={
                    stored.includes(text) ? undefined : t("personKeys.added")
                  }
                  action={
                    <Button
                      variant="neutral"
                      size="sm"
                      disabled={saving}
                      focusableWhenDisabled
                      aria-label={t("personKeys.removeOne", { key: keyName })}
                      onClick={() => onChange(keys.filter((k) => k !== text))}
                    >
                      {t("personKeys.remove")}
                    </Button>
                  }
                />
              );
            })}
          </ul>
        )}
        <div>
          <Button
            variant="neutral"
            disabled={saving}
            focusableWhenDisabled
            onClick={() => setAdding(true)}
          >
            <Plus aria-hidden="true" />
            {t("personKeys.add")}
          </Button>
        </div>
      </div>
      <AddKeyDialog
        open={adding}
        name={name}
        keys={keys}
        onClose={() => setAdding(false)}
        onAdd={(key) => {
          onChange([...keys, key]);
          setAdding(false);
        }}
      />
    </PageSection>
  );
}

function AddKeyDialog({
  open,
  name,
  keys,
  onClose,
  onAdd,
}: {
  open: boolean;
  name: string;
  keys: readonly string[];
  onClose: () => void;
  onAdd: (key: string) => void;
}) {
  const { t } = useTranslation();
  const form = useAtriumForm<{ text: string }>({
    defaultValues: { text: "" },
    validate: ({ text }) => {
      const problem = keyProblem(text, keys);
      if (problem !== null) {
        return { text: t(`personKeys.problem.${problem}`) };
      }
      const key = storedKeyOf(text);
      return key !== null &&
        !contractAccepts(UserMgmtSetUserRequestSchema.entries.sshpubkeys, [key])
        ? { text: t("forms.refused") }
        : {};
    },
  });
  const text = form.values.text;
  const close = () => {
    form.discard();
    onClose();
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    form.attempt();
    const key = storedKeyOf(text);
    if (!form.valid || key === null) {
      return;
    }
    form.discard();
    onAdd(key);
  };
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          close();
        }
      }}
    >
      {open ? (
        <DialogContent className="w-[min(40rem,calc(100vw-2rem))]">
          <form noValidate onSubmit={submit} className="flex flex-col gap-5">
            <DialogHeader>
              <DialogTitle>
                {t("personKeys.dialog.title", { name: isolateName(name) })}
              </DialogTitle>
              <DialogDescription>
                {t("personKeys.dialog.text")}
              </DialogDescription>
            </DialogHeader>
            <TextareaField
              label={t("personKeys.dialog.key")}
              hint={t("personKeys.dialog.keyHint")}
              hintKind="rule"
              error={form.tried ? form.problems.text : undefined}
              mono
              rows={3}
              maxRows={8}
              autoComplete="off"
              spellCheck={false}
              value={text}
              onChange={(event) => form.edit({ text: event.target.value })}
            />
            <DialogFooter>
              <Button type="button" variant="neutral" onClick={close}>
                {t("personKeys.dialog.cancel")}
              </Button>
              <Button type="submit">{t("personKeys.dialog.add")}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      ) : null}
    </Dialog>
  );
}
