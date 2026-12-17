# SPDX-License-Identifier: GPL-3.0-or-later
#
# lib.sh: settings shared by the tools/vm scripts. Sourced, not run.
#
#   LIMA_HOME      where Lima keeps its VMs (default ~/VirtualMachines/lima)
#   OMV8_INSTANCE  the Lima instance name (default omv8)

: "${LIMA_HOME:=$HOME/VirtualMachines/lima}"
export LIMA_HOME
: "${OMV8_INSTANCE:=omv8}"

VM_DIR=$(cd "$(dirname "$0")" && pwd)
INSTANCE_DIR=$LIMA_HOME/$OMV8_INSTANCE
SNAPSHOT_ROOT=$LIMA_HOME/_snapshots/$OMV8_INSTANCE
DATA_DISKS="omv8-data1 omv8-data2 omv8-data3 omv8-data4 omv8-data5"

die() {
    echo "$(basename "$0"): $*" >&2
    exit 1
}

command -v limactl >/dev/null 2>&1 || die "limactl is not installed (brew install lima)"

# The instance's status: Running, Stopped, or empty when there is none.
vm_status() {
    limactl list --format '{{.Status}}' "$OMV8_INSTANCE" 2>/dev/null || :
}

# Stop the VM with a clean shutdown of the guest. `limactl stop` waits only 30 seconds and then
# ends the VM by force, which loses data not yet written to disk; a busy OMV (just after an
# install, or with a long job running) can take longer. So shut the guest down from inside and
# wait up to 3 minutes. If Lima still had to end it by force, fail, so that no snapshot is taken
# of a damaged disk.
vm_stop() {
    [ "$(vm_status)" = Running ] || return 0
    echo "Stopping $OMV8_INSTANCE ..."
    limactl shell --workdir / "$OMV8_INSTANCE" sudo systemctl poweroff >/dev/null 2>&1 || :
    i=0
    while [ "$(vm_status)" = Running ] && [ $i -lt 90 ]; do
        sleep 2
        i=$((i + 1))
    done
    if [ "$(vm_status)" = Running ]; then
        limactl stop "$OMV8_INSTANCE" >/dev/null 2>&1 || die "limactl stop $OMV8_INSTANCE failed"
    fi
    if tail -5 "$INSTANCE_DIR/ha.stderr.log" 2>/dev/null | grep -q 'timeout while waiting for stop status'; then
        die "the VM did not shut down by itself and was ended by force; its disk may be damaged"
    fi
}

# The address on the vzNAT network, which the host can reach.
vm_address() {
    limactl shell "$OMV8_INSTANCE" -- ip -4 -o addr show lima0 | awk '{ split($4, a, "/"); print a[1] }'
}

valid_name() {
    case $1 in
    "" | .* | */* | *[!A-Za-z0-9._-]*) die "a snapshot name uses only letters, digits, '.', '_' and '-'" ;;
    esac
}
