// SPDX-License-Identifier: GPL-3.0-or-later
// "Offer a folder over rsync" and "Change how {{folder}} is offered" (phase 5 services design 10; 0.4,
// 0.8, 0.10, 0.11; P13), recomposed as docs/design/redesign-services.md 5 draws it. One dialog for
// both: the folder as choice cards with where it is kept (the first one chosen; fixed when changing),
// the name other computers use (the folder's own name when it fits, D8; fixed when changing), what
// they may do as two cards (read only by default), "Ask for a name and password" as a switch, on by
// default (turning it off is warned in view and makes who may connect one computer or one network),
// and who may connect as cards (RsyncWhoChoice), with "Any computer with the name and password" first
// and no "Any computer". What a choice means beyond its words is its heading's note. A switch only
// switches (owner, 2026-12-24): the name and password fields stay under the switch, disabled while it
// is off with one reason line under it, and the card that needs them stays, unavailable.
//
// Changing reads Rsyncd.getModule when the dialog opens. A module with more than one sign-in, or with
// values set in the classic interface that the contract cannot send back, opens read-only with the
// classic link: saving would need what this page never has (0.8, 0.10).
//
// Passwords (0.8, UI-6): the NAS never gives one back (the transport replaces each by whether it is
// set), so a save of a folder with a sign-in asks for it again. The password is held only in this
// dialog's state while typed and in the one request, and is cleared after every request, whatever it
// returned, and when the dialog closes. It is never in a toast, the address, storage or a log.
//
// Saving re-reads the folders and the modules (and the module, when changing) just before the write
// and checks 0.10 again, then Rsyncd.setModule (0.11). It goes to the band. The dialog writes when its
// button is pressed, never through the page's save bar, because it holds a password (0.8, UI-6).
//
// The choices are in the form layer (docs/design/forms.md); the password and its confirmation stay
// outside it (useSecretField). rsyncdModel's rules give the words, and the contract's schema for
// Rsyncd.setModule checks the name, the sign-in name and who may connect under them.
import { RsyncdSetModuleRequestSchema } from "@atrium-ui/react-api-omv/forms";
import {
  useRsyncdGetModule,
  type ConfiguredFilesystem,
  type RsyncdModule,
  type RsyncdModuleRow,
  type SharedFolder,
} from "@atrium-ui/react-api-omv/generated";
import { isRpcError } from "@atrium-ui/react-api-omv/transport";
import {
  Button,
  ChoiceCard,
  ChoiceCards,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  ExternalLink,
  FactList,
  FactListItem,
  FactListLabel,
  FactListValue,
  Field,
  FieldControl,
  FieldError,
  FieldHint,
  FieldLabel,
  HelpNote,
  HelpOwner,
  InlineAlert,
  NewPasswordFields,
  SecretField,
  ServerMessage,
  SettingReason,
  Skeleton,
  Switch,
  useToast,
} from "@atrium-ui/react-ui-components";
import { CircleAlert } from "lucide-react";
import { useId, useRef, useState, type ReactNode, type RefObject } from "react";
import { Trans, useTranslation } from "react-i18next";
import { inertBidi, isolateName } from "../../format/isolate.ts";
import { contractAccepts } from "../../forms/contractRefuses.ts";
import { useAtriumForm } from "../../forms/useAtriumForm.ts";
import { useSecretField } from "../../forms/useSecretField.ts";
import { useRsyncdApi } from "../../hooks/useRsyncdApi.ts";
import { CLASSIC } from "../../navigation/navigation.ts";
import {
  networkWarning,
  type ClientProblem,
} from "../../services/clientRules.ts";
import {
  changedModuleRequest,
  changeRefusal,
  defaultModuleName,
  hostsAllowOf,
  moduleChoicesOf,
  moduleMay,
  moduleProblems,
  moduleSignIn,
  moduleWho,
  newModuleChoices,
  newModuleRequest,
  offerableFolders,
  offerRefusal,
  readOnlyModule,
  rsyncAddress,
  withAsk,
  type ModuleChoices,
  type ModuleField,
  type ModuleFieldProblem,
  type ModuleMay,
  type ModuleRefusal,
} from "../../services/rsyncdModel.ts";
import {
  beginRsyncdAction,
  endRsyncdAction,
  recordModuleSaved,
} from "../../services/rsyncdSession.ts";
import { passwordProblem } from "../../users/addPersonFlow.ts";
import { FolderNameText } from "../atoms/FolderNameText.tsx";
import { FsNameSlot } from "../atoms/FsNameSlot.tsx";
import { IdentifierText } from "../atoms/IdentifierText.tsx";
import { RsyncWhoText } from "../molecules/RsyncWhoText.tsx";
import { ServiceSettingRow } from "../molecules/ServiceSettingRow.tsx";
import { RsyncWhoChoice } from "./RsyncWhoChoice.tsx";

