# Release notes

## 8.0.0

Release date: 2026-12-24 (pending the owner's sign-off).

The first release of Atrium UI, a new web interface for openmediavault 8. It installs beside the
classic interface and uses OMV's own backend, users, login and settings. A change you make in one
interface shows in the other. The [user guide](user-guide.md) tells how to install, open and remove
it.

This release is cut only when the release gate in
[docs/08](08-test-and-verification.md#release-gate) passes. The
[release checklist](release-checklist.md) records each item.

### Supported openmediavault versions

| Version       | State                                                                                                                                                                                                                                                                                                                                       |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 8.9           | Supported, and the lowest: the package needs `openmediavault (>= 8.9)`. The package test passes on a VM at 8.9.1 and at 8.9.4, and across the upgrade from 8.9.1 to 8.9.5. The contract drift check is clean against 8.9.1, 8.9.4 and 8.9.5. The VM browser suite passes at 8.9.1, 8.9.4 and 8.9.5 (row 2 of the release checklist).        |
| 8.6 to 8.8    | Not supported by this package. 8.6 was tested during development (on a VM at 8.6.1; the contract drift check is clean against 8.6.2), but OMV's repository no longer serves 8.6.x, so the release gate cannot install it. A NAS on 8.6 to 8.8 gets 8.9.4 from the same repository: apt upgrades openmediavault when it installs the plugin. |
| 7 and earlier | Not supported.                                                                                                                                                                                                                                                                                                                              |

### What the new interface does

Every page that comes with openmediavault opens in Atrium UI. An administrator sees every page;
another user sees only their own account pages. Pages that other plugins add open here too, when
they pass the checks of the plugin pages tool; the others open in the classic interface from
**Add-ons**.

- **Dashboard:** what needs you at the top, then live disk activity and storage use, a map of the
  system, disk temperatures, services, shortcuts, and a set-up checklist for a new NAS. The drawing
  of the NAS groups the drives by the pool, array or file system they belong to, marks the system
  disk, and draws each drive as what it is: hard disk, SATA SSD, M.2 SATA SSD, M.2 NVMe SSD, USB
  flash drive, or eMMC or SD card. The network band shows the ports that are set up first and
  counts spare ports in one line.
- **Storage:** disks and their health (S.M.A.R.T. overview, self-tests, set-up and settings), file
  systems and Add storage, RAID, ZFS (when the ZFS plugin is installed) with real snapshot space and
  an overdue scrub, and shared folders with their permissions. The menu lists each RAID array and
  ZFS pool, so another one is a click away. A pool's page lists the scrub jobs that cover it, and a
  ZFS file system's page lists its snapshot and replication jobs, including pull jobs.
- **Users and groups:** users, groups and their settings, drawn as the access each one has.
- **Services:** SMB, NFS, SSH, the Rsync server and Rsync jobs.
- **Network:** general settings, interfaces (with Add for bond, bridge, VLAN, Wi-Fi and port),
  firewall and proxy.
- **System:** date and time, monitoring, the web interface settings, notifications, certificates,
  updates, power, plugins and scheduled tasks.
- **Diagnostics:** system information, the report, system logs, processes, service status and the
  performance graphs.
- **Your account:** password and settings, for every user.
- **Pending changes:** a banner after you save, with Apply and Undo, shared with the classic
  interface.
- **Getting around:** a floating navy rail of the areas, each named when you point at it, with the
  current area's disc pressed in and gliding to the next; a hovered one stands out. Above a page's title, the whole way back
  ("ZFS › tank"). A page's blocks come in once when it opens; nothing moves when data refreshes,
  and nothing moves at all when the system asks for reduced motion.
- **One palette** in every area, with a faint tint of the brand's blue at the top of each page.
- **Light and dark themes**, a compact-rows choice, and pages that work on a phone.
- **Reports, not console dumps:** the S.M.A.R.T. report, RAID and ZFS details, file system
  details, the diagnostic report, certificate details, service status and plugin text pages show as
  sections, tables and value rows, with Show as text and Copy.
- **A loading screen** in the sign-in page's look, with the steps it waits for.
- **Plugins with several pages:** the pages sit under the plugin in the menu, and a bar under the
  title moves between them, also on a phone.
- **Staying in Atrium UI:** ZFS scrub and snapshot schedules, ZFS volumes, pool changes (cache, log,
  spare and special disks, a new data group, attach and detach), Find ZFS file systems, file
  permissions on a shared folder, a user's SSH keys and system groups, moving home folders, the NFS
  versions and remote logging all open here.
- **Forms** check each value with the contract's own rules before anything is sent, and every
  address in the interface is checked before a page uses it.

### Other plugins' pages

When a plugin is installed, upgraded or removed, the tool `omv-atrium-ui-plugins` reads the
plugin's own settings pages and publishes the pages that pass its checks. **Add-ons** opens them in
Atrium UI, in the same design and with the same confirmations. The tool reads from the plugin's own
files which actions delete or stop something, and how much each one loses.

- **Page setup:** an administrator opens **Add-ons >** the plugin **> Page setup** to see how the
  plugin's pages ask before an action, and to correct it. A correction holds for every user of the
  NAS and stays when the package is removed; a purge deletes it. Export saves the page setup to a
  file, and Import reads one back.
- **Graphs:** a plugin's graph pages show OMV's own graph pictures, one graph and one period at a
  time.
- **Status:** as root, `omv-atrium-ui-plugins status` lists each plugin, its checks, and why a page
  stays in the classic interface.

### Dashboard items

The dashboard shows the dashboard items of your plugins, one card per plugin, in an Add-ons area:
gauges, tables, tiles, single figures and graph pictures. **Your account > Choose dashboard items**
sets which items show and in which order, for Atrium UI's own sections too. The first time, the
choice comes from the dashboard of the classic interface. A notice names items that are new since
your last visit. This is for administrators; the choice is kept per user on the NAS.
An item that reads what Atrium UI already shows on its own pages, such as the ZFS plugin's pool
status, is not offered; Choose dashboard items names it under its plugin.

### The Classic link

**Classic** in the top bar opens the page you are on in the classic interface, in a new tab. A page
that the classic interface does not have opens its start page. On a phone, the item is in the
account menu. A page keeps its own link to the classic interface only for a task that Atrium UI
cannot do yet, named for that task.

### The help margin

Notes about a setting stand beside it, in the help margin, on a settings page that is wide enough
(a window of about 1280 pixels with the menu open). On a narrower window, and on list pages, the
notes are behind **Show help** in the title line. Rules and warnings that you must see stay in view
all the time. Create forms and dialogs start with their help shown. The choice is kept in your
browser.

### What stays in the classic interface

- Plugin pages that do not pass the checks of `omv-atrium-ui-plugins` (see the known limits below).
  They open from **Add-ons** in a new tab.
- Some tasks inside pages that Atrium UI has. Each page links to the task by name: downloading or
  clearing a log, a share's advanced SMB options and NFS root access, ZFS import, export and
  encryption, importing accounts, quotas, moving a shared folder that is in use, and a second
  sign-in step that Atrium UI does not offer.

### Security

- Atrium UI is exactly as secure as OMV's web layer, and no more. The user guide's section
  [What it does not change about security](user-guide.md#what-it-does-not-change-about-security)
  says what that means.
- Everything under `/ui/` is served with a strict content security policy, Trusted Types and the
  other headers of rule UI-1 ([docs/05](05-security.md)).
- Over plain HTTP, every page shows a notice that the connection is not encrypted.
- Actions that delete data ask you to type the name of what they delete.
- The package adds one small backend service, `AtriumUi`, for administrators only. It keeps the
  page setup corrections in `/var/lib/openmediavault-atrium-ui/`. A plugin page can call only that
  plugin's own services.

### Known limits

- Diagnostics > Performance statistics shows the graph images that openmediavault draws, as the
  classic interface does. OMV keeps that history only as images, so a graph shows no value under
  the pointer.
  An interface or a file system whose graph name has a character other than letters, digits, `-`
  and `_` (a VLAN such as `eth0.10`) shows a note instead of its graph; the classic interface
  shows it.
- A page of another plugin opens here only when Atrium UI can draw every part of it and it calls
  only that plugin's own services. Any other page opens in the classic interface: links to other
  sites or to a classic page that Atrium UI does not have, pages that call another package's
  service, a file to upload, a picture from the plugin (such as a QR code), markdown text, and
  graphs whose names come from the server's answer. A link in a table to another site or to a log
  download is left out of the page; the page itself opens. `omv-atrium-ui-plugins status` says why,
  for each page.
- Plugin dashboard items that are doughnut charts, text with markup, or that start a task or call
  another package stay on the classic dashboard.
- The words of other plugins' pages are in English, whatever their translations.
- The interface is in English only.
