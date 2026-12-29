#!/bin/sh
# SPDX-License-Identifier: GPL-3.0-or-later
#
# on-target.sh: the state the VM browser suite needs, made ON A DISPOSABLE OMV 8 TEST VM as root.
# Copied there and started by run.sh; never run it on a server that matters. Every step looks first
# and changes only what is missing, so it can run again at any time.
#
#   on-target.sh provision        - no automatic package changes during a run (the apt timers off);
#                                 - openmediavault-md and openmediavault-zfs from the VM's own
#                                   repositories, with ZFS's module built against the kernel's
#                                   headers: when the running kernel's headers are no longer in
#                                   the repositories, the newest kernel is installed with its
#                                   headers and the script exits 3 for run.sh to boot into it;
#                                 - an EXT4 file system "atrium-data" on the first data disk (sda),
#                                   mounted through OMV, with a shared folder "media" on it;
#                                 - SMB on, as on a NAS in use (the first start of Samba, right after
#                                   it is turned on, was seen to race with its own restart on this
#                                   VM, which a journey would then report as "not running");
#                                 - two extra Ethernet ports, enp7s0 and enp8s0, joined to a network of
#                                   their own (198.51.100.0/24, a documentation range) in a network
#                                   namespace, with a DHCP server there that offers no gateway and no
#                                   name server, so the VM's own route stays as it is;
#                                 - nothing pending in OMV;
#                                 then prints the scratch disks for the suite as `export` lines.
#   on-target.sh tfa-admin        an administrator with a second factor; its name, password and TOTP
#                                 secret are read from standard input (run.sh passes them).
#   on-target.sh second-pass      a ZFS pool "tank" made by hand (a mirror of the last two scratch
#                                 disks, with the file system tank/media), and OMV's session timeout
#                                 at 2 minutes, the old value kept; prints ATRIUM_UI_VM_ZFS_POOL.
#   on-target.sh second-pass-end  the pool destroyed and its disks wiped, the session timeout back.
#
# The five data disks are sda to sde. The first holds the data file system; the other four are the
# suite's scratch disks, which its RAID, ZFS, file-system, shares, services and wipe journeys erase
# and leave empty. A pool that stays through a run would need two more, hence the second pass.
set -eu
export DEBIAN_FRONTEND=noninteractive
MODE=${1:-provision}

DATA_DISK=sda
LABEL=atrium-data
SHARE=media
POOL=tank
LAB_NS=atrium-lab
LAB_PORTS="enp7s0 enp8s0"
LAB_SCRIPT=/usr/local/sbin/atrium-ui-vm-lab
LAB_UNIT=/etc/systemd/system/atrium-ui-vm-lab.service
STATE=/var/lib/atrium-ui-vm-provision
NEW_UUID=fa4b1c66-ef79-11e5-87a0-0002b3a176b4
LOG=$(mktemp /tmp/atrium-ui-vm-provision.log.XXXXXX)
trap 'rm -f "$LOG"' EXIT

ok() { echo "  ok    $*"; }
made() { echo "  made  $*"; }
step() { echo; echo "== $*"; }
die() { echo "  FAIL  $*" >&2; exit 1; }

[ "$(id -u)" = 0 ] || die "run as root"
case "$(dpkg-query -W -f='${Version}' openmediavault 2>/dev/null || :)" in
    8.*) ;;
    *) die "this is not an OMV 8 system" ;;
esac

# omv-rpc as the administrator; fails on an error reply. The reply goes to stdout.
rpc() { # rpc <service> <method> [json]
    if [ $# -ge 3 ]; then
        out=$(omv-rpc -u admin "$1" "$2" "$3" 2>&1) || die "$1.$2 failed"
    else
        out=$(omv-rpc -u admin "$1" "$2" 2>&1) || die "$1.$2 failed"
    fi
    case "$out" in
        *'"error":{'*) die "$1.$2 answered an error" ;;
    esac
    printf '%s\n' "$out"
}

