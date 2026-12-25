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

Batch 1 (slice 21): SSH, SMB, NFS, rsync server, Web interface, Date and time, Monitoring, Network >
General, Notifications, Power, and the dialogs for SSH keys, power jobs and SMART self-tests.

Batch 2, still on the old pattern (a draft in `useState` beside the same model files):

- Users: the person and group pages, the add pages, settings, the account pages.
- Shared folders: the folder page, its access and the add page.
- Network interfaces: the interface page and the add pages; the proxy and firewall pages.
- Storage flows: file systems, RAID, ZFS, disks and SMART settings.
- Jobs and updates: copy jobs and scheduled tasks (`CopyJobPage`, `CronJobPage`), Updates.
- Plugin forms (`PluginForm`) and Page setup.
