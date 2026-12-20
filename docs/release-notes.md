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

Every page that comes with openmediavault, except Diagnostics > Performance statistics, which opens
in the classic interface. Pages that other plugins add open in the classic interface from
**Add-ons**.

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
- **Diagnostics:** system information, the report, system logs, processes and service status.
- **Your account:** password and settings, for every user.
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

### Known limits

- Diagnostics > Performance statistics stays in the classic interface. OMV keeps that history only
  as images, and showing them here would loosen the content security policy.
- Pages from other plugins stay in the classic interface.
- The interface is in English only.