# A JSON value from stdin, by a Python expression over `r`.
json() { python3 -I -c "import json,sys; r=json.load(sys.stdin); print($1)"; }

# Apply what is pending. The first apply after the plugins are installed can fail while a service
# it restarts (monit) is still coming up; it is tried three times, with OMV's message shown.
# Whether monit answers. After a boot, monit waits 30 seconds before it opens its socket
# ("start delay" in monitrc), and every reload in that time starts the wait again. An apply reloads
# monit and then asks it about the services it deployed, so an apply in that time fails, and so does
# every retry of it. Wait for monit first (up to 3 minutes); a NAS without monit running is not waited for.
monit_ready() {
    systemctl is-active --quiet monit || return 0
    n=0
    until monit summary >/dev/null 2>&1; do
        n=$((n + 1))
        [ $n -lt 90 ] || die "monit does not answer"
        sleep 2
    done
}

apply_pending() {
    [ "$(rpc Config isDirty '{}')" = true ] || return 0
    n=0
    until monit_ready && out=$(omv-rpc -u admin Config applyChanges '{"modules":[],"force":false}' 2>&1) &&
        [ "$(rpc Config isDirty '{}')" = false ]; do
        n=$((n + 1))
        printf '%s' "$out" | python3 -I -c '
import json, sys
try:
    print("  retry ", (json.load(sys.stdin).get("error") or {}).get("message", "")[:300])
except Exception:
    print("  retry ")' 2>/dev/null || :
        [ $n -lt 3 ] || die "Config.applyChanges failed"
        sleep 15
    done
    made "pending changes applied"
}

