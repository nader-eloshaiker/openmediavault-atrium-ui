#!/bin/sh
# SPDX-License-Identifier: GPL-3.0-or-later
#
# restore.sh <name> [--start]: put the OMV 8 test VM back to the snapshot <name> (see snapshot.sh).
# Stops the VM, then replaces its instance folder and its five data disks with APFS clones of the
# snapshot. What the VM held before is kept once, as $LIMA_HOME/_snapshots/omv8/.before-restore,
# and replaced by the next restore. With --start, the VM is started again afterwards.
set -eu
. "$(dirname "$0")/lib.sh"

NAME=${1:?usage: restore.sh <name> [--start]}
START=${2:-}
valid_name "$NAME"
SRC=$SNAPSHOT_ROOT/$NAME
[ -d "$SRC/instance" ] || die "there is no snapshot $NAME (list them with snapshot.sh)"

vm_stop

# Keep the current state once, in case the restore was a mistake.
UNDO=$SNAPSHOT_ROOT/.before-restore
rm -rf "$UNDO"
mkdir -p "$UNDO/_disks"
[ -d "$INSTANCE_DIR" ] && mv "$INSTANCE_DIR" "$UNDO/instance"
for d in $DATA_DISKS; do
    [ -d "$LIMA_HOME/_disks/$d" ] && mv "$LIMA_HOME/_disks/$d" "$UNDO/_disks/$d"
done

cp -c -R "$SRC/instance" "$INSTANCE_DIR"
for d in $DATA_DISKS; do
    cp -c -R "$SRC/_disks/$d" "$LIMA_HOME/_disks/$d"
done
echo "Restored snapshot $NAME (taken $(cat "$SRC/created" 2>/dev/null || echo '?'))."

if [ "$START" = --start ]; then
    limactl start "$OMV8_INSTANCE" >/dev/null 2>&1 || die "limactl start $OMV8_INSTANCE failed"
    echo "Started $OMV8_INSTANCE."
else
    echo "The VM is stopped; start it with: limactl start $OMV8_INSTANCE"
fi
