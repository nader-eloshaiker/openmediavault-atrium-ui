# The OMV 8 test VM

A disposable openmediavault 8 server for the checks that only a real backend can show (see `AGENTS.md`, rule 8). It runs on a Mac with Apple silicon, in [Lima](https://lima-vm.io/) with Apple's Virtualization framework (`vmType: vz`). Everything about it is in this folder, so you can change it and build it again with one command.

| File | What it does |
| ---- | ------------ |
| `omv8.yaml` | The Lima template: Debian 13 arm64 generic cloud image, 2 CPUs, 4 GiB, a 20 GiB system disk, five blank 8 GiB data disks, a network address the Mac can reach. Its boot script sets the hostname, root's SSH key, disk serial numbers and the network names. |
| `build.sh` | Builds the VM from nothing to the "fresh" state and saves that as the snapshot `fresh`. |
| `provision-omv.sh` | Runs inside the VM, once, for `build.sh`: installs OMV and sets it up. |
| `snapshot.sh`, `restore.sh` | Save and restore the VM. |
| `lib.sh` | Settings the scripts share. |

## What "fresh" holds

- openmediavault 8 (the current release, from OMV's `install.sh`), omv-extras and openmediavault-2fa-totp.
- The stock `admin` and three test accounts: an administrator, a normal user and a user with two-step sign-in (TOTP). Their names, passwords and the TOTP secret come from the env file (`$ATRIUM_UI_ENV`, by default `~/.config/atrium-ui/test.env`), never from this repository.
- HTTPS on with a self-signed certificate (CN `omv8test`), not forced. Sessions end after 5 minutes.
- The power button shuts the VM down (OMV's default is to ignore it). This is the only setting that differs from a stock install.
- Nothing pending, no file systems, no shared folders.
- Disks: `vda` is the system disk; `vdb` to `vdf` are the five blank data disks. They have the `/dev/disk/by-id/` names `virtio-omv8-system` and `virtio-omv8-data1` to `virtio-omv8-data5`. OMV's disk list also shows `vdg`, a read-only 196 KiB disk: Lima's cloud-init seed, which it needs on every boot. Never use it in a test; OMV does not offer it for a file system.
- Network: `lima0` has the address the Mac reaches (the vzNAT network); `eth0` is Lima's own network.
- Root logs in over SSH with your key only; root has no password.

Not installed: openmediavault-md, openmediavault-zfs and this plugin's package. Install what a test needs, after a snapshot.

## Build it

You need Lima (`brew install lima`) and the env file. `OMV_SOURCE_DIR` in the env file, if set, names an openmediavault checkout whose `install.sh` is used; without it, `install.sh` is downloaded.

```sh
tools/vm/build.sh            # the first time
tools/vm/build.sh --replace  # again: deletes the VM and its data disks first; snapshots stay
```

It takes about ten minutes. At the end it prints the VM's address: put it in `NAS_HOST` in the env file. Lima keeps the same MAC address for the same instance name, so the address normally stays the same after a rebuild (see below). A rebuild makes a new SSH host key, so remove the old one from your known-hosts file.

Lima keeps its files in `LIMA_HOME`. The scripts use `~/VirtualMachines/lima` when it is not set; set it in your shell too (for example in `~/.zshenv`), so that `limactl` finds the same VMs.

## Use it

```sh
limactl start omv8           # boots in a few seconds
limactl stop omv8            # or, when OMV is busy: limactl shell omv8 sudo poweroff
ssh root@$NAS_HOST           # or an alias in ~/.ssh/config
limactl shell omv8           # Lima's own login (user lima), through Lima
```

## Snapshots

Lima's vz driver has no snapshots. `snapshot.sh` stops the VM and copies its folder and data disks with APFS clones (`cp -c`): it takes seconds and uses space only for blocks that change later.

```sh
tools/vm/snapshot.sh                  # list the snapshots
tools/vm/snapshot.sh before-raid      # save the current state; the VM is left stopped
tools/vm/restore.sh fresh --start     # go back to "fresh" and start the VM
```

`restore.sh` keeps the state it replaces once, as `$LIMA_HOME/_snapshots/omv8/.before-restore`, until the next restore.

## Why some things are as they are

- **Disk serial numbers.** Lima's virtio disks have no serial number, so Linux makes no `/dev/disk/by-id/` names, and OMV's RAID and ZFS pages and `tools/contract-capture` need them. A udev rule from the template's boot script gives each disk a fixed serial by its PCI slot.
- **cloud-init is removed.** The `openmediavault` package conflicts with `cloud-init`, so installing OMV removes it. Lima runs its boot script through cloud-init, and `limactl start` waits for that script. A systemd unit, `omv8-lima-boot.service`, runs the same script once cloud-init is gone. `build.sh` restarts the VM after the install to prove that it starts.
- **Clean stops.** `limactl stop` presses the VM's power button and, after 30 seconds, ends the VM by force. A forced end loses data not yet written to disk; it once cut apt's package lists in half. OMV ignores the power button by default, so the build sets it to "Shut down". A busy OMV (just after the install, or with a long job running) can still take longer than 30 seconds, so `snapshot.sh`, `restore.sh` and `build.sh` shut the guest down from inside and wait up to 3 minutes, and they fail if a stop was forced.
- **nfsdcld.** Debian 13's `nfsdcld` (nfs-utils 2.8.3) spins at high CPU and floods the journal once the NFS server stops, for example when OMV turns NFS off. A drop-in (`PartOf=nfs-server.service`) stops it with the NFS server; without it, a shutdown took longer than Lima waits.
- **Network names.** cloud-init names the network cards through a netplan file, which OMV replaces when it applies network changes. `.link` files keep the names. The netplan file is written again without `nameservers:`, because OMV 8.9's first database fill fails on that key.
- **Lima's user.** Lima logs in as `lima`, with user and group id 850. OMV lists only ids from 1000, so it does not show. OMV's SSH server lets in only root and the `_ssh` group, so `lima` is a member of `_ssh`.
- **The address.** The VM asks DHCP with an id made from its MAC address (`DUIDType=link-layer` for networkd), not from `/etc/machine-id`, which is new on each build. So a rebuild keeps the address.
- **No QEMU guest agent.** The VM does not run in QEMU, so the agent has nothing to talk to.
- **Plain mode.** No host folders, no port forwarding (OMV's ports 80 and 443 are not forwarded to your Mac's loopback), no containerd.