# Whether any apt or dpkg lock is held (they are fcntl locks: flock(1) does not see them).
apt_busy() {
    python3 -I -c '
import fcntl, os, sys
for path in sys.argv[1:]:
    try:
        fd = os.open(path, os.O_RDWR)
    except OSError:
        continue
    try:
        fcntl.lockf(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except OSError:
        sys.exit(0)
    finally:
        os.close(fd)
sys.exit(1)' /var/lib/dpkg/lock-frontend /var/lib/dpkg/lock /var/cache/apt/archives/lock \
        /var/lib/apt/lists/lock
}

wait_for_apt() {
    n=0
    while apt_busy; do
        n=$((n + 1))
        [ $n -le 180 ] || die "apt is still busy after 15 minutes"
        sleep 5
    done
}

apt_install() { # apt_install <package...>
    wait_for_apt
    apt-get -q update >"$LOG" 2>&1 || { tail -5 "$LOG" >&2; die "apt-get update"; }
    apt-get -q -y -o DPkg::Lock::Timeout=900 install "$@" >"$LOG" 2>&1 ||
        { tail -15 "$LOG" >&2; die "apt-get install $*"; }
}

# OMV's engine answers some time after boot; wait for it (2 minutes at most).
engine_ready() {
    n=0
    until omv-rpc -u admin System getInformation >/dev/null 2>&1; do
        n=$((n + 1))
        [ $n -le 24 ] || die "OMV's engine does not answer"
        sleep 5
    done
}

installed() { [ "$(dpkg-query -W -f='${db:Status-Status}' "$1" 2>/dev/null || :)" = installed ]; }

# The data disks: every whole disk but the one holding the root file system, in name order.
root_disk() { lsblk -no PKNAME "$(findmnt -no SOURCE /)" | head -1; }
data_disks() {
    root=$(root_disk)
    lsblk -dn -o NAME,TYPE | awk -v root="$root" '$2 == "disk" && $1 != root { print $1 }' | sort
}
# A disk with no partition, no signature and nothing mounted.
blank() { [ "$(lsblk -no NAME "/dev/$1" | wc -l)" -eq 1 ] && ! blkid -p "/dev/$1" >/dev/null 2>&1; }
scratch_disks() { data_disks | grep -vx "$DATA_DISK"; }

quiet() {
    step "No automatic package changes during a run"
    for unit in apt-daily.timer apt-daily-upgrade.timer; do
        if systemctl is-enabled --quiet "$unit" 2>/dev/null || systemctl is-active --quiet "$unit"; then
            systemctl disable --now "$unit" >/dev/null 2>&1
            made "$unit off"
        else
            ok "$unit off"
        fi
    done
}

plugins() {
    step "The RAID and ZFS plugins"
    need=""
    for p in openmediavault-md openmediavault-zfs; do
        if installed "$p"; then ok "$p installed"; else need="$need $p"; fi
    done
    if [ -n "$need" ]; then
        wait_for_apt
        apt-get -q update >"$LOG" 2>&1 || { tail -5 "$LOG" >&2; die "apt-get update"; }
        # ZFS's module is built against the kernel's headers. Once Debian has moved on, the running
        # kernel's headers are gone from the repositories: then the newest kernel comes with them,
        # and the VM boots into it (exit 3, which run.sh handles).
        if apt-cache show "linux-headers-$(uname -r)" >/dev/null 2>&1; then
            kernel="linux-headers-$(uname -r)"
        else
            arch=$(dpkg --print-architecture)
            kernel="linux-image-$arch linux-headers-$arch"
        fi
        # shellcheck disable=SC2086
        apt-get -q -y -o DPkg::Lock::Timeout=900 install $kernel $need >"$LOG" 2>&1 ||
            { tail -15 "$LOG" >&2; die "apt-get install $kernel$need"; }
        made "installed: $kernel$need"
    fi
    if ! modprobe zfs 2>/dev/null; then
        newest=$(ls /lib/modules | sort -V | tail -1)
        if [ "$newest" != "$(uname -r)" ] && find "/lib/modules/$newest" -name 'zfs.ko*' | grep -q .; then
            echo "  boot  into $newest, which has the ZFS module"
            exit 3
        fi
        die "the ZFS module does not load"
    fi
    rpc MdMgmt getCandidates >/dev/null
    rpc Zfs listCompressionTypes >/dev/null
    ok "OMV answers for MdMgmt and Zfs"
}

data_filesystem() {
    step "A mounted data file system on $DATA_DISK"
    dev=$(blkid -l -t "LABEL=$LABEL" -o device 2>/dev/null || :)
    if [ -z "$dev" ]; then
        [ "$(lsblk -dno TYPE "/dev/$DATA_DISK" 2>/dev/null)" = disk ] || die "$DATA_DISK is not a disk"
        [ "$DATA_DISK" != "$(root_disk)" ] || die "$DATA_DISK holds the system"
        blank "$DATA_DISK" || die "$DATA_DISK is not empty: restore the VM's snapshot first"
        sgdisk --new=1:0:0 --typecode=1:8300 "/dev/$DATA_DISK" >/dev/null
        partprobe "/dev/$DATA_DISK"
        udevadm settle
        dev=/dev/${DATA_DISK}1
        mkfs.ext4 -q -L "$LABEL" "$dev"
        udevadm settle
        made "EXT4 \"$LABEL\" on $dev"
    else
        parent=$(lsblk -no PKNAME "$dev")
        [ "$parent" = "$DATA_DISK" ] ||
            die "\"$LABEL\" is on $parent, not $DATA_DISK: the disk names changed at boot; restore the snapshot and provision again"
        ok "EXT4 \"$LABEL\" on $dev"
    fi
    uuid=$(blkid -s UUID -o value "$dev")
    if omv-confdbadm read conf.system.filesystem.mountpoint | grep -q "$uuid"; then
        ok "OMV has its mount entry"
    else
        rpc FileSystemMgmt setMountPoint "{\"id\":\"$dev\"}" >/dev/null
        made "mount entry"
    fi
    apply_pending
    findmnt -S "UUID=$uuid" >/dev/null || die "the data file system is not mounted"
    ok "mounted"
}

shared_folder() {
    step "A shared folder \"$SHARE\" on it"
    uuid=$(blkid -s UUID -o value "$(blkid -l -t "LABEL=$LABEL" -o device)")
    names=$(rpc ShareMgmt getList '{"start":0,"limit":-1}' | json '"\n".join(s["name"] for s in r["data"])')
    if printf '%s\n' "$names" | grep -qx "$SHARE"; then
        ok "\"$SHARE\" exists"
    else
        ref=$(omv-confdbadm read conf.system.filesystem.mountpoint |
            json "next(m['uuid'] for m in r if '$uuid' in m['fsname'])")
        rpc ShareMgmt set "{\"uuid\":\"$NEW_UUID\",\"name\":\"$SHARE\",\"reldirpath\":\"$SHARE/\",\"comment\":\"\",\"mntentref\":\"$ref\",\"mode\":\"775\"}" >/dev/null
        made "\"$SHARE\""
    fi
    apply_pending
}

smb_on() {
    step "SMB on"
    settings=$(rpc Smb getSettings)
    if [ "$(printf '%s' "$settings" | json 'r["enable"]')" = True ]; then
        ok "SMB on"
    else
        rpc Smb setSettings "$(printf '%s' "$settings" | json 'json.dumps(r | {"enable": True})')" >/dev/null
        made "SMB on"
    fi
    apply_pending
    # Samba's first start after it is turned on was seen to race with a second start of its own: the
    # second finds the first's PID file and the unit fails after its start timeout. Wait for the
    # unit to settle; if it failed, start it once more, cleanly.
    if ! smbd_settles; then
        systemctl reset-failed smbd 2>/dev/null || true
        systemctl restart smbd
        smbd_settles || die "smbd is not running"
        made "smbd started again after a failed first start"
    fi
    ok "smbd running"
}

# True once smbd is active; false once it has failed or is still not active after two minutes.
smbd_settles() {
    for _ in $(seq 1 60); do
        case "$(systemctl is-active smbd 2>/dev/null)" in
            active) return 0 ;;
            failed | inactive) return 1 ;;
        esac
        sleep 2
    done
    return 1
}

