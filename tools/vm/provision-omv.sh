#!/bin/sh
# SPDX-License-Identifier: GPL-3.0-or-later
#
# provision-omv.sh: run as root INSIDE a new OMV 8 test VM, once, by build.sh. Brings a blank
# Debian 13 to the "fresh" state:
#   - openmediavault from install.sh (copied to /root/omv-install.sh by build.sh), omv-extras and
#     openmediavault-2fa-totp;
#   - the stock admin password and the test accounts webui-admin (an administrator), webui-user
#     and webui-2fa (TOTP enrolled with the env file's secret);
#   - HTTPS with a self-signed certificate (CN omv8test), not forced; sessions end after 5 minutes;
#   - nothing pending.
# The credentials come from /root/omv8-build.env, which build.sh copies in and this script deletes.
set -eu

ENV_FILE=/root/omv8-build.env
trap 'rm -f "$ENV_FILE"' EXIT
# shellcheck disable=SC1090
. "$ENV_FILE"
: "${OMV_STOCK_ADMIN_PASSWORD:?}" "${OMV_ADMIN_USER:?}" "${OMV_ADMIN_PASSWORD:?}"
: "${OMV_USER:?}" "${OMV_USER_PASSWORD:?}" "${OMV_2FA_USER:?}" "${OMV_2FA_PASSWORD:?}"
: "${OMV_2FA_TOTP_SECRET:?}"
CERT_CN=${CERT_CN:-omv8test}

export LANG=C.UTF-8 DEBIAN_FRONTEND=noninteractive APT_LISTCHANGES_FRONTEND=none
step() { echo "== $*"; }

# A JSON string from a shell value.
json() { python3 -c 'import json, sys; print(json.dumps(sys.argv[1]))' "$1"; }

step "openmediavault"
# Debian 13's nfsdcld (nfs-utils 2.8.3) spins and floods the journal once the NFS server stops,
# which happens when OMV turns NFS off; a shutdown then takes longer than Lima waits. Stop it
# with the NFS server.
mkdir -p /etc/systemd/system/nfsdcld.service.d
printf '[Unit]\nPartOf=nfs-server.service\n' >/etc/systemd/system/nfsdcld.service.d/10-omv8.conf
apt-get update -q >/dev/null
apt-get install -y -q wget gnupg >/dev/null
sh /root/omv-install.sh >/root/omv-install.log 2>&1 || { tail -20 /root/omv-install.log; exit 1; }
rm -f /root/omv-install.sh

step "omv-extras"
wget -q -O - https://github.com/OpenMediaVault-Plugin-Developers/packages/raw/master/install |
    bash >/root/omv-extras.log 2>&1 || { tail -20 /root/omv-extras.log; exit 1; }

step "openmediavault-2fa-totp"
apt-get install -y -q openmediavault-2fa-totp >/root/totp.log 2>&1 || { tail -20 /root/totp.log; exit 1; }

step "accounts"
# OMV's sshd lets in only root and the _ssh group; Lima's own user must still log in. The
# template's boot script does the same on later boots.
if id lima >/dev/null 2>&1; then usermod -aG _ssh lima; fi
printf 'admin:%s\n' "$OMV_STOCK_ADMIN_PASSWORD" | chpasswd
set_user() { # set_user <name> <password> <groups as a JSON list>
    omv-rpc -u admin UserMgmt setUser "{\"name\": $(json "$1"), \"password\": $(json "$2"),
        \"groups\": $3, \"shell\": \"/usr/sbin/nologin\", \"email\": \"\", \"comment\": \"\",
        \"disallowusermod\": false, \"sshpubkeys\": []}" >/dev/null
}
set_user "$OMV_ADMIN_USER" "$OMV_ADMIN_PASSWORD" '["openmediavault-admin"]'
set_user "$OMV_USER" "$OMV_USER_PASSWORD" '[]'
set_user "$OMV_2FA_USER" "$OMV_2FA_PASSWORD" '[]'
# Enrol the 2FA account with the env file's secret, as its owner would through the web UI.
omv-confdbadm update conf.system.tfatotp "{\"uuid\": \"fa4b1c66-ef79-11e5-87a0-0002b3a176b4\",
    \"name\": $(json "$OMV_2FA_USER"), \"enabled\": true, \"secret\": $(json "$OMV_2FA_TOTP_SECRET")}" >/dev/null

step "HTTPS and session timeout"
CERT=$(omv-rpc -u admin CertificateMgmt create "{\"size\": 2048, \"days\": 3650, \"c\": \"\", \"st\": \"\",
    \"l\": \"\", \"o\": \"\", \"ou\": \"\", \"cn\": $(json "$CERT_CN"), \"email\": \"\"}" |
    python3 -c 'import json, sys; print(json.load(sys.stdin)["uuid"])')
omv-rpc -u admin WebGui setSettings "{\"port\": 80, \"enablessl\": true, \"sslport\": 443,
    \"forcesslonly\": false, \"sslcertificateref\": \"$CERT\", \"timeout\": 5}" >/dev/null

step "power button"
# OMV ignores the power button by default. `limactl stop` presses it and, after 30 seconds, ends
# the VM by force, which loses data not yet written to disk. "Shut down" makes it a clean stop.
omv-rpc -u admin PowerMgmt set '{"cpufreqgovernor": "", "powerbtn": "shutdown"}' >/dev/null

step "apply pending changes"
omv-rpc -u admin Config applyChanges '{"modules": [], "force": false}' >/dev/null
# applyChanges runs in the background; wait until nothing is pending.
i=0
while [ "$(omv-rpc -u admin Config isDirty '{}')" != false ]; do
    i=$((i + 1))
    [ $i -le 120 ] || { echo "changes are still pending after 10 minutes" >&2; exit 1; }
    sleep 5
done

step "done"
dpkg-query -W -f '${Package} ${Version}\n' openmediavault openmediavault-omvextrasorg openmediavault-2fa-totp
