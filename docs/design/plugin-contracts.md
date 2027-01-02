# Plugin pages from contract fragments: design

Other plugins' pages in Atrium UI, without giving up contract-first development. This answers
[open question 1](../01-decisions.md#open-questions) of the decisions.

**Status: decided by the owner (2026-12-21, [D14](../01-decisions.md)). Required for v8.0.0**
(owner, 2026-12-21: "We are not releasing version 8 without this feature."). The owner approved
the rule changes of section 8.2 and points 1 and 3 of section 9 on 2026-12-21; the rule changes
are now in the rules. Points 2 and 4 are taken as proposed.

## 1. The problem

A plugin describes its pages for the classic interface in YAML (`workbench/component.d`): forms,
tables and add and edit forms, and each one names the backend calls it makes. The 27 plugins in
OMV's own repository declare 142 such pages (65 forms, 45 tables, 19 add and edit forms, 13 others).
The plugins from OMV-Extras use the same format.

Drawing those pages straight from the YAML, as the classic interface does, would let any text in a
plugin's files reach the page (some of the YAML carries HTML, UI-2) and would mark nothing as
destructive (UI-8). The calls would follow no contract.

## 2. The decision

1. **When the plugin's owner packages a fragment, Atrium UI uses it.** A fragment is a small file
   inside the plugin's own package that says what the plugin's configuration cannot (section 4).
2. **Otherwise, Atrium UI sets one up when the plugin installs.** A package trigger generates the
   plugin's contract and pages from the plugin's own configuration (sections 3 and 3.1).
3. **Atrium UI hosts no fragments** (owner, 2026-12-21). Nothing is fetched from the network, and
   there is no fragments repository and no release key.
4. **Either way, most of what Atrium UI needs comes from the plugin's own configuration.** A
   plugin's owner copies nothing into another format (section 3).

A plugin whose pages cannot be drawn (section 7.2) keeps its link to the classic interface under
**Add-ons**.

## 3. What comes from the plugin's own configuration

The tool reads only files that the plugin's own package installs (checked with `dpkg -S`).

| Atrium UI needs                                         | Taken from                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The pages, their kind (form, table) and their order     | `workbench/route.d` and `component.d`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| The menu place, title and position                      | `workbench/navigation.d` (`path`, `text`, `position`). The parent path gives the menu group (`services.ftp` joins Services) and so the area colour                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| The menu icon                                           | The `icon` name, mapped to the interface's own icon set by a fixed table. An unknown name gets the group's icon                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Form fields: type, name, label, help, starting value    | The form's `fields` (`checkbox`, `textInput`, `numberInput`, `select`, `passwordInput`, `textarea`, `tagInput`, `sharedFolderSelect`, `sslCertSelect`, ...)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Fields that show or are required only for a given value | The fields' `modifiers` and `validators` (`requiredIf`, `visible`, ...)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Fields that refer to an OMV object                      | `sharedFolderSelect`, `sslCertSelect`, `sshCertSelect`, and a `select` whose list comes from a core list call. The renderer uses its own picker. The core list calls a plugin page may make are fixed in the tool (`PICKERS` in `derive.py`): `ShareMgmt.enumerateSharedFolders`, `CertificateMgmt.getList`, `CertificateMgmt.getSshList`, `UserMgmt.enumerateUsers`, `UserMgmt.enumerateAllUsers`, `UserMgmt.enumerateAllGroups`, `Network.enumerateDevices`, `Network.enumerateConfiguredDevices` and `Network.enumerateDevicesList`. A `folderBrowser` field uses the interface's own folder list, which reads `FolderBrowser.get` (admin only, read-only) |
| Secret fields (`x-omv-secret`)                          | `passwordInput`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Table columns and how each is shown                     | The table's `columns` (`prop`, `name`, `cellTemplateName`: `checkIcon` as a switch, `binaryUnit` as a size, `chip` as tags, ...)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| The name of a row, for its title and confirmations      | The table's `rowEnumFmt` (`{{ sharedfoldername }}`). Without one, the renderer reads a title from the row itself (section 3.6)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Row actions: add, edit, delete, run                     | The table's `actions` (`template: create`, `edit`, `delete`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| The mark on an action's button                          | The action's `icon` (OMV's own names such as `start`, and `mdi:` names), mapped by a fixed table; else the verb of its words or its method. Two different verbs never share a mark on one page (section 3.6)                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| The calls a page makes                                  | `request` and `store.proxy`: the service and the methods                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Background tasks (`x-omv-task`)                         | Actions of type `taskDialog`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| The exact request parameters                            | The plugin's datamodels (`datamodels/rpc.<service>.json`). The request schema is built from them, so it is never looser than the backend                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Who sees the pages                                      | The routes' `permissions`. Administrators only when none is given                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Each call's role                                        | The PHP method's own role check (section 3.2)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Which calls are destructive, and their kind             | The pages' actions, the method names and the PHP methods (section 3.2)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| The words                                               | The `_("...")` labels, in English, and later the plugin's own translations                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| The classic page, for "Open in the classic interface"   | The route's `url`, as a literal relative path                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |

**What the tool reads, and what keeps a page classic (built 2026-12-21).** The tool rebuilds each
page config from an allow-list. Each setting is converted, dropped because it only changes looks
(sizes, colours, state ids), or keeps the page in the classic interface with the reason in words.

