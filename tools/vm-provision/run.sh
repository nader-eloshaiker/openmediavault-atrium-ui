#!/bin/sh
# SPDX-License-Identifier: GPL-3.0-or-later
#
# run.sh <ssh-destination> [provision|second-pass|second-pass-end]: bring a DISPOSABLE OMV 8 test VM
# to the state the VM browser suite (`pnpm test:browser:vm`) needs (docs/08, "The VM browser suite").
# Copies on-target.sh there, runs it as root, and removes it afterwards. The destination is an SSH
# alias or user@host that reaches root; it is not printed. Run it again at any time: each step looks
# first and changes only what is missing.
#
#   provision        the RAID and ZFS plugins, a mounted data file system with a shared folder, two
#                    extra network ports with their own DHCP server, and no automatic package changes
#                    during a run; prints the scratch-disk settings for the suite as `export` lines.
#                    With OMV_2FA_ADMIN_USER, OMV_2FA_ADMIN_PASSWORD and OMV_2FA_ADMIN_TOTP_SECRET in
#                    the environment, also an administrator with that second factor: make them up
#                    for the run in the shell that then runs the suite, and keep them in no file
#                    (docs/08). They reach the VM on standard input and are never printed.
#   second-pass      for the tests that cannot share a run with the rest: a ZFS pool made by hand on
#                    two scratch disks, and a two-minute session timeout
#   second-pass-end  the pool destroyed and its disks wiped, the session timeout as it was
#
# Never point this at a server that matters: it installs packages, partitions and formats a disk,
# adds network ports and changes OMV's settings. To make that a conscious choice,
# VM_PROVISION_DISPOSABLE=yes must be set.
set -eu
NAS=${1:?usage: run.sh <ssh-destination> [provision|second-pass|second-pass-end]}
MODE=${2:-provision}
case "$MODE" in
    provision | second-pass | second-pass-end) ;;
    *) echo "run.sh: unknown mode $MODE" >&2; exit 2 ;;
esac
[ "${VM_PROVISION_DISPOSABLE:-}" = yes ] || {
    echo "run.sh: set VM_PROVISION_DISPOSABLE=yes to confirm the target is a disposable test VM" >&2
    exit 2
}
cd "$(dirname "$0")/../.."
echo "vm-provision ($MODE)"
once() { # once <mode>: standard input goes to on-target.sh
    REMOTE=$(ssh "$NAS" 'mktemp -d /tmp/atrium-ui-vm-provision.XXXXXX' </dev/null)
    scp -q tools/vm-provision/on-target.sh "$NAS:$REMOTE/" </dev/null
    status=0
    ssh "$NAS" "sh $REMOTE/on-target.sh $1" || status=$?
    ssh "$NAS" "rm -rf $REMOTE" || :
    return $status
}
status=0
once "$MODE" </dev/null || status=$?
# 3: a newer kernel was installed, because the running one's headers are no longer in the
# repositories and ZFS's module is built against headers. Boot into it, then carry on.
if [ $status -eq 3 ]; then
    echo "vm-provision: rebooting into the new kernel"
    ssh "$NAS" 'systemctl reboot' || :
    sleep 15
    n=0
    until ssh -o ConnectTimeout=5 "$NAS" true 2>/dev/null; do
        n=$((n + 1))
        [ $n -le 60 ] || { echo "run.sh: the VM did not come back" >&2; exit 1; }
        sleep 5
    done
    status=0
    once "$MODE" </dev/null || status=$?
fi
[ $status -eq 0 ] && [ "$MODE" = provision ] || exit $status
# The administrator with a second factor: all three settings, or none.
set -- "${OMV_2FA_ADMIN_USER:-}" "${OMV_2FA_ADMIN_PASSWORD:-}" "${OMV_2FA_ADMIN_TOTP_SECRET:-}"
if [ -z "$1$2$3" ]; then
    echo
    echo "== An administrator with a second factor"
    echo "  skip  no OMV_2FA_ADMIN_* in the environment; the suite skips that journey"
    exit 0
fi
[ -n "$1" ] && [ -n "$2" ] && [ -n "$3" ] || {
    echo "run.sh: OMV_2FA_ADMIN_USER, OMV_2FA_ADMIN_PASSWORD and OMV_2FA_ADMIN_TOTP_SECRET go together" >&2
    exit 2
}
printf '%s\n%s\n%s\n' "$1" "$2" "$3" | once tfa-admin
