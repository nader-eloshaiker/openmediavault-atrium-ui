# Release notes

## 8.0.0 (not released yet)

The first release of Atrium UI, a new web interface for openmediavault 8. It installs beside the
classic interface and uses OMV's own backend, users, login and settings. The
[user guide](user-guide.md) tells how to install, open and remove it.

This release is cut only when the release gate in
[docs/08](08-test-and-verification.md#release-gate) passes. The
[release checklist](release-checklist.md) records each item.

### Supported openmediavault versions

| Version       | State                                                                                                                                                                                 |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 8.6           | Supported. The package needs `openmediavault (>= 8.6)`. Tested on 8.6.1.                                                                                                              |
| 8.7           | Not declared yet. The package installed and served its pages on 8.7.0, but the contract drift check and the integration suite have not run against it.                                |
| 8.8 and 8.9   | Not declared yet. The contract drift check is clean against 8.9.4, and the SSH key dialog offers the key types that 8.8.4 introduced. The integration suite has not run against them. |
| 7 and earlier | Not supported.                                                                                                                                                                        |

### What is in it

Every page that comes with openmediavault. Pages that other plugins add open here too, when they
pass the checks of the plugin pages tool; the others open in the classic interface from **Add-ons**.

- **Dashboard:** the NAS front with disk activity, storage use, disk temperatures, services and a
  set-up checklist for a new NAS.
- **Storage:** disks and their health (S.M.A.R.T. overview, self-tests, set-up and settings), file
  systems and Add storage, RAID, ZFS (when the ZFS plugin is installed) and shared folders with
  their permissions.
- **Users and groups:** users, groups and their settings, drawn as the access each one has.
- **Services:** SMB, NFS, SSH, the Rsync server and Rsync jobs.
- **Network:** general settings, interfaces (with Add for bond, bridge, VLAN, Wi-Fi and port),
  firewall and proxy.
- **System:** date and time, monitoring, the web interface settings, notifications, certificates,
  updates, power, plugins and scheduled tasks.
- **Diagnostics:** system information, the report, system logs, processes, service status and the
  performance graphs.
- **Your account:** password and settings, for every user.
- **Other plugins' pages:** whenever a plugin is installed, upgraded or removed, the tool
  `omv-atrium-ui-plugins` reads the plugin's own settings pages and publishes the pages that pass
  its checks. **Add-ons** opens them here, in the same design, with the same confirmations. An
  administrator can correct how a plugin's pages ask before an action, on the plugin's **Page
  setup** page.
- **Pending changes:** a banner after you save, with Apply and Undo, shared with the classic
  interface.
- **Light and dark themes**, a compact-rows choice, and pages that work on a phone.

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
  only that plugin's own services. Any other page opens in the classic interface: graphs, links to
  other sites or to another part of the interface, pages that call another package's service, a
  file to upload, a picture from the plugin (such as a QR code) and markdown text.
  `omv-atrium-ui-plugins status` says why, for each page.
- The words of other plugins' pages are in English, whatever their translations.
- The interface is in English only.