- **Page kinds:** `formPage`, `datatablePage`, `textPage`, `navigationPage` and `tabsPage` (with
  form, table and text tabs), and `codeEditorPage` as read-only text in its language (JSON,
  Python, shell, XML, YAML or none): drawn as text, never run or highlighted from data (UI-2).
  `rrdPage` opens as a graph page when each graph's name is fixed in the plugin and is only
  letters, digits, `-` and `_` (at most 16 graphs; with more than one, each has a label). The
  picture is OMV's own, from `download.php` with `Rrd.getGraph` (admin only), as an `<img>`; one
  function of the transport module builds its address, checks the name again and takes the period
  from the fixed list hour, day, week, month and year (UI-10). Graph names read from a call's
  answer (diskstats' `store`) keep the page classic. Not `blankPage` or `selectionListPage`.
- **Field types:** all but `datatable`, `fileInput`, `button`, `image`, `datePicker` and
  `iconButton`. A check that OMV's own form ignores (such as `minValue`) is dropped. A
  `codeEditor` field is a tall monospace box across the whole row that edits the text as it is,
  lines never wrapped, its language (JSON, Python, shell, XML, YAML or none) named beside its
  label: never highlighted, run or rendered (UI-2). An unknown language keeps the page classic. A
  `folderBrowser` field is a path field with a Browse button: the interface's own folder list
  reads one folder at a time with `FolderBrowser.get`, in the mount point or shared folder that
  another field of the same form names (`dirRefIdField`, `dirType` `mntent` or `sharedfolder`),
  and builds the path only from the names it listed. A folder field whose place is not a field of
  its form keeps the page classic. `modifiers: null` is no modifiers; a condition with an operator
  OMV does not know (compose's `truty`) is read as never true, as OMV's own form reads it, with a
  note.
- **Column kinds:** all but `image` and `buttonToggle`. An `html` column is drawn as text: tags
  dropped (with the content of `script` and `style`), a line for each `<br>` or block, character
  references read, a link's words kept and its address dropped; a link whose words only say that
  it is a link ("link", "open", "here") goes whole. Nothing parses the value as markup (no
  DOMParser, no `innerHTML`; the Content Security Policy enforces Trusted Types). A
  `shapeShifter` column draws each value by the kind it names (`bold`, `checkIcon`,
  `progressBar`, `notAvailable`, the date kinds, text); its `html` kind shows its characters as
  they are.
  A `chip` column with a `map` shows the plugin's own words for a value it maps (compose's `UP`
  reads "Up"), and any other value as it is.
- **Actions:** `create`, `edit`, `delete`, `iconButton`, `menu` and `divider`, run as `url`,
  `request`, `taskDialog` or `formDialog`. An action that needs a row (an edit, a delete, a rule
  of at least one selected row or on the row's values, or a call that reads `_selected`) stands on
  each row, and that row is its selection; one that needs none
  stands above the rows, beside Add. A `formDialog` opens a dialog with its row as `_selected`: its
  fields pass the same checks as a form's, and its button runs a `request`, a `taskDialog` or a
  `url`, sending what OMV's dialog sends (a request sends the fields' values with its own
  parameters filled in, or with `intersectParams` only the parameters that are also fields; a task
  sends only its own parameters). A `taskDialog` whose `successUrl` goes back to its own page
  (no item, no query) opens; the page reads its rows again when the task ends. Any other
  `successUrl` keeps the page classic. A call that is destructive asks first, as any action does. A
  request with `successCopyToClipboard` shows the text it gives in a dialog first, with a Copy
  button: the reader sees what goes to the clipboard before it goes. A
  dialog without fields, or whose button runs nothing, keeps its page classic. OMV opens a dialog
  only from a table's action, so a form's button that names one keeps its page classic.
- **Links:** a `url` action goes to a route of the same plugin first. It goes to a page that does
  not open here only without an item, and then opens that page's literal classic address. A link
  with an item to such a page keeps the linking page classic too. A link to one of OMV's own pages
  opens the interface's own page for it, from a fixed table in the tool (`CORE_LINKS`, one entry
  per real route of the interface; a test fails when a target is not in the route tree). A link
  with an item (`/usermgmt/users/edit/{{ name }}`) maps only to a route that takes the same item.
  The app opens such a link with its router only when its route tree knows the address, and drops
  it otherwise; it never follows it as a plain address (UI-3). A Cancel or Back button without a
  confirmation that goes to an OMV page the interface does not have (`/account`) is left out, with
  a note. A table action (not a template) whose only run is a link to `/externalRedirect` or to
  OMV's download page (`/download?...`) is left out too, with a note: the page opens without it,
  never with the link (UI-3, UI-4, UI-7); a menu left with no action goes too. Any other link to
  such a page, `/externalRedirect` and another site or port keep the page classic (UI-3, UI-7).
- **Addresses:** a route with one parameter (`/edit/:uuid`) fills it from the third segment of
  `/add-ons/<plugin>/<slug>/<item>`. A route with two parameters stays classic. A page may read up
  to four named values of its query (`_routeQueryParams.namespace`) when every link to it is a
  link of the same plugin that gives them (`?namespace={{ _selected[0].metadata.namespace }}`). A
  value that every link gives as the same literal is fixed in the index, not read from the
  address. A value read from the address must be an identifier (letters, digits, `_ . : @ -`, no
  `/`), the address must hold exactly the page's names, and anything else is not a page (UI-4).
  A page that reads the whole query, a value no link gives, or one no menu entry can give, stays
  classic.
