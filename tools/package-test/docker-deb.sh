#!/bin/sh
# SPDX-License-Identifier: GPL-3.0-or-later
#
# docker-deb.sh: run by `make docker-deb` inside a throwaway Debian 13 container, with the source
# tree read-only at /src and dist/ at /dist. Builds the package from a copy of the tree, runs
# lintian, copies the .deb to /dist, then runs the package test of in-container.sh against it.
set -eu
export DEBIAN_FRONTEND=noninteractive

# No service starts by itself while packages install; the test starts nginx when it needs it.
printf '#!/bin/sh\nexit 101\n' >/usr/sbin/policy-rc.d
chmod 0755 /usr/sbin/policy-rc.d

apt-get update -qq
apt-get install -y -qq --no-install-recommends \
    build-essential debhelper fakeroot lintian nginx curl ca-certificates apt-utils >/dev/null

mkdir /build
tar -C /src --exclude=./.git --exclude='*/node_modules' --exclude=./dist --exclude=./scratch \
    --exclude=./scratchpad --exclude=./omv-source --exclude='*/__pycache__' -cf - . | tar -C /build -xf -
cd /build
dpkg-buildpackage -us -uc -b
# Fails on an error or a warning; every override in debian/*.lintian-overrides says why.
lintian --fail-on error,warning --info ../*.changes
cp ../*.deb /dist/

sh /build/tools/package-test/in-container.sh "$(ls ../openmediavault-atrium-ui_*_all.deb)" \
    /build/tools/plugin-pages/tests/fixtures/tree
