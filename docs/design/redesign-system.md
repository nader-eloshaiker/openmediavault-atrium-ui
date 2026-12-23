# System: design spec

> **Superseded on help (2026-12-24).** Where this spec puts an explanation behind an (i), read a
> note (style guide 5.3, [help-margin.md](help-margin.md)): visible text in the page's help home,
> shown by "Show help". The (i) is retired from the interface.

Status (2026-12-17): **building, one pull request per page, on the owner's standing go-ahead**
(journal 2026-12-13 and 2026-12-17: "lets move to the next stage"; every method in section 11 cleared).
Order: Date and time, Monitoring, Workbench, Power, Notifications, Certificates, Updates, Plugins,
Scheduled tasks (section 13; its methods cleared by the owner on 2026-12-18).

Scope: the System menu's pages that come with OMV. Each takes the service page pattern of
[redesign-services.md](redesign-services.md) 2 (the header, the status said once, a picture beside the
title, settings rows, one save bar, the (i)) and the area's colour (system, slate). Facts about the
backend are from OMV's source (the readers' notes in section 11) and are checked on the test VM where
section 12 says so.

---

## 0. What the person needs from System

The System pages answer **is the NAS itself set up right, and is it up to date?** Most are visited
rarely: once at set-up (time, mail, certificates), then when something needs doing (updates, a
restart, a plugin). So each page opens on its answer (what is set now, and anything that needs
attention) and keeps its settings short.

Three of them hold the area's risky actions: Power (restart and shut down cut every connection),
Workbench (a port or HTTPS change moves this page) and Updates and Plugins (packages change, services
restart, a removal deletes a plugin's settings). Each says what will happen before it happens, in the
save bar or a confirmation, and follows the job the way the other long tasks do.

---

## 1. The pattern every System page follows

- **The header**: the page icon in the area's colour, the name (style guide 11.0: "Date and time",
  "Monitoring", "Web interface", "Power", "Notifications", "Certificates", "Updates", "Plugins"), the
  (i) with what is specific to openmediavault, the status line, and the picture to the right from
  1024px (under the status below that).
