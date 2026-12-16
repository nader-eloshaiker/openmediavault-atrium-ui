#!/bin/sh
# SPDX-License-Identifier: GPL-3.0-or-later
#
# build.sh [--replace]: build the disposable OMV 8 test VM with Lima, from nothing to the "fresh"
# state, and save that state as the snapshot "fresh". See tools/vm/README.md.
#
#   --replace   delete an existing omv8 instance and its five data disks first. Snapshots stay.
#
# Settings (environment):
#   ATRIUM_UI_ENV   the test credentials (default ~/.config/atrium-ui/test.env)
#   OMV_SOURCE_DIR  an openmediavault checkout; its install.sh is used. Without it, install.sh is
#                   downloaded from the openmediavault repository.
#   SSH_PUBKEY      the key that may log in as root (default ~/.ssh/id_ed25519.pub); its private
#                   half, next to it, is used for the provision.
#   LIMA_HOME, OMV8_INSTANCE   see lib.sh
set -eu
. "$(dirname "$0")/lib.sh"

: "${ATRIUM_UI_ENV:=$HOME/.config/atrium-ui/test.env}"
: "${SSH_PUBKEY:=$HOME/.ssh/id_ed25519.pub}"
SSH_KEY=${SSH_PUBKEY%.pub}
[ -r "$ATRIUM_UI_ENV" ] || die "cannot read the credentials file $ATRIUM_UI_ENV"
[ -r "$SSH_PUBKEY" ] && [ -r "$SSH_KEY" ] || die "cannot read the key pair $SSH_KEY(.pub)"
# shellcheck disable=SC1090
. "$ATRIUM_UI_ENV"

WORK=$(mktemp -d "${TMPDIR:-/tmp}/omv8-build.XXXXXX")
trap 'rm -rf "$WORK"' EXIT

if [ -n "${OMV_SOURCE_DIR:-}" ] && [ -r "$OMV_SOURCE_DIR/install.sh" ]; then
    cp "$OMV_SOURCE_DIR/install.sh" "$WORK/install.sh"
else
    curl -fsSL -o "$WORK/install.sh" https://raw.githubusercontent.com/openmediavault/openmediavault/master/install.sh ||
        die "cannot download openmediavault's install.sh"
fi

if [ -n "$(vm_status)" ]; then
    [ "${1:-}" = --replace ] || die "the instance $OMV8_INSTANCE exists; pass --replace to build it again"
    echo "Deleting the instance $OMV8_INSTANCE and its data disks ..."
    limactl delete -f "$OMV8_INSTANCE" >/dev/null 2>&1
fi
for d in $DATA_DISKS; do
    if [ -d "$LIMA_HOME/_disks/$d" ]; then
        [ "${1:-}" = --replace ] || die "the data disk $d exists; pass --replace to build it again"
        limactl disk delete -f "$d" >/dev/null 2>&1
    fi
    limactl disk create "$d" --size 8GiB --format raw >/dev/null 2>&1 || die "limactl disk create $d failed"
done

echo "Creating the instance $OMV8_INSTANCE ..."
limactl create --name "$OMV8_INSTANCE" --tty=false \
    --set ".param.ROOT_SSH_KEY=\"$(cat "$SSH_PUBKEY")\"" "$VM_DIR/omv8.yaml" >"$WORK/lima.log" 2>&1 ||
    { tail -20 "$WORK/lima.log"; die "limactl create failed"; }
# The first boot pins the NIC names and rewrites the netplan file; boot once more so the network
# runs as OMV will find it.
for pass in first second; do
    echo "Starting it ($pass boot) ..."
    limactl start "$OMV8_INSTANCE" >"$WORK/lima.log" 2>&1 || { tail -20 "$WORK/lima.log"; die "limactl start failed"; }
    [ $pass = second ] || vm_stop
done

ADDR=$(vm_address)
[ -n "$ADDR" ] || die "the VM has no address on lima0"
SSH="ssh -i $SSH_KEY -o IdentitiesOnly=yes -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null -o LogLevel=ERROR root@$ADDR"

# Only the values the provision needs; the file is mode 600 and deleted by the provision.
(
    umask 077
    for v in OMV_STOCK_ADMIN_PASSWORD OMV_ADMIN_USER OMV_ADMIN_PASSWORD OMV_USER OMV_USER_PASSWORD \
        OMV_2FA_USER OMV_2FA_PASSWORD OMV_2FA_TOTP_SECRET; do
        eval "val=\${$v:-}"
        # shellcheck disable=SC2154
        printf "%s='%s'\n" "$v" "$(printf '%s' "$val" | sed "s/'/'\\\\''/g")"
    done >"$WORK/build.env"
)
$SSH 'cat > /root/omv-install.sh' <"$WORK/install.sh"
$SSH 'umask 077; cat > /root/omv8-build.env' <"$WORK/build.env"
$SSH 'sh -s' <"$VM_DIR/provision-omv.sh" || die "the provision failed (logs in the VM's /root)"

# Boot once with OMV installed (and cloud-init gone), so a VM that cannot start fails here.
echo "Restarting it with OMV installed ..."
vm_stop
limactl start --timeout 5m "$OMV8_INSTANCE" >"$WORK/lima.log" 2>&1 || { tail -20 "$WORK/lima.log"; die "the VM does not start with OMV installed"; }
[ "$(vm_address)" = "$ADDR" ] || die "the VM's address changed on the restart"

"$VM_DIR/snapshot.sh" fresh
echo
echo "The VM is built and saved as the snapshot \"fresh\". Its address on the vzNAT network is $ADDR."
echo "Set NAS_HOST in $ATRIUM_UI_ENV to it, and clear the old host key of your SSH alias, for example:"
echo "  ssh-keygen -R $ADDR -f ~/.ssh/known_hosts_omv8vm"
echo "Start it with: limactl start $OMV8_INSTANCE"