export type ModuleDialogTarget =
  { kind: "new" } | { kind: "change"; row: RsyncdModuleRow };

export function RsyncModuleDialog({
  target,
  onClose,
  folders,
  modules,
  hostname,
  port,
  serverOff,
  finalFocus,
  fsOf,
}: {
  /** What the dialog is open for; null when it is closed. */
  target: ModuleDialogTarget | null;
  onClose: () => void;
  /** Every shared folder, as the page read it. */
  folders: readonly SharedFolder[];
  /** Every module, as the page read it. */
  modules: readonly RsyncdModuleRow[];
  /** Where a folder is kept, for its card's line; undefined while not read. */
  fsOf: (folder: SharedFolder) => ConfiguredFilesystem | undefined;
  hostname: string | undefined;
  port: number | undefined;
  /** The rsync server is off: the dialog's last line says offering does not turn it on. */
  serverOff: boolean;
  /** Where focus goes when the dialog closes: the button that opened it. */
  finalFocus?: RefObject<HTMLElement | null>;
}) {
  const { t } = useTranslation();
  const open = target !== null;
  const change = target?.kind === "change" ? target.row : undefined;
  const read = useRsyncdGetModule(
    { uuid: change?.uuid ?? "" },
    {
      query: {
        enabled: change !== undefined,
        staleTime: 0,
        gcTime: 0,
        retry: false,
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
      },
    },
  );
  const folderName =
    change === undefined
      ? ""
      : (folders.find((f) => f.uuid === change.sharedfolderref)?.name ??
        change.sharedfoldername);

  let body: ReactNode;
  if (target === null) {
    body = null;
  } else if (target.kind === "new") {
    body = (
      <ModuleForm
        key="new"
        initial={newModuleChoices(offerableFolders(folders, modules)[0])}
        module={undefined}
        folderName=""
        folders={folders}
        modules={modules}
        hostname={hostname}
        port={port}
        serverOff={serverOff}
        onClose={onClose}
        fsOf={fsOf}
      />
    );
  } else if (read.data === undefined && read.isError) {
    body = (
      <>
        <InlineAlert tone="critical" title={t("module.loadFailed")}>
          {isRpcError(read.error) ? (
            <ServerMessage label={t("app.serverMessage")}>
              {read.error.message}
            </ServerMessage>
          ) : null}
        </InlineAlert>
        <DialogFooter>
          <DialogClose render={<Button variant="neutral" />}>
            {t("module.close")}
          </DialogClose>
          <Button variant="neutral" onClick={() => void read.refetch()}>
            {t("common.tryAgain")}
          </Button>
        </DialogFooter>
      </>
    );
  } else if (read.data === undefined) {
    body = (
      <div role="status" aria-busy="true" className="flex flex-col gap-3">
        <span className="sr-only">{t("module.loading")}</span>
        <Skeleton className="w-2/3" />
        <Skeleton className="w-1/2" />
        <Skeleton className="w-3/4" />
      </div>
    );
  } else {
    const readOnly = readOnlyModule(read.data);
    body =
      readOnly === null ? (
        <ModuleForm
          key={read.data.uuid}
          initial={moduleChoicesOf(read.data)}
          module={read.data}
          folderName={folderName}
          folders={folders}
          modules={modules}
          hostname={hostname}
          port={port}
          serverOff={serverOff}
          onClose={onClose}
          fsOf={fsOf}
        />
      ) : (
        <ReadOnlyModule
          module={read.data}
          folderName={folderName}
          hostname={hostname}
          port={port}
          reason={
            readOnly.kind === "manySignIns"
              ? t("module.many", { count: readOnly.count })
              : t("module.classicValues")
          }
        />
      );
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          onClose();
        }
      }}
      disablePointerDismissal
    >
      <DialogContent
        finalFocus={finalFocus}
        className="max-w-2xl"
        helpStartShown={change === undefined}
      >
        <DialogHeader>
          <DialogTitle className="[overflow-wrap:anywhere]">
            {change === undefined
              ? t("module.titleNew")
              : t("module.titleChange", { folder: isolateName(folderName) })}
          </DialogTitle>
        </DialogHeader>
        {body}
      </DialogContent>
    </Dialog>
  );
}

