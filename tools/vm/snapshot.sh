#!/bin/sh
# SPDX-License-Identifier: GPL-3.0-or-later
#
# snapshot.sh [<name>]: save the OMV 8 test VM under <name>, or list the snapshots when no name is
# given. Lima's vz driver has no snapshots, so this stops the VM and copies the instance folder and
# the five data disks with APFS clones (cp -c): a copy takes seconds and uses disk space only for
# blocks that change later. The VM stays stopped; start it again with `limactl start omv8`.
#
# Snapshots live in $LIMA_HOME/_snapshots/omv8/<name>. An existing snapshot of the same name is
# replaced. Restore one with restore.sh.
set -eu
. "$(dirname "$0")/lib.sh"

if [ $# -eq 0 ]; then
    [ -d "$SNAPSHOT_ROOT" ] && ls -1 "$SNAPSHOT_ROOT"
    exit 0
fi
NAME=$1
valid_name "$NAME"
[ -n "$(vm_status)" ] || die "there is no Lima instance $OMV8_INSTANCE"

vm_stop

DEST=$SNAPSHOT_ROOT/$NAME
TMP=$SNAPSHOT_ROOT/.$NAME.partial
rm -rf "$TMP"
mkdir -p "$TMP/_disks" "$TMP/instance"
# Every file of the instance but the sockets Lima leaves behind; it makes them again on start.
for f in "$INSTANCE_DIR"/* "$INSTANCE_DIR"/.[!.]*; do
    [ -e "$f" ] && [ ! -S "$f" ] || continue
    cp -c -R "$f" "$TMP/instance/"
done
for d in $DATA_DISKS; do
    cp -c -R "$LIMA_HOME/_disks/$d" "$TMP/_disks/$d"
done
date '+%Y-%m-%d %H:%M:%S %z' >"$TMP/created"
rm -rf "$DEST"
mv "$TMP" "$DEST"
echo "Saved snapshot $NAME. The VM is stopped."