- **Templates:** a row's or form's field, `_selected`, `_routeParams`, `_routeConfig`,
  `_routeQueryParams` (above), and names that the same template sets with `{% set %}`. A
  `{% for x in list %}` loop over a list, with `loop.first`, `loop.last`, `loop.index` and
  `loop.index0` (at most 500 items; no `else`, no loop over an object's pairs). `moment(format)`
  with a literal format of date and time parts only, as a starting value: the time now in the
  browser. No other function call (`location()`), and only the fixed filters of `template.py`,
  `entries` included; `map` takes the name of one of those filters, as OMV applies it.
- **Text pages** show plain text only. `contentFormat: markdown` keeps the page classic (UI-2).

**What the tool does with the plugin's text.** It reads every text as plain text. It removes HTML
tags, keeps their words and drops their addresses (UI-2, UI-3). It evaluates no template except the
few fixed forms the renderer knows (a row's field, a route parameter). A page that uses anything
else stays in the classic interface.

**Pending changes need nothing from the plugin.** After any plugin save, the interface reads OMV's
pending-changes state again, with a call already in the built contract, and shows the banner.

### 3.1 A plugin without a fragment

The package trigger generates the plugin's contract and pages from its configuration alone, when
the plugin is installed or upgraded. It runs offline.

- **The tool marks the destructive calls itself**, from the plugin's own files (section 3.2). So
  UI-8 holds as written: each one asks, names the object and says what is lost, and a
  `data`-destructive one asks the user to type the name.
- **Every page that can be drawn opens here.** A page with a part the renderer does not know keeps
  its classic link. A plugin is published when at least one page that is not only a menu page
  opens.
- **The checks of section 7.2 apply.** Above all, the pages call only the plugin's own services, so
  a generated page can never reach a call on the private review list.
- **The page says where it came from.** A generated page carries one line under its title: "Built
  from this plugin's own settings pages." Add-ons shows the same words beside the plugin.

When a later version of the plugin packages a fragment, the trigger uses it from then on.

### 3.2 How the tool tells a destructive call

The tool reads three things that the plugin already ships. Each call that its pages make gets one
of three results.

**1. Is the call destructive?** Yes when any one of these holds:

- A page runs it from a delete action (`template: delete`) or after a confirmation that the plugin
  declares (`confirmationDialogConfig`).
- Its method name says so: delete, remove, destroy, wipe, purge, format, reset, clear, restore,
  rollback, prune or erase, at the start or the end of the name (`deleteShare`, `imageDelete`).
- Its PHP method (in the plugin's `engined/rpc/*.inc`) runs a command or function that erases:
  `rm`, `unlink`, `rmdir`, `wipefs`, `mkfs`, `dd`, `sgdisk`, `blkdiscard`, `lvremove`, `vgremove`,
  `zfs destroy` or a container tool's remove. An `unlink($path)` that the same method then
  undoes with `dpkg-divert --rename --remove $path` is not an erase: that puts the package's own
  file back (the wallpaper plugin's reset).
- A page runs it as a background task (`taskDialog`, or a request with `task: true`). A job run
  can delete at its destination through a script that the PHP only starts, as Atrium UI's own
  Rsync jobs can (the run of a copy job asks for a typed name). The same holds when its PHP
  starts a background process (`execBgProc`) and a page runs it from an action, a button or a
  save. A list that a page only reads in the background (Podman's `imageListBg`) is not
  destructive. Nor is a job whose method name says that it adds or reads: pull, add, create,
  install, download, build, scan, check, refresh, import, backup, enable, push or tag, at the
  start or the end of the name (Podman's `imagePullBg`, compose's `doHubPush`), or that it reads: find, get, list, enumerate, show, inspect,
  stats, logs or preview, at the start of the name only (a list at the end is a noun:
  `doCommandList` runs a command on a list of files). A leading `do` is read past
  (`doFindFreePorts` reads as `findFreePorts`, `doImportExistingFolder` as `importExistingFolder`).
  This holds unless another signal above holds too: a delete action, a declared confirmation, a
  destructive name or an erasing command keeps it destructive. A generic command
  (`doDockerVolumeCmd`) has no verb in its name and stays destructive.
- A quoted lone `'prune'` or `'rmi'` in a method's PHP counts as a container tool's remove only
  when the same method names the tool (docker, podman, nerdctl, kubectl, crictl, ctr or buildah).
  A job's settings that list `prune` as one of its options (compose's `getJob`, `setJob`) erase
  nothing themselves.
- A call named `clearCache` or `clearCacheFiles` whose PHP erases nothing itself and calls only
  code named for that cache is not destructive: it removes the plugin's own copy of its lists,
  which the next read builds again (compose's `clearCacheFiles`). `clearCacheStatistic` and any
  other `clear` name stay destructive.

**2. Which kind?**

- **`access`, settings only:** the PHP method does nothing but check the caller and the parameters,
  read and delete configuration objects, and notify. This is the common delete of a plugin's
  settings entry (an FTP share, a ban rule). The confirmation names the row and says: "Only its
  settings are removed."
- **`service`, stops things and erases nothing:** the call is destructive by another signal (a
  declared confirmation, a background job), its name starts, after a leading `do`, with stop,
  down, kill, pause, restart or shutdown, and its PHP erases nothing the tool can see. The
  confirmation is a plain question that says what stops ("The container engine restarts. Every
  container stops, and those without a restart policy stay stopped. Nothing is erased."). Compose's
  `restartDocker` and `doDownAll`.
- **`data`, in every other case:** the method erases, calls other code that the tool cannot follow,
  or anything else. The confirmation names the row, says "This may erase data that cannot be
  recovered.", and asks the user to type the row's name.

So when the tool is not sure, it takes the strictest kind. A wrong guess costs one typed name, never
a lost file.

**Per request: a literal command.** Some calls run whatever command a page passes them as a
literal parameter (compose's `doCommand` with `command: "logs"`; the parameters named `command`,
`cmd`, `action`, `subcommand` or `args`, with a number or not). For a call that is `service` or
`data`, each request that passes only literals there gets the reading of its own command in the
index (`effect`), and the confirmation follows it:

| The command's words                                                                                                          | Reads as  | Confirmation                                             |
| ---------------------------------------------------------------------------------------------------------------------------- | --------- | -------------------------------------------------------- |
| Any of rm, rmi, prune, delete, remove, destroy, wipe, purge, erase, `-v`, `--volumes`, `--rmi`                               | `data`    | The typed name                                           |
| First verb logs, inspect, ps, config, diff..., stats, top, ls, list, images, port, version, show, cat, events, history, info | read      | None, unless the plugin declares one                     |
| First verb up, start, restart, pull, build, init, create, tag, push, unpause                                                 | run       | None, unless the plugin declares one; never a typed name |
| First verb stop, down, kill, pause; or a run with `--remove-orphans`                                                         | `service` | A plain question that says what stops                    |

The first verb is the first word that is not a flag and not a noun such as `container`, `image`
or `compose` (`image prune` reads as prune). A command that is not a literal (a template, a
field's value), or whose verb is not in the table (`exec`), keeps the call's reading. The call's
own reading stays the worst case, and Page setup shows it for the call. A question that the
plugin declares (`confirmationDialogConfig`) always shows, but a typed name only for `data`.

**3. Who may call it?** The PHP method's own role check (`validateMethodContext`) gives the role, and
the parameter check (`validateMethodParams`) names the datamodel of its request.

**How good this is.** Over the 204 methods of the 27 plugins in OMV's repository, the method names
mark 19 calls. The delete actions add the ones that the names miss (`rmi` in the Kubernetes
plugin). The PHP adds the ones with neither (`restoreSnapshot`, which overwrites). The USB backup
plugin's run is caught by the task rule: its `rsync --delete` is in a script that its PHP only
starts, where no reading of the PHP can see it.

**Measured at the pinned `OMV_REF` and `OMV_ZFS_REF` (2026-12-23).** Of the 26 plugins in OMV's
repository and the ZFS plugin, 18 are published, with 151 of their 175 pages (150 before slice 8,
146 before slice 7, 103 before slice 6; sections 3.3 to 3.5). Their pages make 40 destructive
calls: 7 `access` (FTP's share and ban rule deletes, ClamAV's on-access path and scan deletes,
the three ZFS job deletes) and 33 `data`. The golden
test (section 6) holds the full list. The ZFS pools, datasets and snapshots pages stay classic for
other parts (a link outside the plugin, two values in the address, `errorData` in a condition), and
the Kubernetes plugin's settings dialogs are in a `datatable` field, which stays classic.

**Other parts of the reading:**

- **Request schema.** A method that checks its parameters against one datamodel gets that
  datamodel as its schema. A method that checks none gets exactly the parameters its pages send,
  and nothing else. A method that checks against two datamodels, a datamodel named at run time,
  or one the tool cannot read keeps the pages that call it classic.
- **Read-only.** A guess from the name (`get*`, `enumerate*`, `list*`) for a call that is not
  destructive. A fragment can say otherwise.
- **The name to type.** For a `data` call run on a table row, the row's `rowEnumFmt`; when it is
  one field, that field. A `data` call run from a form button has no row, and the renderer chooses
  what the user types.

A fragment overrides the result for any call it names: a better kind, and exact words for what is
lost.

### 3.3 Slice 6: what kept pages classic, and what opens now

Measured on 2026-12-21 at the pinned `OMV_REF` and `OMV_ZFS_REF` (26 plugins of OMV's repository
and the ZFS plugin), with the first reason of each classic page. Before slice 6, 103 of 175 pages
opened.

| Reason a page stayed classic (before)                                | Pages | Plugins                                                                               | Now                                                             |
| -------------------------------------------------------------------- | ----: | ------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| Its title reads `_routeQueryParams`                                  |    15 | k8s                                                                                   | Opens: query values (section 3)                                 |
| It links to an address with a query                                  |    11 | k8s, zfs                                                                              | Opens, except ZFS datasets (it links to a classic page)         |
| It links to a page outside the plugin (`/externalRedirect` included) |     9 | 2fa-emailotp, 2fa-totp, bcache, filebrowser, owntone, photoprism, wbprefs, wetty, zfs | Classic: UI-3, UI-7 (owner)                                     |
| A template reads `_routeQueryParams`                                 |     7 | k8s, zfs                                                                              | Opens, except ZFS dataset properties (a `datatable` field)      |
| `codeEditorPage`                                                     |     6 | k8s                                                                                   | Opens as read-only text                                         |
| The `entries` filter                                                 |     3 | k8s                                                                                   | Opens                                                           |
| `fileInput`                                                          |     2 | apt                                                                                   | Classic: reads a file from the reader's computer (owner)        |
| Calls `FileSystemMgmt.getCandidates`                                 |     2 | bcache                                                                                | Classic: another package's service, UI-4 (owner)                |
| `moment()`                                                           |     2 | clamav                                                                                | Opens                                                           |
| `rrdPage`                                                            |     2 | diskstats, nut                                                                        | Classic: UI-10, journal 2026-11-24 (owner)                      |
| Calls `EnvVars.get`                                                  |     2 | envvars                                                                               | Classic: another package's service, UI-4 (owner)                |
| Two values in the address                                            |     2 | zfs                                                                                   | Classic: ZFS paths hold `/`                                     |
| `image` field                                                        |     1 | 2fa-totp                                                                              | Classic: an image from data, UI-2, UI-3 (owner)                 |
| Calls `Apt.update`                                                   |     1 | apt                                                                                   | Classic: another package's service, UI-4 (owner)                |
| A link to a page that stays classic                                  |     1 | clamav                                                                                | Opens (its scan pages open)                                     |
| Calls `EnvVars.getList`                                              |     1 | envvars                                                                               | Classic: another package's service, UI-4 (owner)                |
| `onlyIf` in a form request                                           |     1 | k8s                                                                                   | Classic: an editable manifest sent to the cluster               |
| Markdown                                                             |     1 | k8s                                                                                   | Classic: UI-2 (owner)                                           |
| A `{% for %}` loop                                                   |     1 | k8s                                                                                   | Opens                                                           |
| `datatable` field                                                    |     1 | k8s                                                                                   | Classic: dialogs inside a field, and a download address (UI-10) |
| `errorData` in a condition                                           |     1 | zfs                                                                                   | Classic                                                         |

After slice 6, 146 of 175 pages open: 2fa-emailotp 4 of 5, 2fa-totp 3 of 5, apt 0 of 3, bcache 7
of 10, clamav 9 of 9, diskstats 0 of 1, envvars 0 of 3, filebrowser 0 of 1, ftp 10 of 10, hosts 1
of 1, k8s 45 of 49, lvm2 13 of 13, md 6 of 6, nut 2 of 3, onedrive 1 of 1, owntone 0 of 1,
photoprism 0 of 1, podman 14 of 14, shairport 1 of 1, snmp 1 of 1, tftp 1 of 1, usbbackup 3 of 3,
wbprefs 0 of 1, wetty 0 of 1 and zfs 25 of 31 (sharerootfs has no page). Of the plugins outside
OMV's repository read for this slice: qnap 11 of 12 (was 10: a request whose text goes to the
clipboard opened its fan sensors; its performance graphs are an `rrdPage`), nvidiamanagement 7 of 8
(was 5: `shapeShifter` columns opened its details and programs; its driver page has a `datatable` field and an
`/externalRedirect` button), spindown 2 of 2 and standbysystemdisk 5 of 5.

### 3.4 Slice 7: graphs and links to the interface's own pages

The owner's rule change of 2026-12-21 (UI-3, UI-10; journal "Plugin graphs and links to core
pages") opened graph pages and links to the interface's own pages. Measured the same day at the
same pinned refs: 150 of 175 pages open (146 before), and 18 of the 26 plugins are published (17
before).

| Page                                         | Before                             | Now                                                                     |
| -------------------------------------------- | ---------------------------------- | ----------------------------------------------------------------------- |
| nut `diagnostics-performance-statistics-nut` | Classic: `rrdPage`                 | Opens as "UPS graphs": charge, load, temperature, voltage               |
| 2fa-emailotp `account-tfaemailotp`           | Classic: a link outside the plugin | Opens: its Cancel to `/account` is left out (no such page here)         |
| 2fa-totp `account-tfatotp`                   | Classic: a link outside the plugin | Opens: its Cancel to `/account` is left out                             |
| wbprefs `workbench-wallpaper`                | Classic: a link outside the plugin | Opens: Cancel goes to Web interface; Save is not destructive            |
| diskstats `diagnostics-performance-…-diskio` | Classic: `rrdPage`                 | Classic: its graph names come from `CollectdDisk.enumerate` (UI-10)     |
| bcache `cache`                               | Classic: a link outside the plugin | Classic; opens since slice 8 without its documentation link (3.5)       |
| filebrowser, owntone, photoprism, wetty home | Classic: a link outside the plugin | Classic: `/externalRedirect` to the service's own web page (UI-3, UI-7) |
| zfs `pools`                                  | Classic: a link outside the plugin | Classic: `/externalRedirect` to the plugin's wiki (UI-3, UI-7)          |

The other six plugins whose Cancel goes to a core page (hosts, nut, onedrive, shairport, snmp,
tftp, all to `/` from a group page) opened before and keep their link, now as `{"core": "/"}`. In
OMV's repository no plugin page has a visible button to a core page other than Cancel; a settings
form here shows Discard, not Cancel, so these links show only on an add form, and none of these
pages is one. Of the 9
pages that linked outside their plugin, 3 open now and 6 stay classic for `/externalRedirect`.

What stays classic for a rule, and what the owner would have to decide:

- **Graphs named from data (diskstats).** UI-10: the image address takes only names fixed in the
  plugin. Opening it needs the names checked against the answer of a call, which no rule allows.
- **Links to another site, `/externalRedirect`.** UI-3 and UI-7 stay as they are: a plugin page
  never opens another site or port.
- **Another package's service** (`FileSystemMgmt`, `EnvVars`, `Apt`). UI-4 and check 3 of 7.2: a
  plugin calls only its own services. Opening them needs a rule that names which core calls a
  plugin page may make.
- **An image from data** (2fa-totp's QR code) and **markdown** (Kubernetes recipes). UI-2 and
  UI-3. Markdown could be shown as plain text; that changes what the page says, so it is not
  built.
- **`fileInput`** (apt's signing key). It reads a file from the reader's computer into a field;
  no rule forbids it, but it is a new way for data into a request, so it waits for the owner.
- **Kubernetes settings and apply.** A `datatable` field with code-editor dialogs, a button whose
  address is a `download.php`-style call (UI-10), and an editable manifest sent to the cluster.

### 3.5 Slice 8: the compose plugin (omv-extras)

The compose plugin (openmediavault-compose 8.2.10, read from its public source at commit
`2c45df80e102fd532e8e24a321274c7c7b58415b`) is the most used plugin outside OMV's repository.
Before slice 8, 8 of its 29 pages opened. Measured on 2026-12-23: 28 of 29 open.

| Reason a page stayed classic (before)           | Pages | Now                                                                     |
| ----------------------------------------------- | ----: | ----------------------------------------------------------------------- |
| An `html` column                                |     6 | Opens: drawn as text (section 3); links in it are shown as their words  |
| A `codeEditor` field                            |     7 | Opens: a tall code box that edits the text as it is, its language named |
| A `folderBrowser` field (in the import dialogs) |     2 | Opens: the interface's own folder list, `FolderBrowser.get` (contract)  |
| Calls `UserMgmt.enumerateAllGroups`             |     2 | Opens: a core picker of every group (contract); compose needs `users`   |
| `modifiers: null`                               |     2 | Opens: no modifiers                                                     |
| A link to `schedule-edit`, which did not open   |     1 | Opens (its edit page opens)                                             |
| An `image` column whose picture address is data |     1 | Classic: `files-example`; the address comes from the answer (UI-3)      |

Notes on the pages that open:

- Download log (containers, services, stats) and Download logs (files) go through OMV's download
  page and are left out; the logs are read through the plugin's own log task. The wiki and
  documentation links on Files (`/externalRedirect`) are left out.
- The settings page's `truty` condition (a typo in the plugin) is never true, as on OMV's page.
- The import dialogs' folder list browses the system drive: the dialogs hold the root file
  system's mount point as a hidden field, as OMV's do.

The example page stays classic: `getExampleList` answers `/assets/composeImages/<name>`, a
picture that the plugin downloads from the network at run time into OMV's web root. It is not a
fixed packaged file, and an address from a backend answer is never followed (UI-3).

Compose's pages make 23 destructive calls: 1 `access` (`deleteJob`), 2 `service` (`restartDocker`,
`doDownAll`) and 20 `data`, among them the general command calls (`doCommand`, `doCommandList`,
`doContainerCommand`, `doServiceCommand`, `doDockerCmd` and the image, network and volume
commands), `doGit`, `doJob` (a job can run the plugin's prune script), `doPrune`, `doRestore`,
`importChanges`, `reinstallDocker` and the deletes of files, configs, Dockerfiles and backups.
`reinstallDocker` stays `data`: it purges the Docker packages with `apt-get --autoremove`, and
what a package's purge removes is in its own scripts, which the tool does not read.
`enableDockerRepo`, `doHubPush`, `doTag` (names that add) and `clearCacheFiles` (its own cache) are
not destructive.

Their pages pass a literal command in 48 requests: 19 read (logs, inspect, ps, config, diff), 13
run (up, start, restart, pull, build, init), 6 `service` (stop, down, and `up -d
--remove-orphans`) and 10 `data` (rm and the prunes). So Logs and Inspect run with no question,
Stop asks a plain question ("The service's containers stop. Nothing is erased, and they can be
started again."), and Remove asks for the typed name. With slice 8's
reading, `doFindFreePorts`, `doImportExistingFolder`, `doImportExistingOne`,
`doImportPortainerStacks`, `doPreviewImportFolder` (read past `do`: find, import, preview) and
`getJob`, `setJob` (the lone `'prune'`) are not destructive. Before slice 8, when most pages were
classic, the pages that opened made 6: `deleteBackup`, `doDockerVolumeCmd`, `doFindFreePorts`,
`doRestore`, `repoLogout` and `restoreGlobalEnv`, all `data`; only `doFindFreePorts` changed kind.
At OMV's pinned refs no call changed kind. One page more opens there: bcache `cache`, whose
documentation link (a table action to `/externalRedirect`) is now left out, which adds
`bcache.deleteCache` (`data`).

### 3.6 Slice 11: row titles, gauges and action marks

The owner's server showed three things the mock hid, on the QNAP plugin's pages
(openmediavault-qnap 8.0.26) and on compose's: rows titled "Entry 1", "Entry 2"; levels (fan power,
temperatures) drawn at a different place in each row, their column's name said twice; and "Locate"
and "Stop locate" drawn as the same triangle. All three are the renderer's, so every plugin page
gets the fix, and the index format does not change.

**Row titles.** A row's title is, in this order:

1. the plugin's own name for a row (`rowEnumFmt`);
2. the first of the table's text columns that has a value in this row, in the plugin's order of
   columns;
3. the first field of the row that names things: `name`, `label`, `title`, `device`, `devicefile`,
   `description`, `id`;
4. the row's first short text (at most 40 characters, one line, not a UUID);
5. "Noun N", with the plugin's own word for its rows when the page's title is a plural noun of
   one to three words ("Disks" gives "Disk 3"); else "Entry N".

The plugin's column order comes before the list of name fields: QNAP's overview puts "What" (a
fan group) before "Sensor", so a group row is "Case fans" and a sensor under it "Processor". With
the name fields first, every group would be "Fan power". The title is also the name a
confirmation and an action's button use. It is read in the renderer, not written by the tool: the
values that name a row exist only when the page reads them, and an index already on a NAS gets the
titles without a rebuild.

**Gauges.** A `progressBar` column is a level against 0 to 100, drawn as a meter (style guide 5.6)
in a place of its own in the row, one size in every row (20rem from 640px, the row's width under
it), so the levels line up down the list. The column's name shows once, as the gauge's caption, and
no longer also as a term before it. The figure is the plugin's own text (`cellTemplateConfig.text`,
"47 °C, full speed at 70 °C"), else the level as a percentage. Past the plugin's
`warningThreshold` (above 0, as OMV reads it) the gauge adds a Warning label and the amount takes
the warning stroke. A level in a `shapeShifter` cell stays in the row's facts, whose term names it,
with no caption of its own. A value that is not a number reads "No reading" in the Unknown style.

**Action marks.** An action's button shows, in this order: the mark for the plugin's own icon
name, from a fixed table (`actionIcons.ts`: OMV's icon names such as `start` and `show` read as
the MDI names they stand for, then 112 MDI names; a name not in the table is tried again
without `-outline`, `-variant`, `-box`, `-circle` or `-bold`); else the mark for the verb its words
start with, then the verb of its method name ("Stop locate" before "Stop"; `runScrubJob` is a run);
else a run, or a form for a dialog, or an eye for a link. Over one table, two actions with
different verbs never share a mark: the later one takes its verb's mark, else a plain spare mark
(a dot, a diamond, a hexagon), never another action's meaning. Actions of one verb ("up" and "up
and remove orphans") may share one. Each mark has a glyph of its own, and opposite actions differ in
shape: play and stop, a lit and an unlit bulb, a target and a crossed target, connect and unplug,
log in and log out. QNAP's Locate and Stop locate now show its own lit and unlit bulbs; md's
Check, Repair and Stop a check, a wrench and a square (they had no icon, so all three were a
triangle). A test reads every table of the mock's plugin index and fails when two verbs share a
mark.

The plugin pages that open do not change: the golden summary is the same (151 of 175 pages).

### 3.7 Slice 12: dashboard items

openmediavault's dashboard is built from widgets that the core and the plugins install as
`workbench/dashboard.d/*.yaml` (`type: dashboard-widget`). The owner, on the real NAS: "The
Dashboard gives me no way to see any of the plugin dashboard items, nor do I have a way to surface
dashboard items on offer." The tool now reads a plugin's widgets into its index entry, and the
dashboard shows the ones the person turns on, one card per plugin in an Add-ons area.

**What the tool reads.** For each widget: its id (OMV's UUID, which is also the classic
interface's key for it), title, description, roles, reload period and kind. Six kinds open:

| OMV widget                                  | Dashboard item | What it keeps                                                                                                                                                                                       |
| ------------------------------------------- | -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `chart` of type `gauge` or `advanced-gauge` | `gauge`        | one read call and its fixed parameters, the fixed `min` and `max`, up to four parts (label, reply field), the plugin's figure template (`formatterConfig`)                                          |
| `datatable`                                 | `table`        | the store (one read call), the columns as a table page has them, the sorters, the store's filters as constraints                                                                                    |
| `grid`                                      | `tiles`        | the store or the plugin's rows made from one reply (`itemTemplates`), the filters, the tile's title, up to six lines (the content split at `<br>` and line breaks), the tooltip, the class template |
| `value`                                     | `value`        | one read call, the title and value templates                                                                                                                                                        |
| `rrd`                                       | `graph`        | the graph's name (`[A-Za-z0-9_-]`) and the period, for administrators only                                                                                                                          |
| `livechart` (openmediavault 8.10)           | `live`         | one read call (a reply, or a store with its key), up to four series (field, label, value, counter or ratio, scale, above or below), the window, the range, the figure, the entry fixed or chosen    |

The reload period becomes whole seconds from 5 to 3600 (0 reads once). Colours, sizes and
`maxHeight` are not kept: the interface draws the item in its own style. A live chart is drawn from the readings of the visit, as openmediavault draws it: a counter is its rate per second, a ratio the change of one field over the change of another, and a list shows the busiest entry (kept until another is clearly busier) unless the plugin fixes one or the person picks one. A tile's class template is
kept as text, and the renderer only looks its words up in a fixed table of OMV's colour classes
(success, warning, error); anything else is no state. A tile's `url` is dropped with a note (UI-3).

**What stays classic, with the reason in the index (`dashboard.classic`) and in the plugin's
status:** a `text` widget (it shows markup, UI-2); a doughnut chart (`doughnut`,
`advanced-doughnut`); a widget whose call is not a read, starts a task, is in another package, is a
picker, or answers with links (a PHP method whose body writes `<a ` or `href=`, such as compose's
terminal links: UI-3, UI-5); a store read from a file (`store.url`); a template the tool does not
read (Kubernetes' resource widget); literal parameters that do not match the call's request; an id
that openmediavault's own widgets or another plugin's item already have. A widget's call that no
page makes joins the index's calls with `usedBy: []`; every call an item makes lists the item in
`dashboardItems`. A widget never adds a page, so the golden page count is unchanged (151 of 175).

**The template filters** `slice(start, end)` and `duration(format)` join the interpreter (compose's
grid, the UPS plugin's runtime). `duration` takes only OMV's fixed formats.

**Graph pictures** follow the graph page's rule (UI-10, owner 2026-12-23): the transport builds the
`/download.php` address for `Rrd.getGraph` from the index-checked name and the fixed period, and
nothing else enters it. On the dashboard a picture is read once a visit, never on a timer, since
each picture read would keep the session in use (UI-14).

**What the person chooses** (Account > Dashboard items, administrators) is kept in OMV's per-user
store under `atriumui_dashboard`, as ids and their order only (UI-13). With nothing stored, the
first look is every section of Atrium UI and the plugin items the classic interface's own choice
(`dashboard_widgets`) holds; nothing is written until the person saves or dismisses the notice of
new items (UI-4). An item the person has not been shown in the chooser or the notice is new.

### 3.8 The service's own web page

The owner's rule change of 2026-12-31 (UI-3; journal "A button to the service's own web page")
opens the four plugins that stayed classic for one button: the home pages of filebrowser, owntone,
photoprism and wetty. Each is a settings form with an "Open UI" button that the classic interface
sends through `/externalRedirect` to the service's own web server on the same NAS. Measured the same
day at the pinned `OMV_REF` and `OMV_ZFS_REF` (`tests/golden-omv.json`): 155 pages open (151 before),
and 22 plugins are published (18 before).

- **What the tool reads:** a form page's plain button (no template, no confirmation) whose link is
  exactly `/externalRedirect/` and then `['http://', location() | get('hostname'), ':', <port>]`
  joined and encoded, or the same with `'://'` after
  `{% if <field> %}https{% else %}http{% endif %}`. `<port>` must be a `numberInput` field of the
  form, and `<field>` a field of the form. The index gets `{"type": "servicePage", "port": <port>}`
  with `"https": true | false` or `"httpsWhen": <field>`, and nothing of the template.
- **What the interface does:** it builds `<scheme>://<this page's host>:<port>/` in code from the
  form's stored values, so the button opens what is saved and running, never a value still being
  edited. A stored port that is not a whole number from 1 to 65535 gives no address. The button is
  a link in a new tab with `rel="noopener noreferrer"`, the new-tab mark and "(opens in a new tab)";
  without an address, or while its `enabled` constraint does not hold on the stored values (the
  service is off), it is a disabled button.
- **What stays classic:** any other `/externalRedirect`: another host, a path, a table action (left
  out, section 3.5), a button outside a form, or a port that is not a number field of the form.

## 4. What a packaged fragment adds

A fragment is one small JSON file in the plugin's package, at
`/usr/share/openmediavault-atrium-ui/plugins.d/<package>.json`. It refers to the plugin's pages and
calls by the names in the plugin's own configuration (the component's `name`, the service and
method). Everything it does not mention comes from section 3. The fragment schema in this
repository holds every field and its limits.

1. **A header:** the fragment format's version, and the Atrium UI versions that can read it; the
   plugin's package name and the OMV versions it holds for.
2. **The pages it opens in Atrium UI**, when not all of them should. The others keep their classic
   link.
3. **For each destructive call (UI-8):** its kind (`data`, `access` or `service`) and the sentence
   that says what is lost, where they differ from the tool's own reading (section 3.2). For `data`,
   the name to type is the row's `rowEnumFmt` unless the fragment names another field.
4. **For each call, what the configuration cannot say:** whether it is read-only, and the reply
   fields that must not reach the page (`x-omv-omit`, `x-omv-presence`) or that need the number
   fixes (`x-omv-int64`, `x-omv-coerce`).
5. **The service status**, if the plugin runs a service, so that it joins Diagnostics > Services
   and the dashboard's services.
6. **Words that replace the plugin's own**, where they need it: a label, help text or empty state.
   Plain text with `{{name}}` placeholders only, within length limits so that a phone layout holds.

**Not allowed in a fragment:** HTML, addresses, styles, pictures, and `x-omv-download`. The download
endpoint stays limited to the built contract's fixed list (UI-4).

**The format as built** (`web/packages/spec-api-omv/src/plugin-index/page-setup.schema.json`).
Pages are keyed by the component's `name`, calls by `Service.method`. A page's `opensHere: false`
keeps it classic; `true` cannot open a page that the tool cannot draw. A call's kind can also be
`none`, to say it is not destructive. The service status must read a read-only call that the
plugin's pages make. The header can name `pluginVersion`, the plugin version it was written for
(section 8.1, "After a plugin upgrade"). The file is at most 256 KiB; a title is at most 80
characters, a label 80, a help text 600, an empty state 200 and a "what is lost" sentence 300.

A packaged fragment's pages carry no "built from" line.

## 5. Signing

The fragment ships inside the plugin's package, so the signature of the plugin's apt repository
covers it, as it covers the plugin's PHP code. Before it reads the fragment, the tool checks two
things:

- The file belongs to the plugin's own package (`dpkg -S`).
- The file is unchanged since the package installed it (`dpkg --verify` against the package's
  recorded checksums).

The same holds for every configuration file the tool reads. A detached signature on the fragment
would add nothing: its key would ship in the same package, so it would prove no more than apt
already does (section 9).

## 6. The renderer's own tests

Atrium UI's CI runs the tool over every plugin in OMV's repository, at the pinned `OMV_REF`, and
over the ZFS plugin at `OMV_ZFS_REF`. It fails when a plugin that used to generate no longer does,
or when a call's destructive reading changes. Two or three of those plugins are mock scenarios, so
that generated pages can be seen and checked on the mock.

## 7. The tool on the NAS

### 7.1 What it does and what the administrator runs

`omv-atrium-ui-plugins`, installed by the Atrium UI package. A package trigger runs it as root
whenever a plugin is installed, upgraded or removed, because the plugin's configuration may have
changed. It never reaches the network.

The administrator can also run it from a shell:

- `status`: lists each installed plugin, whether it uses its packaged fragment or a generated one,
  and the result of the checks. A failure gives its reason in words. It also lists each
  destructive call and its kind.
- `rebuild`: runs the trigger's work again.
- `disable <package>` and `enable <package>`: take one plugin's pages out of Atrium UI, or put them
  back. The choice is kept in `/var/lib/openmediavault-atrium-ui/`.
- `check <file>`: checks a fragment against an installed plugin, without publishing anything. A
  plugin's owner uses it while writing their fragment.
- `summary`: per plugin, the pages that open and each destructive call's kind, as JSON. The
  golden test of section 6 compares it.

Every command also takes `--tree <dir>`, to read a source tree (OMV's `deb/` folder or one
plugin's repository) in place of the installed packages. CI and a plugin's owner use it. The tool
and its tests are in `tools/plugin-pages/`.

### 7.2 The checks

The tool publishes a plugin only when all of these pass. A plugin that fails keeps its classic link.

1. **Its own files:** every file the tool reads belongs to the plugin's package and is unchanged
   since it was installed (section 5).
2. **The format:** a packaged fragment parses as JSON, within a size limit, matches the fragment
   schema, names its own package, and holds for the installed OMV.
3. **Its own calls only:** every service that the plugin's pages call is registered by a file of
   the plugin's own package (`/usr/share/openmediavault/engined/rpc/*.inc`), and registers the
   method called. The only other calls are the core list calls behind the renderer's own pickers
   (section 3). So a plugin page can never reach a call on the private review list.
4. **Every page can be drawn:** only known field types, column kinds, actions and template forms.
   Every page, call and field that a fragment names exists in the configuration.

Checks 3 and 4 hold for each page (built 2026-12-21): a page that calls another package's service,
or has a part the renderer does not know, keeps its classic link, and the plugin's other pages
still open. Only the calls of the pages that open reach the index. A packaged fragment that names
something the configuration does not have fails check 4 for the whole plugin. A correction that
fails a check is not used, and `status` says why; the plugin keeps its packaged or generated page
setup. 5. **Every destructive call has its kind**, from the fragment or from the tool's own reading
(section 3.2).

The tool is written in Python 3. It reads the workbench YAML with `yaml.safe_load`, as OMV's own
workbench builder (`omv-mkworkbench`) does. It needs only the standard library and PyYAML. **The
package must `Depends: python3-yaml`** (found 2026-12-21): `omv-mkworkbench` imports `yaml`, but no
OMV package declares `python3-yaml`, so nothing guarantees it. The plugin's translations
(`polib`) come later; the index holds English words now.

### 7.3 What it publishes

One file, `/var/www/openmediavault-atrium-ui/plugins/index.json`, root-owned and not writable by
the web user: for each plugin that passed, its calls, pages and words. The nginx snippet serves that
one file at `/ui/plugins/index.json`, as JSON, with the UI-1 headers and `Cache-Control: no-store`;
a missing index is a plain 404, never the interface's `index.html` (built in slice 4,
[06](../06-plugin-packaging.md#nginx-snippet)).

The tool writes it whole or not at all (a temporary file in the same folder, then a rename), with
mode 0644. Its format is `web/packages/spec-api-omv/src/plugin-index/plugin-index.schema.json`;
the spec package owns it, and the interface's types are generated from it. The tool checks every
plugin's entry against it before it writes, and leaves out an entry that does not match. An entry may have
`dashboard` (since slice 12, section 3.7): `items`, the dashboard items that open, each with `id`,
`title`, `description`, `roles`, `reloadSeconds`, `kind` (`gauge`, `table`, `tiles`, `value`,
`graph`) and its `config`, and `classic`, the ones that stay in the classic interface with the
reasons; a call may list the items that read it in `dashboardItems`. The format stays 1: both are
optional, and an index without them has no dashboard items. The
package installs both schemas in `/usr/share/openmediavault-atrium-ui/plugin-index/`, where the
tool reads them.

## 8. In the interface

- When it starts, the interface reads `plugins/index.json` once, through the transport module. When
  the file is missing or is not a valid index, there are no plugin pages, and every plugin opens in
  the classic interface.
- **Add-ons** lists each installed plugin. A plugin in the index opens here; any other opens in the
  classic interface, as now. A plugin's pages also appear in the menu group the index gives.
- **Moving between a plugin's pages** (owner, 2026-12-25). A plugin's top entry is one item of its
  menu group. While the reader is in that plugin, the pages right under the top entry that open here
  are nested under it in the index, and every page of the plugin, its home included, has a bar of
  those pages under its title, the home first (`PluginSectionNav`). The page shown is marked; an add
  or edit page marks the page it belongs with, and a page deeper down the page under the home it is
  in (`sectionOf` in `plugins/pluginIndex.ts`). Entries that open only in the classic interface are
  left out of both and stay on the home's rows. A top entry in another group ("Also in the menu")
  has no pages under it: it stays a single entry there, with no bar. A plugin whose top entry one of
  the interface's own pages stands for (the ZFS plugin) nests its pages under that page, and that
  page starts the bar. The breadcrumb stays.
- The routes are static: `/add-ons/$plugin/$page`, and `/add-ons/$plugin/$page/$item` for a page
  whose route has one parameter (an edit page's `:uuid`). `$plugin` and `$page` only select an
  entry of the index (the index's plugin `id` and page `slug`), so anything else is "not found".
  `$item` is only the validated value of that one parameter (UI-4).
- One shared renderer draws forms, tables, and add and edit forms, in our design and with our
  components. A save goes into the pending-changes banner, as every save does.
- A plugin call goes through the transport module by its entry in the index. The transport module
  checks the request against its schema before it sends it. The backend checks it again against its
  datamodel, as it does for every call.
- **A plugin page never makes a call that the built contract owns** (owner, 2026-12-24). The
  contract owns each call it has, and each service it has, except the plugin's own service when the
  contract holds a few of its calls (the ZFS plugin's `zfs` beside the contract's `Zfs`). OMV finds
  a service and a method whatever their case, so the transport module tests the names in lower case
  and refuses such a call before sending it. A page that makes one does not open here: the
  interface's own page or the classic one does that work. So the ZFS plugin's jobs, reports and
  settings open here, and its pool pages (create, replace, attach, offline, expand) do not.
- Every text is drawn as text (UI-2). Secret fields are masked and never stored (UI-5, UI-6).
  Destructive calls get the same confirmations as OMV's own (UI-8), whether their kind comes from a
  fragment or from the tool's reading.
- Plugin calls get checks at run time only, not compile-time types.

### 8.1 The plugin's Page setup page: correct, export, import

The tool can read a call wrongly. The administrator corrects it on a page, without a shell
(owner, 2026-12-21).

**Its name is Page setup.** Users never see the word "contract" (owner, 2026-12-21: "something
more identifiable and relatable"). A plugin's page setup is how Atrium UI draws that plugin's pages
and how it asks before each action. The page, its export file, `status` and every message use
"page setup". "Contract" and "fragment" stay the words of this design and the code.

**Where:** Add-ons > a plugin > **Page setup**, for administrators only. The page has one row for each
call that the plugin's pages make, and one row for each page.

**What each row shows:** the call, its kind (not destructive, `access`, `service` or `data`) and the
reason in words ("a delete action", "its PHP runs `wipefs`", "a background job"), the "what is lost"
sentence, and where each value comes from: the tool's reading, the packaged fragment, or a
correction.

**What the administrator can change:**

- A call's kind, its "what is lost" sentence and, for `data`, the field whose value the user types.
- Whether a call is read-only.
- Whether each page opens here or in the classic interface.
- The words of a label, help text or empty state.

They cannot add a call, change a request schema or widen a role. Those come only from the plugin's
own files, so a correction can never reach a call that the checks of section 7.2 would refuse.

**Making a confirmation weaker asks first.** A change that lowers a call's kind names the call and
says what changes: "Deleting a share will no longer ask you to type its name." Save, and the
correction takes effect for every user of this NAS.

**Order of precedence:** a correction, then the packaged fragment, then the tool's reading. **Reset**
removes the plugin's corrections and goes back to the other two.

**Export page setup** saves the plugin's full page setup as `<package>.page-setup.json`, in the fragment format of
section 4: every value, whatever its source. The browser builds the file from what the page already
shows and saves it, as the task output dialog saves its log, so no download endpoint is used
(UI-4). The file serves two purposes:

- A plugin's owner can package it as the plugin's fragment, as it is.
- An administrator keeps it before they reinstall the NAS. The corrections live in
  `/var/lib/openmediavault-atrium-ui/`, which OMV's configuration backup does not hold.

**Import page setup** reads a `.page-setup.json` file that the administrator chooses, in the browser, within a size
limit, and saves it as the plugin's corrections. The tool checks it as it checks a packaged
fragment (section 7.2). A file for another plugin, or for an OMV version it does not hold for, is
refused with the reason.

**After a plugin upgrade,** the trigger keeps each correction whose call, page or field still
exists. It sets aside the others, and the page and `status` list them. The tool tells an upgrade
by the correction's `pluginVersion`: a correction written for the installed version that names
something the plugin does not have tries to add it, and is refused whole.

**What this needs on the NAS.** The browser cannot write files on the NAS. So Atrium UI gains its own
small RPC service in OMV's engine, its first backend code. It has four methods, for administrators
only, each in the built contract like any other call:

- `AtriumUi.getPageSetup`: the plugin's page setup in effect, with each value's source.
- `AtriumUi.setPageSetupCorrections`: checks the package name against the installed plugins, writes the
  corrections, and runs the tool for that plugin. It returns the result of the checks.
- `AtriumUi.resetPageSetupCorrections`: removes them, and runs the tool.
- `AtriumUi.getPageSetupStatus`: what `status` prints.

**As built (slice 3).** Where the build differs from or adds to the design above:

- **The address is `/add-ons/<plugin>/page-setup`.** The tool reserves the slug `page-setup`: no
  plugin page gets it, and the index schema refuses it, so the static route can never hide a
  plugin's page.
- **Each dialog saves at once.** A change row and a page row each open a dialog; its Save sends the
  page setup in effect with that one change, and the page shows the tool's answer: the new page
  setup, or its reasons in words. A change that lowers a kind asks first, inside the dialog, so the
  edit stays when the administrator goes back.
- **The tool keeps only what differs.** It compares the corrections with the plugin's reading and
  packaged fragment and stores only the values that differ; a page setup that says what the plugin
  says removes the corrections file. A changed `destructive` object is kept whole.
- **`pluginVersion`.** A file without one, or with the installed version, is checked strictly and
  stored with the installed version. A file written for an older version keeps that version, so
  names the plugin no longer has are set aside rather than refused.
- **Export uses the saved page setup** (`pageSetup` of `AtriumUi.getPageSetup`), never unsaved edits.
  **Import** reads at most 256 KiB in the browser, checks JSON, the format and the package there,
  and asks first when the file lowers a kind; the tool checks the rest.
- **One writer at a time.** The tool takes a lock on its state directory for a correction, a reset
  and an index build, and writes the index again for the one plugin only.
- **The service.** `AtriumUi` runs the tool through `\OMV\System\Process` with each argument
  escaped, checks that the package is installed, and passes the corrections in a temporary file
  only root can read. CI runs `php -l` on it, and contract drift reads the repository's own
  datamodel beside OMV's.
- **The Add-ons row** links Page setup for a plugin in the index; a plugin's home page links it in
  its header, for administrators.
- **Packaging (slice 4):** the package installs the service and its datamodel, and activates
  openmediavault's `restart-engined` trigger, so the engine loads the service after an install and
  drops it after a removal ([06](../06-plugin-packaging.md#triggers)).

The alternative is to keep the corrections in each administrator's own store on the NAS
(`WebGui.setLocalStorageItem`), with no backend code. That store belongs to one user, so a
correction would hold only for the administrator who made it, and the tool and `status` would not
see it. This design does not take it.

### 8.2 The rule changes this needs (owner)

Approved by the owner on 2026-12-21 and made in `docs/05-security.md`, `docs/01-decisions.md`,
`docs/06-plugin-packaging.md` and `AGENTS.md`.

- **UI-4:** add "A plugin call is allowed only if it is in the plugin index that
  `omv-atrium-ui-plugins` published after its checks (plugin contracts, section 7.2)."
- **UI-10:** add "The transport module also reads the plugin index, with `GET`, from its one fixed
  path."
- **AGENTS rule 6:** a plugin page builds no `{service, method}` pair itself. The transport module
  takes the pair from the checked index.
- **AGENTS rule 7:** the plugin index is the second source of types, checked at run time.
- **D1 and 05-security, "What the plugin adds":** a root tool run by a package trigger that never
  reaches the network, one generated file, and the `AtriumUi` RPC service of section 8.1 with its
  four administrator-only methods. This ends "no PHP, no new backend methods".
- **06-plugin-packaging:** the package installs the tool, the trigger, the `plugins/` folder, the
  RPC service and its datamodel, and keeps the corrections in `/var/lib/openmediavault-atrium-ui/`.

## 9. Points settled on 2026-12-21

1. **Signing.** The owner asked for signed fragments. With every fragment inside its plugin's
   package, this design relies on apt's signature and `dpkg --verify` (section 5). Approved.
2. The path where a plugin packages its fragment (proposed:
   `/usr/share/openmediavault-atrium-ui/plugins.d/<package>.json`).
3. **The Page setup page needs backend code** (section 8.1): Atrium UI's own RPC service.
   Approved (D1).
4. The first plugins to see on the mock. Proposed: the owner's own plugins, and FTP from OMV's
   repository.