/** 10.2's read-only case: the fields as text, why, and the classic link. */
function ReadOnlyModule({
  module,
  folderName,
  hostname,
  port,
  reason,
}: {
  module: RsyncdModule;
  folderName: string;
  hostname: string | undefined;
  port: number | undefined;
  reason: string;
}) {
  const { t } = useTranslation();
  const signIn = moduleSignIn(module);
  return (
    <>
      <DialogDescription className="text-foreground">
        {reason}
      </DialogDescription>
      <FactList>
        <FactListItem>
          <FactListLabel>{t("module.folder")}</FactListLabel>
          <FactListValue>
            <FolderNameText value={folderName} />
          </FactListValue>
        </FactListItem>
        <FactListItem>
          <FactListLabel>{t("module.name")}</FactListLabel>
          <FactListValue>
            <IdentifierText
              value={inertBidi(
                hostname === undefined
                  ? module.name
                  : rsyncAddress(hostname, module.name, port),
              )}
            />
          </FactListValue>
        </FactListItem>
        <FactListItem>
          <FactListLabel>{t("module.may.label")}</FactListLabel>
          <FactListValue>{t(`rsyncd.may.${moduleMay(module)}`)}</FactListValue>
        </FactListItem>
        <FactListItem>
          <FactListLabel>{t("rsyncd.modules.col.signIn")}</FactListLabel>
          <FactListValue>
            {signIn.kind === "none" ? (
              t("rsyncd.signIn.none")
            ) : signIn.kind === "one" ? (
              <Trans
                i18nKey="rsyncd.signIn.one"
                components={{
                  name: <IdentifierText value={inertBidi(signIn.name)} />,
                }}
              />
            ) : (
              t("rsyncd.signIn.many", { count: signIn.count })
            )}
          </FactListValue>
        </FactListItem>
        <FactListItem>
          <FactListLabel>{t("module.who")}</FactListLabel>
          <FactListValue>
            <RsyncWhoText who={moduleWho(module)} />
          </FactListValue>
        </FactListItem>
      </FactList>
      <p>
        <ExternalLink
          href={CLASSIC.rsyncServerModules}
          newTabLabel={t("app.newTab")}
        >
          {t("classicTask.rsyncModule")}
        </ExternalLink>
      </p>
      <DialogFooter>
        <DialogClose render={<Button variant="neutral" />}>
          {t("module.close")}
        </DialogClose>
      </DialogFooter>
    </>
  );
}

/** A field's problem: rsyncdModel's, or the contract's refusal of a value its rules let through. */
type FieldProblem =
  ModuleFieldProblem | { field: ModuleField; kind: "refused" };

const MODULE_ENTRIES = RsyncdSetModuleRequestSchema.entries;
/** The sign-in's name, as the contract takes it inside `users`. */
const SIGN_IN_NAME = MODULE_ENTRIES.users.pipe[0].item.entries.name;

type Failure =
  | { kind: "server"; error: unknown }
  | { kind: "refused"; refusal: ModuleRefusal }
  | { kind: "running" }
  | { kind: "unread"; error: unknown };

/** How the password is asked: a new one typed twice, or the stored one typed again (0.8). */
type PasswordMode = "new" | "again";

