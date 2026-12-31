# Atrium UI user guide

Atrium UI is a new web interface for openmediavault 8. It is an unofficial community plugin. It does
not come from the openmediavault project.

It installs beside OMV's own interface, which this guide calls the classic interface. Both
interfaces use the same backend, the same users and the same settings. A change you make in one
shows in the other.

## Install

1. Make sure the NAS runs openmediavault 8.9 or later.
2. Log in to the NAS as root (at its keyboard, or with `ssh root@NAS_HOST`) and run:

   ```sh
   wget -O - https://nader-eloshaiker.github.io/openmediavault-atrium-ui/install | bash
   ```

   The script adds the plugin's signed package repository and installs `openmediavault-atrium-ui`
   from it. The repository is pinned: apt takes only this plugin from it, never another package.
   New betas then show up in **System > Update Management**.

To install by hand instead, download the `.deb` and `SHA256SUMS` from the
[releases page](https://github.com/nader-eloshaiker/openmediavault-atrium-ui/releases). Check the
download with `sha256sum -c --ignore-missing SHA256SUMS`, then run
`apt install ./openmediavault-atrium-ui_<version>_all.deb` as root. The package adds the same
repository. With the GitHub CLI,
`gh attestation verify openmediavault-atrium-ui_<version>_all.deb --repo nader-eloshaiker/openmediavault-atrium-ui`
also checks that the project's release workflow built the file.

The install adds static files, one nginx location, the menu entry, the plugin pages tool, the apt
source of its own signed repository and one
backend service for administrators (see "What it does not change about security" below). It starts
no daemon and adds no user, no port and no setting. If the nginx test fails during the install, the
package removes its location again and tells you why, and OMV's site keeps working.

## Open it

Use one of these:

- In the classic interface, click **New web interface** in the menu. It opens in a new tab.
- Type the address yourself. Start from the address you use for the classic interface. Keep its
  `http://` or `https://`, its host name or IP address, and its port, if it has one. Delete everything
  after that, including the `#/...` part, and add `/ui/`:

  | Classic interface                         | Atrium UI                          |
  | ----------------------------------------- | ---------------------------------- |
  | `http://192.0.2.10/#/dashboard`           | `http://192.0.2.10/ui/`            |
  | `https://nas.example.org/#/storage/disks` | `https://nas.example.org/ui/`      |
  | `https://nas.example.org:8443/#/`         | `https://nas.example.org:8443/ui/` |

  Atrium UI pages have plain addresses, without `#`, for example `/ui/storage/disks`.

Bookmark a page if you like: every page has its own address.

## Sign in

Sign in with the same user name and password as in the classic interface. Atrium UI uses OMV's own
login and OMV's own session:

- If you are signed in to the classic interface, you are signed in here too, and the other way
  round.
- Signing out in one signs you out of both.
- The session ends after the idle time set in OMV (**System > Web interface**). Atrium UI does not
  keep it open for you.
- A second factor, if your NAS uses one, works as in the classic interface.

An administrator sees every page. Another user sees only their own account pages: their password and
their settings.

## What it covers

Every page that comes with openmediavault opens in Atrium UI. **Diagnostics > Performance
statistics** shows the graphs that openmediavault draws from the statistics it collects: CPU, load,
memory, network traffic, file system usage and uptime, for the last hour, day, week, month or year.
**Redraw graphs** draws them now; openmediavault also draws them every 15 minutes by default. When
the statistics are off, turn them on in **System > Monitoring**.

**Add-ons** lists the plugins you installed. Their pages open in Atrium UI when Atrium UI can draw
them: it reads each plugin's own settings pages when the plugin is installed, upgraded or removed.
Other pages open in the classic interface in a new tab. If a page you need is not here, use
**Classic** in the top bar: it opens the page you are on in the classic interface. On a phone, it is
in the user menu.

As an administrator, open **Add-ons >** the plugin **> Page setup** to see how its pages ask before
an action, and to correct it. Your corrections hold for every user of the NAS. In a shell, as root,
`omv-atrium-ui-plugins status` lists each plugin, its checks and why a page stays in the classic
interface.

## Pending changes

Atrium UI saves settings the way OMV does. After you save, a banner shows that changes are waiting.
Click **Apply** to put them into effect, or undo them. Changes that you save in the classic interface
show in the same banner.

## Things to know

- **Use HTTPS.** Over plain HTTP, your password and everything on the page cross the network
  unencrypted. Atrium UI then shows a notice on every page, with a link to **System > Web
  interface**, where you turn HTTPS on.
- **Display choices.** Choose the theme in the user menu. Atrium UI keeps the theme and a few other
  display choices, such as compact rows, in your browser. It keeps nothing else there.
- **Confirmations.** An action that deletes data asks you to type the name of what it deletes. The
  dialog says what you will lose.

## What it does not change about security

Read this before you rely on Atrium UI.

- **Atrium UI is exactly as secure as OMV's web layer, and no more.** Login, sessions, permissions
  and the checks on every setting are OMV's. Atrium UI is a new client of the same backend, not a
  new backend.
- **The classic interface stays installed and reachable.** Atrium UI does not replace it, turn it
  off or protect it. Anything that affects the classic interface still affects your NAS.
- **Both interfaces share one web address and one session.** A weakness in the classic interface can
  reach Atrium UI too.
- **Known weaknesses of OMV's web layer are not fixed by this plugin.** They are fixed upstream.
  [docs/05-security.md](05-security.md#inherited-and-not-fixable-here) lists them by class.
- **OMV's defaults still apply.** A new NAS has a default administrator password and serves its
  interface over HTTP. Change the password and turn on HTTPS.

What Atrium UI adds is small: static files, one nginx location for `/ui/` with stricter browser
security headers than OMV's own pages, the menu entry in the classic interface, and the plugin pages
tool `omv-atrium-ui-plugins` with its one generated file. It adds one backend service, `AtriumUi`,
for administrators only, that keeps the page setup corrections. It adds no daemon, no user and no
port. It does not change any file of openmediavault.

The interface itself is built not to make things worse:

- It shows names, comments, logs and messages from the NAS as text, never as markup.
- It loads nothing from other sites: no fonts, analytics or update checks.
- An address only chooses which page to show. Opening a link never changes a setting.
- It asks before a change that loses something, and says what is lost. Where files or data can be
  lost, you type the name of what is affected first.
- It stores no password, session or server data in the browser.

## Remove it

Remove the package `openmediavault-atrium-ui` from **System > Plugins**, or with
`apt remove openmediavault-atrium-ui`. This removes the files, the nginx location and the menu entry.
OMV's settings and the classic interface are unchanged, because Atrium UI never changed them.

`apt remove` keeps your page setup corrections and the plugin's package repository, so a reinstall
finds them. To delete them too, purge the package: `apt purge openmediavault-atrium-ui`.
**System > Plugins** purges.

## Problems and questions

- Say which version you run. Atrium UI shows it under **About this interface** in the account
  menu (top right), with a link to what is new in it.
- Report a problem or ask for a feature on the project's GitHub issues page.
- Report a security problem privately, as [SECURITY.md](../SECURITY.md) explains. Do not open a
  public issue for it.
