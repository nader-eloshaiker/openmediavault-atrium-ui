# Forms and addresses

How a page holds what the reader types, where its checks come from, and how a route reads its
address. Decision: D7 as amended on 2026-12-25 ([01](../01-decisions.md#d7-the-stack-mirrors-the-reference-application)).
The `UI-*` rules in [05](../05-security.md) win over anything here.

## 1. A page's form

A page keeps its draft in TanStack Form through one thin layer, `useAtriumForm`
(`web/apps/omv-web-app/src/forms/useAtriumForm.ts`). The layer does not change the look or the save:
the fields are the components' (`Field`, `FieldControl`, `FieldError`, `ServiceSettingRow`, `Switch`),
and the save is still the page's save flow (`useServiceSaveFlow` and `ServiceSaveBar`, or the
page's own).

```ts
const form = useAtriumForm<SshDraft>({
  defaultValues: toDraft(saved), // the model's toDraft of what the server holds
  isDirty: (draft) => sshChanged(saved, draft).length > 0, // the model's comparison
  restWhenClean: true, // an edit that leaves no change lets the draft go
  validate: (draft) => ({ port: portWords(draft) }), // section 2
  onDirtyChange, // a parent's reads on focus wait while there is a change
});
```

- **At rest** the form shows what the server holds now, so a new read shows through. **Once edited**
  it keeps the reader's draft until it is saved or discarded. With `restWhenClean`, an edit back to
  the stored values lets the draft go, and the form follows the server again.
- `form.values` is what the page shows; `form.edit(patch)` and `form.set(next)` change it.
  `form.dirty` feeds `LeaveGuard` and the save bar's count.
- `form.blur(field)` and `form.attempt()` (a press of Save) decide when a problem shows:
  `form.checked(field)` for one field, `form.checked()` for a page that shows all its problems
  together, `form.tried` for a field kept outside the draft.
- `form.problems` holds each field's words, computed every render; `form.saveProblems(ids)` lists
  them for the save bar, linked to their fields; `form.valid` says none is left.
- `form.discard()` goes back to rest: no draft, no field left, no save tried. A page calls it on
  Discard and when its save ends.
- A list's pending changes edited through dialogs (Power's scheduled jobs, Notifications' events)
  stay plain state beside the form; the page counts both.

The model files stay the source of what changed and how a request is built (`sshForm.ts`,
`timeModel.ts`, `mailModel.ts`, ...). Their pure functions keep their tests; the form calls them.

## 2. Where the checks come from

Two layers, in this order, for each field:

1. **The page's rule functions**, for their words ("Enter a number from 1 to 65535."). They are pure,
   live in the model files and are tested there.
2. **The contract's request schema**, generated from the contract as valibot
   (`@atrium-ui/react-api-omv/forms`), read through its Standard Schema interface:
   `contractRefuses(schema, request)` returns the fields the schema refuses, and
   `contractAccepts(entry, value)` checks one value. A field the rules let through and the contract
   refuses shows "The NAS does not accept this value." (`forms.refused`). So a form never allows more than the backend
   accepts, and no form schema is written by hand.

The same checks feed TanStack Form's own field state (its `onChange` and `onSubmit` validators), so
`form.api.state.fieldMeta[field].errors` agrees with `form.problems`.

## 3. Secrets and storage

- A secret field (`x-omv-secret`: a password, a private key) **never enters the form's state**. It
  lives in `useSecretField`: never pre-filled, taken out once by the write that sends it, cleared on
  Discard and when the question it answers changes; its input is uncontrolled and remounted when
  cleared (UI-6). This also keeps it out of TanStack Form's devtools events in development builds.
- Nothing about a draft is written to storage, the address or a log (UI-13). The layer has no
  persistence; a test watches storage writes.

## 4. The address

- **Path parameters**: every route with one reads it through `routeParams({ name: schema })`
  (`src/routing/routeParams.ts`), a valibot object schema. `objectParam(rule)` gives the value or
  `null` (the page shows "not found" and makes no call for it); `segmentParam(rule)` gives the value
  or `""` for a segment that selects an entry of a fixed table (the menu, the plugin index). The rule
  is the model's own (`isDiskName`, `isPoolAddress`, ...), so the address and the page agree. Every
  value is capped at 1024 characters. No schema throws.
- **Search parameters**: a route that reads them has a valibot schema as its `validateSearch`
  (TanStack Router takes the Standard Schema directly). It drops what it does not know instead of
  refusing the address; today only the plugin page routes read one (`PageQuerySchema`).
- **Never from an address** (UI-3, UI-4): a place to go next, a service, a method or the parameters of
  a call. A parameter is only an identifier of the object viewed. The router decodes a segment before
  its schema sees it, so an encoded slash is refused like any other slash.

## 5. Pages on the form layer

Every form of the interface is on the layer, except the ones listed under "Not on the layer" with
their reasons.

Batch 1 (slice 21): SSH, SMB, NFS, rsync server, Web interface, Date and time, Monitoring, Network >
General, Notifications, Power, and the dialogs for SSH keys, power jobs and SMART self-tests.

Batch 2 (slice 22):

- Users: the person page (one draft of changes for all its sections, its add-key dialog; the new
  password in its dialog is two `useSecretField`s), the group page, Add a person and Add a group.
- Shared folders: the folder page (the SMB hand-over still arrives as a change), Add a shared
  folder, the NFS share dialog and the move dialog (`RepointDialog`).
- Network: the interface form (Ethernet, Wi-Fi, bond, VLAN, bridge; the Wi-Fi password apart), the
  proxy form (one `useSecretField` per proxy) and the firewall rule dialog. The firewall page's
  rules stay a list's pending changes beside the dialog, as Power's jobs do.
- Storage: file system settings and the mount dialog, SMART settings, a disk's monitoring and power
  settings, a ZFS file system's settings and Add a ZFS file system.
- Jobs and updates: the copy job page and Add a copy job (the rsync server password apart), a
  scheduled task, the rsync module dialog (password and its repeat apart), the Updates settings.
- Certificates and account: the create and import dialogs (an imported private key apart), the
  account details. Sign-in and the one-time code keep their own flow; only their secret moved into
  `useSecretField`, and the inputs keep their nodes so the focus stays put while the call runs.
- Plugin forms (`PluginForm`, `PluginFormDialog`) and the Page setup dialogs. A plugin form's checks
  are the plugin index's own field rules (`plugins/formModel.ts`), not the contract. Its secret
  fields, as many as the index gives, are held apart by name in `plugins/useSecretValues.ts`, which
  works as `useSecretField` does.

Patterns met in batch 2:

- A form whose problem hides while its field is edited (SMART numbers, a disk's temperature limit,
  tags, a ZFS amount) sets the field's blur back with `form.api.setFieldMeta` on an edit, and blurs
  the fields with a problem on Save instead of `form.attempt()`.
- A form whose problems show under names that are not top-level fields of its draft (the interface
  form's address parts, the proxy's `http.host`) names them through one narrow cast (`fieldName`).
  TanStack Form keeps field state under any name. A typed field-name option in the layer would remove
  the cast.
- A form reset on each opening or on a new read calls `form.discard()` in a layout effect.

Not on the layer, each for its reason:

| Component                                    | Reason                                                                                                                                                       |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `AddStoragePage`                             | Its flow is kept in session memory (`flowStore`) so a run outlives leaving the page. The layer keeps a draft for one mounted form only.                      |
| SMART set-up (`SetUpFlow`)                   | A three-step wizard; its checks are the steps' decisions, not a draft of fields.                                                                             |
| RAID add and create, ZFS create, ZFS replace | Wizards of choices (disks, a level, a confirmation), kept in `raidFlowStore` and `zfsFlowStore`. The answers are not a form.                                 |
| `PasswordForm` (account)                     | The passwords are never in React state at all: they live in the inputs only, are read by name and emptied when sent. That is stronger than `useSecretField`. |
| `DashboardItemsPage`                         | Its draft is the whole board (a set and the plugin index's offers), edited by switches and moves only, with no field to check.                               |
| `PluginPageSetupPage`                        | The import is a file flow and the reset a one-shot confirmation; neither has a draft. Its dialogs are on the layer.                                          |
| `SmbShareDialog`, the home folders choice    | One choice that navigates, or that a confirmation dialog writes. No draft of fields.                                                                         |

Components with no draft of their own need no change: pages that only compose a form (the interface,
proxy, file system, SMART settings, ZFS pages) and field molecules that take a value and `onChange`.

Contract checks left out, each for its reason: the group page and Add a shared folder (the page's
rules are already stricter than the request schema in every typed field), the disk power and Updates
settings (choices only) and plugin forms (the index's rules, above).

The generator writes an `additionalProperties` map as a valibot record (`v.record`, or
`v.objectWithRest` when the object also names fields), so Page setup's generated schema
(`AtriumUiSetPageSetupCorrectionsRequestSchema`) now takes the `pages` and `calls` maps. The Page
setup dialogs check the corrections against it after `pageSetupModel`'s limits
(`contractRefusesCorrections`): the call dialog shows "The NAS does not accept this value." under its
words, the page dialog above its settings (slice 23).

Slice 23 adds three forms on the layer, each with the page's rules first and the contract's request
schema after them: remote logging on the System logs page (`RemoteLoggingSection`,
`logs/remoteLogModel.ts`, `SyslogSetSettingsRequestSchema`), a shared folder's file permissions
(`FileAclEditor`, `sharedFolders/fileAclModel.ts`) and a ZFS volume's settings (`ZfsVolumeSettings`,
`zfs/zfsVolumes.ts`). The create-a-volume page and the pool change dialogs are wizards of choices,
left as they are for the reason above.