function ModuleForm({
  initial,
  module,
  folderName: fixedFolderName,
  folders,
  modules,
  hostname,
  port,
  serverOff,
  onClose,
  fsOf,
}: {
  initial: ModuleChoices;
  /** The module as read when the dialog opened; undefined for a new one. */
  module: RsyncdModule | undefined;
  folderName: string;
  folders: readonly SharedFolder[];
  modules: readonly RsyncdModuleRow[];
  hostname: string | undefined;
  port: number | undefined;
  serverOff: boolean;
  onClose: () => void;
  fsOf: (folder: SharedFolder) => ConfiguredFilesystem | undefined;
}) {
  const { t, i18n } = useTranslation();
  const api = useRsyncdApi();
  const toast = useToast();
  const formId = useId();
  const folderHeadId = `${formId}-folder`;
  const mayHeadId = `${formId}-may`;
  const mayNoteId = `${formId}-may-note`;
  const askId = `${formId}-ask`;
  const isNew = module === undefined;
  const storedSignIn = module === undefined ? undefined : moduleSignIn(module);
  const passwordStored =
    storedSignIn?.kind === "one" && storedSignIn.passwordSet;
  const [nameTouched, setNameTouched] = useState(!isNew);
  const [passwordMode, setPasswordMode] = useState<PasswordMode>(
    passwordStored ? "again" : "new",
  );
  // The password, only while typed, outside the form's state: cleared after every request and when
  // the dialog closes. SecretField holds its own input: a new key gives an empty one after each request.
  const passwordField = useSecretField();
  const againField = useSecretField();
  const password = passwordField.value;
  const again = againField.value;
  // The password's problem shows from a press of the button until the password is cleared.
  const [passwordShown, setPasswordShown] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<Failure | null>(null);
  const firstRef = useRef<HTMLInputElement>(null);

  const clearPassword = () => {
    passwordField.clear();
    againField.clear();
    setPasswordShown(false);
  };

  // ---- The form (forms.md): rsyncdModel's rules, the contract's schema for Rsyncd.setModule under ----
  const form = useAtriumForm<ModuleChoices, FieldProblem>({
    defaultValues: initial,
    validate: (draft) => {
      const found = moduleProblems(draft, modules, module?.uuid);
      const first = (field: ModuleField) =>
        found.find((p) => p.field === field);
      const refused = (
        field: ModuleField,
        accepted: () => boolean,
      ): FieldProblem | undefined =>
        first(field) ?? (accepted() ? undefined : { field, kind: "refused" });
      return {
        folder: first("folder"),
        // The name is fixed when changing: only a new module sends the one typed.
        name: refused(
          "name",
          () => !isNew || contractAccepts(MODULE_ENTRIES.name, draft.name),
        ),
        signInName: refused(
          "signInName",
          () => !draft.ask || contractAccepts(SIGN_IN_NAME, draft.signInName),
        ),
        who: refused("who", () => {
          let hosts: string;
          try {
            hosts = hostsAllowOf(draft.who);
          } catch {
            // A value the rules did not pass is not sent (the rules' words cover it).
            return true;
          }
          return contractAccepts(MODULE_ENTRIES.hostsallow, hosts);
        }),
      };
    },
  });
  const choices = form.values;

  const folderOf = (uuid: string) => folders.find((f) => f.uuid === uuid);
  const folderName = isNew
    ? (folderOf(choices.folder)?.name ?? "")
    : fixedFolderName;
  const choosable = isNew ? offerableFolders(folders, modules) : [];
  const problemOf = (field: ModuleField): FieldProblem | undefined =>
    form.checked(field) ? form.problems[field] : undefined;
  const show = (field: ModuleField) => form.blur(field);

  const update = (next: ModuleChoices) => {
    setFailure(null);
    form.set(next);
  };

  const pwProblem = !choices.ask
    ? null
    : passwordMode === "new"
      ? passwordProblem(password, again)
      : password === ""
        ? ("empty" as const)
        : /[\r\n]/u.test(password)
          ? ("lineBreak" as const)
          : null;
  const pwMessage =
    passwordShown && pwProblem !== null
      ? pwProblem === "empty"
        ? t("module.passwordEmpty")
        : t(`password.${pwProblem}`)
      : undefined;

  const clientMessage = (problem: ClientProblem): string => {
    switch (problem.kind) {
      case "address":
        return t("module.client.address");
      case "network":
        return t("module.client.networkErr");
      case "prefix":
        return t("module.client.prefix");
      case "zero":
        return t("module.client.zero");
      case "start":
        return t("module.client.start", {
          value: problem.value,
          suggestion: problem.suggestion,
        });
      case "choose":
        return t("module.err.whoChoose");
    }
  };

  const fieldMessage = (problem: FieldProblem | undefined) => {
    if (problem === undefined) {
      return undefined;
    }
    if (problem.kind === "refused") {
      return t("forms.refused");
    }
    switch (problem.field) {
      case "folder":
        return t("module.err.folder");
      case "name":
        return problem.kind === "pattern"
          ? t("module.err.name")
          : t("module.err.nameTaken", { name: inertBidi(problem.name) });
      case "signInName":
        return t("module.err.signInName");
      case "who":
        return problem.kind === "required"
          ? t("module.err.whoRequired")
          : clientMessage(problem.problem);
    }
  };

  const submit = async () => {
    if (saving) {
      return;
    }
    form.attempt();
    setPasswordShown(true);
    if (!form.valid || pwProblem !== null) {
      return;
    }
    const folderUuid = choices.folder;
    if (!beginRsyncdAction(folderUuid, isNew ? "offer" : "change")) {
      setFailure({ kind: "running" });
      return;
    }
    setSaving(true);
    setFailure(null);
    // The request carries the typed password; this copy is the only one, and it is cleared below.
    const typed = choices.ask ? password : "";
    try {
      let modulesNow: RsyncdModuleRow[];
      let foldersNow: SharedFolder[];
      let moduleNow: RsyncdModule | undefined;
      try {
        [modulesNow, foldersNow, moduleNow] = await Promise.all([
          api.modules(),
          api.folders(),
          module === undefined
            ? Promise.resolve(undefined)
            : api.module(module.uuid),
        ]);
      } catch (error) {
        setFailure({ kind: "unread", error });
        return;
      }
      const refusal =
        module === undefined
          ? offerRefusal(folderUuid, foldersNow, modulesNow)
          : changeRefusal(module, moduleNow);
      if (refusal !== null) {
        setFailure({ kind: "refused", refusal });
        return;
      }
      const recheck = moduleProblems(choices, modulesNow, module?.uuid);
      if (recheck.length > 0) {
        return;
      }
      await api.setModule(
        module === undefined || moduleNow === undefined
          ? newModuleRequest(choices, typed)
          : changedModuleRequest(moduleNow, choices, typed),
      );
      recordModuleSaved(folderUuid);
      await api.modules().catch(() => undefined);
      toast.show({
        title: isNew
          ? t("module.saved", {
              folder: isolateName(folderName),
              name: isolateName(choices.name),
            })
          : t("module.savedChange", { folder: isolateName(folderName) }),
      });
      onClose();
    } catch (error) {
      setFailure({ kind: "server", error });
    } finally {
      clearPassword();
      setPasswordShown(false);
      setSaving(false);
      endRsyncdAction(folderUuid);
    }
  };

  const folderSlot = <FolderNameText value={folderName} />;
  const wide = networkWarning(choices.who);
  const numberFormat = new Intl.NumberFormat(i18n.language);
  const storedWho = module === undefined ? undefined : moduleWho(module);
  // A value none of the cards stands for: set in the classic interface, or any computer with no sign-in.
  const storedText =
    storedWho === undefined
      ? undefined
      : storedWho.kind === "classic"
        ? storedWho.value
        : storedWho.kind === "any"
          ? (module?.hostsallow ?? "") === ""
            ? t("rsyncd.who.any")
            : (module?.hostsallow ?? "")
          : undefined;
  const whoProblem = problemOf("who");
  const groupError =
    whoProblem?.kind === "required" ||
    (whoProblem?.kind === "client" && whoProblem.problem.kind === "choose")
      ? fieldMessage(whoProblem)
      : undefined;
  const choiceError =
    (whoProblem?.kind === "client" && whoProblem.problem.kind !== "choose") ||
    whoProblem?.kind === "refused"
      ? fieldMessage(whoProblem)
      : undefined;
  const address =
    hostname === undefined || choices.name === ""
      ? null
      : rsyncAddress(hostname, choices.name, port);

  const failureView = (() => {
    if (failure === null) {
      return null;
    }
    const title = isNew ? t("module.failed") : t("module.failedChange");
    switch (failure.kind) {
      case "server":
      case "unread":
        return (
          <InlineAlert
            tone="critical"
            title={
              failure.kind === "unread" ? t("module.refused.unread") : title
            }
          >
            {isRpcError(failure.error) ? (
              <ServerMessage label={t("app.serverMessage")}>
                {failure.error.message}
              </ServerMessage>
            ) : null}
          </InlineAlert>
        );
      case "running":
        return (
          <InlineAlert tone="critical" title={title}>
            <span>
              <Trans
                i18nKey="module.refused.running"
                components={{ folder: folderSlot }}
              />
            </span>
          </InlineAlert>
        );
      case "refused": {
        const r = failure.refusal;
        return (
          <InlineAlert tone="critical" title={title}>
            {r.kind === "manySignIns" ? (
              t("module.many", { count: r.count })
            ) : r.kind === "classicValues" ? (
              t("module.classicValues")
            ) : (
              <span>
                <Trans
                  i18nKey={`module.refused.${r.kind}`}
                  components={{
                    folder: folderSlot,
                    name: (
                      <IdentifierText
                        value={inertBidi(r.kind === "offered" ? r.name : "")}
                      />
                    ),
                  }}
                />
              </span>
            )}
          </InlineAlert>
        );
      }
    }
  })();

  const may = choices.may;
  // In view while the switch is off, and disabled: nothing is asked, nothing is sent (0.8).
  const pwDisabled = saving || !choices.ask;
  const passwordFields =
    passwordMode === "again" ? (
      <div className="flex flex-col gap-2">
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span>{t("module.passwordSet")}</span>
          <Button
            variant="neutral"
            size="sm"
            disabled={pwDisabled}
            onClick={() => {
              clearPassword();
              setPasswordShown(false);
              setPasswordMode("new");
            }}
          >
            {t("module.passwordChange")}
          </Button>
        </p>
        <SecretField
          key={passwordField.key}
          label={t("module.password")}
          hint={t("module.passwordAgain")}
          hintKind="must-see"
          error={pwMessage}
          revealLabel={t("password.show")}
          disabled={pwDisabled}
          onChange={(event) => {
            setFailure(null);
            passwordField.onChange(event.target.value);
          }}
        />
      </div>
    ) : (
      <div className="flex flex-col gap-2">
        <NewPasswordFields
          password={{
            label:
              isNew || !passwordStored
                ? t("module.password")
                : t("module.newPassword"),
            hint:
              isNew || !passwordStored ? undefined : t("module.passwordAgain"),
            error: pwProblem === "mismatch" ? undefined : pwMessage,
            value: password,
            onValueChange: (v) => {
              setFailure(null);
              passwordField.onChange(v);
            },
          }}
          confirmation={{
            label: t("password.again"),
            error: pwProblem === "mismatch" ? pwMessage : undefined,
            value: again,
            onValueChange: againField.onChange,
          }}
          revealLabels={{ show: t("password.show"), hide: t("password.hide") }}
          disabled={pwDisabled}
        />
        {passwordStored ? (
          <div>
            <Button
              variant="neutral"
              size="sm"
              disabled={pwDisabled}
              onClick={() => {
                clearPassword();
                setPasswordShown(false);
                setPasswordMode("again");
              }}
            >
              {t("module.passwordKeep")}
            </Button>
          </div>
        ) : null}
      </div>
    );

  return (
    <form
      id={formId}
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      {failureView}
      {isNew ? (
        <div className="flex min-w-0 flex-col gap-2">
          <p id={folderHeadId} className="font-semibold text-foreground">
            {t("module.folder")}
          </p>
          {choosable.length === 0 ? (
            <p className="text-sm">{t("module.folderNone")}</p>
          ) : (
            <ChoiceCards<string>
              aria-labelledby={folderHeadId}
              value={choices.folder === "" ? null : choices.folder}
              invalid={problemOf("folder") !== undefined}
              onValueChange={(next) => {
                const chosen = folderOf(next);
                update({
                  ...choices,
                  folder: next,
                  name:
                    nameTouched || chosen === undefined
                      ? choices.name
                      : defaultModuleName(chosen.name),
                });
                show("folder");
              }}
            >
              {choosable.map((f) => (
                <ChoiceCard
                  key={f.uuid}
                  value={f.uuid}
                  title={<bdi dir="auto">{inertBidi(f.name)}</bdi>}
                  line={
                    <Trans
                      i18nKey="sharedFolders.onDrive"
                      components={{
                        fs: <FsNameSlot fs={fsOf(f)} fallback={f.device} />,
                      }}
                    />
                  }
                />
              ))}
            </ChoiceCards>
          )}
          {problemOf("folder") ? (
            <p className="flex items-start gap-1.5 text-sm text-critical-label">
              <CircleAlert
                aria-hidden="true"
                className="mt-0.5 size-3.5 shrink-0 text-critical-stroke"
              />
              <span>{fieldMessage(problemOf("folder"))}</span>
            </p>
          ) : null}
        </div>
      ) : (
        <p>
          <span className="font-medium">{t("module.folder")}</span> {folderSlot}
        </p>
      )}

      <Field
        invalid={problemOf("name") ? true : undefined}
        className="max-w-md"
      >
        <FieldLabel>{t("module.name")}</FieldLabel>
        <FieldControl
          ref={firstRef}
          value={choices.name}
          readOnly={!isNew || saving}
          {...(!isNew ? { "aria-readonly": true } : null)}
          dir="ltr"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          className="font-mono"
          onChange={(event) => {
            setNameTouched(true);
            update({ ...choices, name: event.target.value });
          }}
          onBlur={() => show("name")}
        />
        {address === null ? null : (
          <FieldHint kind="must-see">
            <Trans
              i18nKey="module.nameHint"
              components={{
                address: <IdentifierText value={inertBidi(address)} />,
              }}
            />
          </FieldHint>
        )}
        {problemOf("name") ? (
          <FieldError>{fieldMessage(problemOf("name"))}</FieldError>
        ) : null}
      </Field>

      <HelpOwner className="flex min-w-0 flex-col gap-2">
        <p id={mayHeadId} className="font-semibold text-foreground">
          {t("module.may.label")}
        </p>
        <HelpNote id={mayNoteId} heading={t("module.may.label")}>
          <Trans
            i18nKey="module.may.about"
            components={{ folder: folderSlot }}
          />
        </HelpNote>
        <ChoiceCards<ModuleMay>
          aria-labelledby={mayHeadId}
          aria-describedby={mayNoteId}
          value={may}
          onValueChange={(next) => update({ ...choices, may: next })}
        >
          <ChoiceCard
            value="ro"
            title={t("module.may.ro")}
            line={t("module.may.roLine")}
          />
          <ChoiceCard
            value="rw"
            title={t("module.may.rw")}
            line={
              <Trans
                i18nKey="module.may.rwHint"
                components={{ folder: folderSlot }}
              />
            }
          />
          {initial.may === "wo" ? (
            <ChoiceCard value="wo" title={t("module.may.wo")} />
          ) : null}
        </ChoiceCards>
      </HelpOwner>

      <div className="flex min-w-0 flex-col gap-3">
        <ServiceSettingRow
          label={t("module.ask")}
          about={t("module.askAbout")}
          labelFor={askId}
          warning={
            choices.ask ? undefined : (
              <Trans
                i18nKey="module.noAskWarn"
                values={{ may: t(`module.verb.${may}`) }}
                components={{ folder: folderSlot }}
              />
            )
          }
        >
          <Switch
            id={askId}
            checked={choices.ask}
            disabled={saving}
            onCheckedChange={(checked) => {
              update(withAsk(choices, checked));
              if (!checked) {
                clearPassword();
                setPasswordShown(false);
              }
            }}
          />
          {choices.ask ? null : (
            <SettingReason>
              {t("settings.dependentsOff", { name: t("module.ask") })}
            </SettingReason>
          )}
        </ServiceSettingRow>

        <div className="flex flex-col gap-3">
          <Field
            invalid={problemOf("signInName") ? true : undefined}
            disabled={!choices.ask}
            className="max-w-sm"
          >
            <FieldLabel>{t("module.signInName")}</FieldLabel>
            <FieldControl
              value={choices.signInName}
              readOnly={saving}
              dir="ltr"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              className="font-mono"
              onChange={(event) =>
                update({ ...choices, signInName: event.target.value })
              }
              onBlur={() => show("signInName")}
            />
            {problemOf("signInName") ? (
              <FieldError>{fieldMessage(problemOf("signInName"))}</FieldError>
            ) : null}
          </Field>
          {passwordFields}
        </div>
      </div>

      <RsyncWhoChoice
        value={choices.who}
        onChange={(who) => update({ ...choices, who })}
        onBlur={() => show("who")}
        ask={choices.ask}
        stored={choices.who.choice === null ? storedText : undefined}
        warning={
          wide === null
            ? undefined
            : wide.kind === "huge"
              ? t("module.client.networkHuge")
              : t("module.client.networkWide", {
                  addresses: numberFormat.format(wide.count),
                })
        }
        error={groupError}
        fieldError={choiceError}
        readOnly={saving}
      />

      {serverOff ? <p className="text-sm">{t("module.serverOff")}</p> : null}

      <DialogFooter>
        <DialogClose
          disabled={saving}
          render={<Button variant="neutral" focusableWhenDisabled />}
        >
          {t("module.cancel")}
        </DialogClose>
        <Button type="submit" loading={saving}>
          {saving
            ? t("module.saving")
            : isNew
              ? t("module.offer")
              : t("module.save")}
        </Button>
      </DialogFooter>
    </form>
  );
}