lab_ports() {
    step "Two extra Ethernet ports on a network of their own"
    installed dnsmasq-base || { apt_install dnsmasq-base; made "dnsmasq-base installed"; }
    script=$(mktemp)
    cat >"$script" <<EOF
#!/bin/sh
# Written by the Atrium UI test VM provisioning (tools/vm-provision). Two extra Ethernet ports for
# the VM browser suite: veth pairs whose other ends sit on a bridge in the network namespace
# $LAB_NS, where a DHCP server answers with an address and no gateway or name server.
set -eu
NS=$LAB_NS
PID=/run/atrium-ui-vm-lab-dhcp.pid
case "\${1:-}" in
up)
    [ -e /run/netns/\$NS ] || ip netns add \$NS
    ip -n \$NS link set lo up
    ip -n \$NS link show labbr >/dev/null 2>&1 || {
        ip -n \$NS link add labbr type bridge
        ip -n \$NS addr add 198.51.100.1/24 dev labbr
    }
    ip -n \$NS link set labbr up
    n=0
    for port in $LAB_PORTS; do
        n=\$((n + 1))
        ip link show "\$port" >/dev/null 2>&1 ||
            ip link add "\$port" type veth peer name "lab\$n" netns \$NS
        ip -n \$NS link set "lab\$n" master labbr up
        ip link set "\$port" up
    done
    if ! { [ -f \$PID ] && kill -0 "\$(cat \$PID)" 2>/dev/null; }; then
        ip netns exec \$NS dnsmasq --conf-file=/dev/null --port=0 --interface=labbr \\
            --bind-interfaces --dhcp-range=198.51.100.100,198.51.100.199,255.255.255.0,10m \\
            --dhcp-option=option:router --dhcp-option=option:dns-server \\
            --dhcp-leasefile=/run/atrium-ui-vm-lab.leases --pid-file=\$PID
    fi
    ;;