- **The status is said once**: one line with its label and the one fact that matters ("Synchronised
  with 2 time servers", "4 updates ready", "2 plugins installed").
- **Settings rows** (foundation 11), sized to their content. A warning that applies while a setting is
  on stays in view under its label.
- **One save bar** for the page, as on the service pages (services 2.4): every change counts, it says
  what a change cuts when it can cut something, and saving is read-change-write (the setting is read
  just before the write and only the changed fields are replaced). A save goes to the pending band like
  every other save, unless 7.4 says otherwise.
- **A task** (update, check for updates, install or remove a plugin, a changelog) runs in the job
  runner the other long jobs use, started from this page session only (UI-5).
- **A normal user** gets the "only administrators" page, and nothing is called (UI-4).
- **States**: loading as the header's skeleton and three rows; a read that fails says so in place of
  what it would show, with the server's message and "Try again".

---

## 2. Date and time (`/system/date-time`)

```
 [clock] Date and time (i)                               [time server] ▫━━ ▸ ━━▫ [nas]
 ✓ 14:32:07 Europe/Berlin   Synchronised with 2 time servers
 Time zone         [Europe/Berlin            ▾]
 Use time servers  [●━] On
 Time servers      [pool.ntp.org, time.example.org]
 Answers time to   [192.0.2.0/24]   (i)
```

- **The status** shows the NAS's own time, from `getTimeSettings.date.ISO8601`, counted on in the page
  each second (the reading is the server's; the page adds the elapsed time). The time zone follows it.
- **The picture**: `FlowPicture` from the time servers to the NAS, the join word "Time". Off: "Off" on
  a still cable, and the clock alone.
- **Time zone**: a searchable choice of `getTimeZoneList`, grouped by region (the part before the first
  "/"). The current zone first.
- **Time servers**: a list field, comma-separated on the wire. Required while "Use time servers" is on.
- **Answers time to** (`ntpclients`): addresses or networks that may ask this NAS for the time, empty
  for none. Shown only while time servers are on. Always sent ("" when empty).
- **A time zone change** says in the save bar: "Changes the time zone. Times in logs and schedules
  follow it after you apply."
- `System.setDate` is not used: with time servers off the clock is set in the classic interface.

## 3. Monitoring (`/system/monitoring`)

- **One switch**, "Collect performance statistics", in the header.
- **The picture**: a small line drawn across a chart frame while it is on; flat and "Off" while off.
- **Turning it off** says in the save bar: "Stops collecting performance statistics after you apply.
  The charts keep what is already collected." (OMV does not delete the data, read from source; checked
  on the VM.)
- The dashboard's live figures do not depend on it (they are sampled by the page, A7).

## 4. Web interface (`/system/workbench`)

The settings of the web server both interfaces are served by.

```
 [browser] Web interface (i)                             [this browser] ▫━━🔒━━▫ [nas]
 ✓ HTTPS on port 443, plain HTTP on port 80   Signs out after 5 minutes idle
 Port (HTTP)           [80   ]
 Secure connection     [●━] HTTPS
   Port (HTTPS)        [443  ]
   Certificate         [nas.example.org, valid until 2027-06-01 ▾]
   HTTPS only          [━●] Off
 Sign out when idle    [5 minutes ▾]
```

- **The picture**: this browser and the NAS, the cable with a lock while this page is on HTTPS.
- **Refusals** (the save bar's button stays off, the row says why): the two ports the same; HTTPS on with
  no certificate; HTTPS only with HTTPS off.
- **A change that moves this page** (the port this page uses, HTTPS turned off while on it, HTTPS only
  while on plain HTTP): the save bar says "After you apply, this page stops answering at this address.
  Open it at https://nas.example.org:8443/ui/." and its button is "Review the change…". The dialog
  repeats it, with the new address as a link (built from this page's host name and the new port and
  scheme; nothing from a reply or a URL, journal Q7) and the typed confirmation "Type move to confirm".
- **Sign out when idle**: Off (0), 1, 2, 3, 4, 5, 10, 15, 30 and 60 minutes and 1 day, as OMV offers.
  Off and 1 day carry a warning under the row: "Anyone at this browser stays signed in."
- The certificate list comes from Certificates (6); "Manage certificates" links there.

## 5. Power (`/system/powermgmt`)

```
 [power] Power (i)                                   [week strip: Mo Tu We Th Fr Sa Su]
 ✓ Up 12 days   Restart needed after updates                    ▲ restart Su 03:00
 [Restart…]  [Shut down…]  [Standby…]
 Power button          [Shut down ▾]
 Standby means         [Suspend ▾]
 CPU speed             [schedutil ▾]
 Scheduled             Restart, every Sunday at 03:00          [Add…]
```

- **The status**: the uptime and, when OMV reports it (`getInformation.rebootRequired`), "Restart
  needed after updates" in the warning label.
- **The picture**: a week strip with each scheduled job as a mark on its day and hour (restart,
  shut down, standby glyphs); with none, the strip is empty and says "Nothing scheduled".
- **Restart, Shut down, Standby** are buttons (Restart is the accent only while a restart is needed).
  Each opens a confirmation:
  - Restart: "Restart the NAS? Every connection stops: shared folders, copy jobs and this page. The NAS
    is back in a few minutes." With changes not applied: "Changes not applied stay not applied."
  - Shut down: "Shut down the NAS? It can be turned on again only at the NAS itself." Typed confirmation
    "Type shut down to confirm".
  - Standby names what OMV will do (`standbymode`): "suspend", "hibernate", or "shut down" when that is
    all the NAS can do.
  - After the call (with `delay: 0`) the page shows a full-page state: "Restarting…" and checks
    `System.noop` every 5 seconds; when the NAS answers again the session has ended, so sign-in shows
    with "The NAS restarted. Sign in again." Shut down: "The NAS is shutting down." and no check.
- **Power button**: Nothing, Shut down, Standby. **Standby means**: the modes
  `enumerateStandbyModes` offers (Shut down, Suspend, Hibernate). **CPU speed**: "Not managed" (""),
  then the governors `getCpuGovernors` offers, schedutil marked "Recommended".
- **Scheduled**: the power jobs as rows (the action, when in words, on or off). Add and change in a
  dialog: the action, when (a day and time, every day, every week on a day, every month on a date),
  and on or off. Deleting asks. The save bar counts job changes with the settings, and they reach the
  NAS only after Apply, as everything else here.
- `standbymode` is always sent with `PowerMgmt.set` (OMV stores it though its method does not list it).

## 6. Notifications (`/system/notification`)

```
 [envelope] Notifications (i)                     [nas] ▫━━ ✉ ━━▫ [mail server] ▫━━▫ [inbox]
 ✓ On   Mail to admin@example.org through smtp.example.org
 [Send a test message]
 Mail server   [smtp.example.org] Port [587] Encryption [STARTTLS ▾]
 Sign in       [●━] As [notify@example.org]  Password [••••••••]
 From          [nas@example.org]
 To            [admin@example.org]  Also to [ ]
 What to send  ☑ Sign-ins  ☑ Disk health  ☑ Updates  ☐ Processes ...
```

- **The picture**: the NAS, the mail server and an inbox; an envelope travels once when a test message
  is sent.
- **The password**: OMV returns the stored password with the settings and needs it again on every save.
  The transport omits it from the reply (`x-omv-omit`, as the Wi-Fi and proxy passwords) and reports only
  whether one is stored. While sign-in is on, the save bar asks for it again ("Type the mail password to
  save"), as the proxy's does.
- **What to send**: the events `Notification.getList` returns, by OMV's own titles, grouped by type. A
  save always sends the whole list (an event left out is turned off).
- **Send a test message**: on only while the saved settings are applied (OMV refuses while mail changes
  wait). It says "Sent. Check the inbox of admin@example.org; a message can take a minute or land in
  spam." OMV's error is shown as it comes.
- Turning notifications off says in the save bar: "Stops all mail from the NAS: disk health, updates
  and sign-in warnings."

## 7. Certificates (`/system/certificate`)

Two tabs: **HTTPS certificates** and **SSH keys**.

- **HTTPS certificates**: rows with the name (the subject's common name, else the tags), "In use by the
  web interface" when used (`_used`), and the validity as a bar from start to end with today marked.
  Expired is the critical label; within 30 days the warning label.
- **Create**: a dialog with the name (the NAS's host name filled in), how long (1, 2, 5 or 10 years),
  the key size (4096 or 2048), country and the optional organisation fields behind "More". **Import**: the
  certificate and its private key, pasted or from a file. Both add a row marked "Not applied yet".
- **Details**: OMV's own text of the certificate, after Apply (OMV refuses while certificates wait).
- **SSH keys**: rows with the tags and "Used by a copy job" when used. Create (Ed25519 first, RSA), import
  (private and public key), change the tags, copy the public key.
- **Delete** (both tabs): refused while in use, with where. Otherwise a confirmation: "Delete the
  certificate nas.example.org? Its private key is deleted with it."
- Every reply that carries a private key has it omitted in the transport (`x-omv-omit`): create, set,
  delete and their SSH forms.

## 8. Updates (`/system/updatemgmt`)

```
 [package] Updates (i)                                                 [box ↑ 4]
 ⚠ 4 updates ready   Checked 2 hours ago                        [Check now] [Install 4 updates…]
 openmediavault          8.6.1 → 8.6.2    Debian / stable    Changelog
 linux-image-amd64       6.12.4 → 6.12.6  ...
 Settings: Security updates install by themselves [●━]   Notify me [Daily ▾]
           Also offer  ☐ Pre-release updates  ☐ Community-maintained updates
```

- **The list**: `Apt.enumerateUpgraded`, one row per package: the name, the old and new version, where
  from, the summary under the name, and "Changelog" (a task; its text in a panel). New packages say
  "New". Search over the rows.
- **Check now**: `Apt.update` in the job runner. OMV refuses while update settings wait to be applied;
  the button then says so and links to the band.
- **Install N updates…**: a confirmation: "Install 4 updates? Services may restart, and this page may
  lose its connection for a moment." Then `Apt.upgrade` in the job runner, with its output. If the
  connection drops while it runs, the page says "Checking whether the updates finished…", reads again
  until the NAS answers, and shows the list as it is then. A restart needed afterwards shows on the
  status line with "Restart…" to Power.
- **Never installs a selection**: OMV installs all updates together (as the classic interface does).
- **Settings**: the security updates and how often to notify go to the band; the pre-release and
  community repositories apply at once (OMV applies them in the same call), so that row has its own
  save with "Applies at once, then checks for updates".
- **Before the first check**: "Not checked yet" and Check now in the accent (OMV has no list yet).

## 9. Plugins (`/system/plugins`)

```
 [puzzle] Plugins (i)
 ✓ 3 installed   41 available   Checked 2 hours ago                        [Check for new plugins]
 [Installed] [Available] [All]    Search [         ]
 openmediavault-zfs      7.1.2   Storage   ZFS file systems and pools        ✓ Installed  [Remove…]
 openmediavault-nut      7.0.4   Power     UPS support                                   [Install…]
```

- **Rows** from `Plugin.getList`: the name, version, section, summary, and Installed. The details
  (description, maintainer, homepage, size) open under the row.
- **Install…**: "Install openmediavault-nut? It may restart services. Its pages open in the classic
  interface." Then `Plugin.install` in the job runner; when it ends, the list and the menu read again.
- **Remove…**: "Remove openmediavault-zfs? Its settings are deleted with it, and packages only it used are
  removed. Data in shared folders stays." Typed confirmation with the plugin's short name. Then
  `Plugin.remove` in the job runner.
- A plugin's own pages are not built here: they open in the classic interface (journal 2026-11-24).
- No upload of a package file.

## 10. Navigation

The System menu keeps OMV's order and names its pages as in section 1. Built pages replace their
classic links one slice at a time.

## 11. Methods

Cleared by the owner on 2026-12-17 (none on the private review list): System.getTimeZoneList,
setTimeSettings, getCpuGovernors, reboot, shutdown, standby, noop; WebGui.setSettings; PowerMgmt.get, set,
enumerateStandbyModes, getScheduleList, getScheduledJob, setScheduledJob, deleteScheduledJob;
PerfStats.get, set; EmailNotification.set, sendTestEmail; Notification.getList, setList;
CertificateMgmt.getList, getDetail, create, set, delete, getSsh, createSsh, setSsh, deleteSsh;
Apt.enumerateUpgraded, update, upgrade, getChangeLog, getSoftwareSettings, setSoftwareSettings,
getUpdatesSettings, setUpdatesSettings; Plugin.getList, install, remove. Cleared on 2026-12-18 for
Scheduled tasks: Cron.getList, get, set, delete, execute; UserMgmt.enumerateAllUsers. Already in the
contract:
System.getTimeSettings, getInformation; WebGui.getSettings; EmailNotification.get;
CertificateMgmt.getSshList.

Not used: Plugin.upload and Apt.upload, Apt.install (OMV's own page installs all together),
System.setDate, CertificateMgmt.copySshId (changes another computer without checking its key), running
a power job now (PowerMgmt.executeScheduledJob), System.suspend and hibernate (Standby covers them).

## 12. To check on the test VM

1. `Apt.getUpdatesSettings` answers (its inner call may be missing an argument).
2. What `Exec.getOutput` answers while and after `Apt.upgrade` restarts the web server.
3. That `Apt.update` refreshes the plugin list as well as the updates.
4. That `CertificateMgmt.create` accepts `comment`, and the refusal text of a delete while in use.
5. `PowerMgmt.set` stores `standbymode`.
6. That turning monitoring off keeps the collected data.

## 13. Scheduled tasks (`/system/cron`)

```
 [calendar] Scheduled tasks (i)                                   [schedule ─ runs ─ NAS]
 ✓ 4 scheduled tasks   3 on
 3 run as root, with full rights over the NAS.
 [+ Add a scheduled task]
 Every day at 3:00 AM (NAS time)                                       as root   ✓ On   >
 /srv/scripts/backup-photos.sh --quiet
 backup
```

- **The list**: `Cron.getList` with the user-defined kind only (power jobs belong to Power). Each row
  says when the task runs in words, its command in monospace (cut at the row's end), its tags, the
  account and on or off. The whole row opens the task. Empty: "No scheduled tasks yet" and "Add a
  scheduled task".
- **Add and edit**: `/system/cron/add` and `/system/cron/$uuid` (the UUID only, checked against the
  pattern; a value that fails it calls nothing). Settings rows, one save bar and the question before
  leaving: on or off; when it runs; the account it runs as (`UserMgmt.enumerateAllUsers`, root first,
  then people, then system accounts); the command (one line, monospace); mail the output; tags (the
  classic interface's comment). `Cron.get` also answers for power jobs: any task that is not of the
  user-defined kind reads as "This scheduled task no longer exists". An edit reads the task just before
  the write and replaces only what changed. Every save goes to the pending band; a save that leaves a
  command running as root says so in the bar.
- **When it runs**: the frequency first (at times I choose, cron's own hourly to yearly, at every
  restart). For times I choose, each part (minute, hour, day of the month, month, weekday) is every,
  every N (minute, hour and day only, as OMV stores it) or set values on a grid. Under the parts, the
  schedule in words, live, and the cron line in small type. A value set elsewhere that the grid cannot
  show (a range) is shown as stored and kept until that part is changed.
- **Run now…**: a confirmation that names the command and the account ("Runs `<command>` as root
  now"); the task's name is typed (UI-8: `Cron.execute` is data-destructive; 2026-12-21; it was the
  word "run", for root only). Then `Cron.execute` as a task, its output streamed into a log under
  the button; the end says the command finished, or its exit code, and the output stays until
  Dismiss. While cron has pending changes OMV refuses to run a task, so a line replaces the button:
  "Apply the pending changes before you run this task." `Cron.execute` is not called then. With unsaved
  changes on the page the button waits for the save.
- **Delete task…**: typed confirmation with the first tag, or the program's name when there is none.
  It says the task stops running once the change is applied and its schedule, account, tags and mail
  setting go; the command and any script it uses on the NAS stay. `Cron.delete` goes to the band.
- **Contract**: `Cron.set` takes the user-defined kind only, a command of one line (OMV writes it into a
  script line by line) and anchored schedule patterns, tighter than OMV's. `Cron.execute` is marked
  destructive (data): it runs any command as the task's account.