down)
    [ -f \$PID ] && kill "\$(cat \$PID)" 2>/dev/null || :
    rm -f \$PID
    for port in $LAB_PORTS; do ip link del "\$port" 2>/dev/null || :; done
    [ -e /run/netns/\$NS ] && ip netns del \$NS || :
    ;;
*) echo "usage: \$0 up|down" >&2; exit 2 ;;
esac
EOF
    unit=$(mktemp)
    cat >"$unit" <<EOF
[Unit]
Description=Atrium UI test VM: two extra Ethernet ports (tools/vm-provision)
After=network-pre.target
Before=network.target

[Service]
Type=oneshot
RemainAfterExit=yes
ExecStart=$LAB_SCRIPT up
ExecStop=$LAB_SCRIPT down

[Install]
WantedBy=multi-user.target
EOF
    changed=no
    cmp -s "$script" "$LAB_SCRIPT" 2>/dev/null || { install -m 0755 "$script" "$LAB_SCRIPT"; changed=yes; }
    cmp -s "$unit" "$LAB_UNIT" 2>/dev/null || { install -m 0644 "$unit" "$LAB_UNIT"; changed=yes; }
    rm -f "$script" "$unit"
    if [ $changed = yes ]; then
        systemctl daemon-reload
        systemctl enable --now atrium-ui-vm-lab.service >/dev/null 2>&1
        systemctl restart atrium-ui-vm-lab.service
        made "atrium-ui-vm-lab.service"
    else
        systemctl is-active --quiet atrium-ui-vm-lab.service || systemctl start atrium-ui-vm-lab.service
        ok "atrium-ui-vm-lab.service"
    fi
    for port in $LAB_PORTS; do
        ip link show "$port" >/dev/null 2>&1 || die "$port is missing"
    done
    listed=$(rpc Network enumerateDevicesList '{"start":0,"limit":-1}' |
        json '" ".join(d["devicename"] for d in r["data"])')
    for port in $LAB_PORTS; do
        case " $listed " in *" $port "*) ;; *) die "OMV does not list $port" ;; esac
    done
    ok "OMV lists $LAB_PORTS"
}

print_settings() {
    step "Settings for the suite"
    set -- $(scratch_disks)
    [ $# -ge 4 ] || die "fewer than four scratch disks besides $DATA_DISK"
    for d in "$@"; do blank "$d" || die "scratch disk $d is not empty"; done
    echo "export ATRIUM_UI_VM_SCRATCH_DISK=$1"
    echo "export ATRIUM_UI_VM_WIPE_DISK=$1"
    echo "export ATRIUM_UI_VM_RAID_DISKS=$1,$2,$3,$4"
    echo "export ATRIUM_UI_VM_ZFS_DISKS=$1,$2,$3,$4"
}

# An administrator with a second factor, for the shell spec's journey that signs one in with a code.
# The name, password and TOTP secret come on standard input, one per line, from run.sh, which takes
# them from the caller's environment (OMV_2FA_ADMIN_*): the caller makes them up for the run and
# keeps them in no file. They are never printed. A second run sets the same account to the new values.
tfa_admin() {
    step "An administrator with a second factor"
    python3 -I -c '
import json, subprocess, sys

name, password, secret = (sys.stdin.readline().rstrip("\n") for _ in range(3))
if not (name and password and secret):
    sys.exit("  FAIL  the account did not arrive whole")


def rpc(service, method, params):
    # The parameters hold the password and the secret: neither they nor an answer that could
    # repeat them is printed.
    done = subprocess.run(
        ["omv-rpc", "-u", "admin", service, method, json.dumps(params)],
        capture_output=True,
        text=True,
    )
    if done.returncode != 0:
        sys.exit(f"  FAIL  {service}.{method} failed")
    return json.loads(done.stdout) if done.stdout.strip() else None


known = subprocess.run(["getent", "passwd", name], capture_output=True).returncode == 0
rpc("UserMgmt", "setUser", {
    "name": name,
    "password": password,
    "groups": ["openmediavault-admin"],
    "email": "",
    "disallowusermod": False,
    "sshpubkeys": [],
})
print("  ok    the account is there, its password set" if known
      else "  made  an administrator account")
items = rpc("TFATotp", "getItemList", {"start": 0, "limit": -1})["data"]
item = next((i for i in items if i["name"] == name), None)
rpc("TFATotp", "setItem", {
    "uuid": item["uuid"] if item else "'"$NEW_UUID"'",
    "name": name,
    "enabled": True,
    "secret": secret,
})
print("  ok    its second factor set" if item else "  made  its second factor")
'
    apply_pending
}

pool_disks() { scratch_disks | tail -2; }

second_pass() {
    step "A ZFS pool \"$POOL\" made by hand"
    modprobe zfs
    if zpool list -H -o name "$POOL" >/dev/null 2>&1; then
        ok "\"$POOL\" exists"
    else
        set -- $(pool_disks)
        for d in "$@"; do blank "$d" || die "$d is not empty"; done
        zpool create -f "$POOL" mirror "/dev/$1" "/dev/$2"
        made "\"$POOL\", a mirror of $1 and $2"
    fi
    zfs list -H -o name "$POOL/media" >/dev/null 2>&1 || { zfs create "$POOL/media"; made "$POOL/media"; }

    step "OMV's session timeout at 2 minutes"
    mkdir -p "$STATE"
    settings=$(rpc WebGui getSettings)
    now=$(printf '%s' "$settings" | json 'r["timeout"]')
    if [ "$now" = 2 ]; then
        ok "2 minutes"
    else
        [ -f "$STATE/timeout" ] || echo "$now" >"$STATE/timeout"
        rpc WebGui setSettings "$(printf '%s' "$settings" |
            json 'json.dumps({k: r[k] for k in ("port","enablessl","sslport","forcesslonly","sslcertificateref")} | {"timeout": 2})')" >/dev/null
        made "2 minutes (was $now)"
    fi
    apply_pending
    step "Settings for the second pass"
    echo "export ATRIUM_UI_VM_ZFS_POOL=$POOL"
}

second_pass_end() {
    step "The ZFS pool \"$POOL\" removed"
    if zpool list -H -o name "$POOL" >/dev/null 2>&1; then
        members=$(zpool list -v -H -P "$POOL" | awk '$1 ~ /^\/dev\// { print $1 }')
        zpool destroy "$POOL"
        for part in $members; do zpool labelclear -f "$part" 2>/dev/null || :; done
        made "\"$POOL\" destroyed"
    else
        ok "no \"$POOL\""
    fi
    for d in $(pool_disks); do
        if ! blank "$d"; then
            sgdisk --zap-all "/dev/$d" >/dev/null 2>&1 || :
            wipefs -a "/dev/$d" >/dev/null
            partprobe "/dev/$d" || :
            udevadm settle
            made "$d wiped"
        fi
        blank "$d" || die "$d is not empty"
    done

    step "OMV's session timeout as it was"
    if [ -f "$STATE/timeout" ]; then
        was=$(cat "$STATE/timeout")
        settings=$(rpc WebGui getSettings)
        rpc WebGui setSettings "$(printf '%s' "$settings" |
            json "json.dumps({k: r[k] for k in ('port','enablessl','sslport','forcesslonly','sslcertificateref')} | {'timeout': $was})")" >/dev/null
        rm -f "$STATE/timeout"
        made "$was minutes"
    else
        ok "not changed here"
    fi
    apply_pending
}

case "$MODE" in
    provision)
        engine_ready
        quiet
        plugins
        data_filesystem
        shared_folder
        smb_on
        lab_ports
        step "Nothing pending"
        apply_pending
        ok "nothing pending"
        print_settings
        ;;
    tfa-admin) engine_ready; tfa_admin ;;
    second-pass) engine_ready; second_pass ;;
    second-pass-end) engine_ready; second_pass_end ;;
    *) echo "usage: on-target.sh provision|tfa-admin|second-pass|second-pass-end" >&2; exit 2 ;;
esac
