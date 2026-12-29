#!/bin/sh
# SPDX-License-Identifier: GPL-3.0-or-later
#
# in-container.sh <deb> <fixtures>: the package's install, trigger, plugin pages and removal checks
# in a throwaway Debian 13 container, as root (make docker-deb, docs/06-plugin-packaging.md). Never
# run it on a real system: it installs a stand-in "openmediavault" package and replaces nginx's
# default site.
#
# openmediavault itself does not run in a container (its engine, Salt and the workbench builder need
# a real system), so a stand-in package takes its place: version 8.9.0-1, the synthetic core files of
# the tool's tests (<fixtures>/openmediavault), an interest in the triggers openmediavault handles
# (restart-engined, update-workbench) that records each one it receives, and an nginx site with the
# parts of openmediavault's own that affect /ui/. The fake plugins are the tool's test plugins
# (<fixtures>/openmediavault-alpha, and openmediavault-beta with a packaged page setup), packaged
# here. What only a real openmediavault shows (the engine loading the AtriumUi service, the stock
# interface's replies) is checked on the test VM by on-target.sh.
set -eu

DEB=${1:?usage: in-container.sh <deb> <fixtures>}
FIXTURES=${2:?usage: in-container.sh <deb> <fixtures>}
PKG=openmediavault-atrium-ui
WEBROOT=/var/www/openmediavault-atrium-ui
INDEX=$WEBROOT/plugins/index.json
STATE=/var/lib/openmediavault-atrium-ui
SHARE=/usr/share/openmediavault-atrium-ui
TOOL=/usr/sbin/omv-atrium-ui-plugins
SCHEMA=$SHARE/plugin-index/plugin-index.schema.json
TRIGGERS_LOG=/var/log/omv-stand-in-triggers.log
SOURCES=/etc/apt/sources.list.d/omv-atrium-ui.sources
PIN=/etc/apt/preferences.d/omv-atrium-ui.pref
KEYRING=/usr/share/keyrings/omv-atrium-ui.asc
APT_REPO=https://nader-eloshaiker.github.io/openmediavault-atrium-ui/apt/
ORIGIN=http://127.0.0.1:8080
WORK=$(mktemp -d /tmp/atrium-ui-container-test.XXXXXX)
trap 'nginx -s stop >/dev/null 2>&1 || :; rm -rf "$WORK"' EXIT
export DEBIAN_FRONTEND=noninteractive

FAILED=0
pass() { echo "  ok    $*"; }
fail() { echo "  FAIL  $*"; FAILED=$((FAILED + 1)); }
check() { # check <description> <command...>
    d=$1
    shift
    if "$@" >/dev/null 2>&1; then pass "$d"; else fail "$d"; fi
}
step() {
    echo
    echo "== $*"
}
run() { # run <log> <command...>: run it, keep its output, fail loudly on a non-zero exit
    log=$1
    shift
    if "$@" >"$log" 2>&1; then return 0; fi
    fail "$*"
    sed 's/^/        /' "$log" | tail -30
    return 1
}

status_of() { curl -s -o /dev/null -w '%{http_code}' "$ORIGIN$1"; }
header_of() { # header_of <path> <name>
    curl -s -D - -o /dev/null "$ORIGIN$1" | tr -d '\r' | grep -i "^$2:" | head -1 | cut -d: -f2- | sed 's/^ //'
}
body_of() { curl -s "$ORIGIN$1"; }

# The index's plugins, one package name a line; nothing when there is no index.
index_plugins() {
    [ -f "$INDEX" ] || return 0
    python3 -B -c 'import json, sys
for p in json.load(open(sys.argv[1]))["plugins"]:
    print(p["package"])' "$INDEX"
}
in_index() { index_plugins | grep -qx "$1"; }
not_in_index() { ! index_plugins | grep -qx "$1"; }

# The index matches its schema, read by the tool's own checker from the installed copy.
index_valid() {
    env -u OMV_ATRIUM_UI_SCHEMA_DIR python3 -B -c 'import json, sys
sys.path.insert(0, sys.argv[2])
from omv_atrium_ui_plugins import jsonschema
assert jsonschema.schema_dir() == sys.argv[3], jsonschema.schema_dir()
doc = json.load(open(sys.argv[1]))
errs = jsonschema.errors(jsonschema.load("plugin-index.schema.json"), doc)
sys.exit(1 if errs or doc["format"] != 1 else 0)' "$INDEX" "$SHARE/plugin-pages" "$SHARE/plugin-index"
}

# Every file and folder outside the volatile places, for the "purge leaves nothing" comparison.
file_list() {
    find / -xdev \( -path /proc -o -path /sys -o -path /dev -o -path /run -o -path /tmp \
        -o -path /var/log -o -path /var/cache -o -path /var/lib/dpkg -o -path /var/lib/apt \
        -o -path /var/lib/nginx -o -path /src -o -path /dist -o -path /build \) -prune -o -print |
        sort
}

# A package from a folder tree: <root>/DEBIAN/control is written from the arguments.
make_deb() { # make_deb <root> <out> <name> <version> <depends> <description>
    mkdir -p "$1/DEBIAN"
    cat >"$1/DEBIAN/control" <<EOF
Package: $3
Version: $4
Architecture: all
Maintainer: Package test <test@example.org>
Depends: $5
Description: $6
 Built by tools/package-test/in-container.sh for the package test only.
EOF
    (cd "$1" && find . -type f ! -path './DEBIAN/*' -exec md5sum {} + | sed 's| \./| |' >DEBIAN/md5sums)
    dpkg-deb --root-owner-group -b "$1" "$2" >/dev/null
}

stand_in_openmediavault() {
    root=$WORK/omv
    mkdir -p "$root/usr/sbin" "$root/etc/nginx/openmediavault-webgui.d" "$root/DEBIAN"
    cp -R "$FIXTURES/openmediavault/usr" "$root/"
    printf '#!/bin/sh\n# Stand-in: openmediavault builds its workbench here.\nexit 0\n' >"$root/usr/sbin/omv-mkworkbench"
    chmod 0755 "$root/usr/sbin/omv-mkworkbench"
    # As openmediavault's own debian/openmediavault.triggers.
    printf 'interest update-workbench\ninterest restart-engined\n' >"$root/DEBIAN/triggers"
    cat >"$root/DEBIAN/postinst" <<EOF
#!/bin/sh
set -e
if [ "\$1" = triggered ]; then
    for t in \$2; do echo "\$t" >>$TRIGGERS_LOG; done
fi
exit 0
EOF
    chmod 0755 "$root/DEBIAN/postinst"
    make_deb "$root" "$WORK/openmediavault.deb" openmediavault 8.9.0-1 "nginx" \
        "stand-in for openmediavault in the package test"
    # The parts of openmediavault's site (srv/salt/omv/deploy/nginx/files/site-webgui.j2) that
    # affect /ui/: its document root, its 404 redirect, its no-cache rule for any .json, and the
    # include of the snippets at the end of the server block.
    rm -f /etc/nginx/sites-enabled/default
    mkdir -p /var/www/openmediavault
    echo 'stock interface' >/var/www/openmediavault/index.html
    cat >/etc/nginx/sites-enabled/openmediavault-webgui <<'EOF'
server {
    listen 127.0.0.1:8080 default_server;
    root /var/www/openmediavault;
    index index.html;
    autoindex off;
    server_tokens off;
    error_page 404 = $scheme://$host:$server_port/#/404;
    location / {
        try_files $uri $uri/ =404;
    }
    location ~* /index.html|\.json$ {
        add_header Cache-Control "no-cache, must-revalidate";
        add_header Pragma "no-cache";
        expires 0;
    }
    location ~* \.php$ {
        return 403;
    }
    include /etc/nginx/openmediavault-webgui.d/*.conf;
}
EOF
}

fake_plugin() { # fake_plugin <name>: <name>.deb from the tool's test plugin of that name
    root=$WORK/$1
    rm -rf "$root"
    mkdir -p "$root/DEBIAN"
    cp -R "$FIXTURES/$1/usr" "$root/"
    version=$(sed -n '1s/^[^(]*(\([^)]*\)).*/\1/p' "$FIXTURES/$1/debian/changelog")
    # As every openmediavault plugin does: its own RPC service is loaded by a restart of the engine.
    echo 'activate-noawait restart-engined' >"$root/DEBIAN/triggers"
    make_deb "$root" "$WORK/$1.deb" "$1" "$version" "openmediavault" "fake plugin $1 for the package test"
}

# The package's apt repository (docs/releasing.md). apt reads the shipped source: it would fetch the
# repository's InRelease. The container never fetches it, so the test does not need the site.
apt_reads_source() {
    apt-get update --print-uris | grep -qF "'${APT_REPO}./InRelease'"
}
is_conffile() { dpkg-query -W -f='${Conffiles}\n' "$PKG" | grep -q "^ $1 "; }

# The pin, with the shipped preferences: a local repository with the same Origin as the real one
# offers a newer openmediavault and a newer Atrium UI. apt takes only Atrium UI from it. apt runs
# with its own lists and cache here, so the container's package lists stay as they are.
apt_local() { # apt_local <apt-get|apt-cache> <arguments...>
    tool=$1
    shift
    "$tool" -o Dir::Etc::SourceList="$WORK/local.list" -o Dir::Etc::SourceParts="$WORK/empty" \
        -o Dir::State::Lists="$WORK/lists" -o Dir::Cache="$WORK/apt-cache" "$@"
}
pin_repository() {
    mkdir -p "$WORK/pinrepo" "$WORK/empty" "$WORK/lists/partial" "$WORK/apt-cache/archives/partial"
    make_deb "$WORK/pin-omv" "$WORK/pinrepo/openmediavault_99.0_all.deb" openmediavault 99.0 "nginx" \
        "newer openmediavault offered by the pinned repository"
    make_deb "$WORK/pin-ui" "$WORK/pinrepo/${PKG}_99.0_all.deb" "$PKG" 99.0 "openmediavault" \
        "newer Atrium UI offered by the pinned repository"
    (
        cd "$WORK/pinrepo"
        apt-ftparchive packages . >Packages
        apt-ftparchive -o APT::FTPArchive::Release::Origin=openmediavault-atrium-ui \
            -o APT::FTPArchive::Release::Label=openmediavault-atrium-ui release . >Release
    )
    echo "deb [trusted=yes] file:$WORK/pinrepo ./" >"$WORK/local.list"
    apt_local apt-get update -qq
}
candidate_of() { apt_local apt-cache policy "$1" | sed -n 's/^ *Candidate: //p'; }

restart_log_has() { grep -qx restart-engined "$TRIGGERS_LOG"; }
clear_triggers_log() { : >"$TRIGGERS_LOG"; }
sha() { sha256sum <"$1" | cut -c1-16; }

[ "$(id -u)" = 0 ] || { echo "run as root"; exit 2; }
[ -f /.dockerenv ] || [ "${PACKAGE_TEST_CONTAINER:-}" = yes ] || {
    echo "in-container.sh: only in a throwaway container (or set PACKAGE_TEST_CONTAINER=yes)" >&2
    exit 2
}

step "Set up: a stand-in openmediavault and nginx with its site"
stand_in_openmediavault
run "$WORK/log" dpkg -i "$WORK/openmediavault.deb"
nginx -t -q && nginx
check "stand-in site answers" sh -c "[ \"\$(curl -s $ORIGIN/)\" = 'stock interface' ]"
check "/ui/ is not served yet (the stock 404 redirect)" sh -c "[ \$(curl -s -o /dev/null -w '%{http_code}' $ORIGIN/ui/) = 302 ]"
check "python3-yaml is not installed yet (Depends must bring it)" sh -c "! dpkg-query -W -f='\${db:Status-Abbrev}' python3-yaml 2>/dev/null | grep -q '^ii'"
for p in openmediavault-alpha openmediavault-beta; do fake_plugin "$p"; done
file_list >"$WORK/files-before"
clear_triggers_log

step "Install: the tool runs at configure and writes a valid, empty index"
run "$WORK/apt.log" apt-get install -y -qq "$DEB" || :
check "package configured (ii)" sh -c "[ \"\$(dpkg-query -W -f='\${db:Status-Abbrev}' $PKG)\" = 'ii ' ]"
check "Depends brought python3 and python3-yaml" sh -c "dpkg-query -W -f='\${db:Status-Abbrev}' python3-yaml | grep -q '^ii'"
check "configure ran the tool" grep -q "Wrote $INDEX: 0 of 0 plugins" "$WORK/apt.log"
check "the tool is /usr/sbin/omv-atrium-ui-plugins, a link into $SHARE" sh -c "[ \"\$(readlink -f $TOOL)\" = $SHARE/plugin-pages/omv-atrium-ui-plugins ] && $TOOL --version"
[ "$(stat -c '%a %U:%G' "$INDEX" 2>/dev/null)" = "644 root:root" ] && pass "index is root:root 0644" || fail "index is root:root 0644"
check "index matches its schema (the installed copy)" index_valid
[ -z "$(index_plugins)" ] && pass "no plugin in the index yet" || fail "no plugin in the index yet"
[ "$(stat -c '%a %U:%G' "$STATE")" = "700 root:root" ] && pass "$STATE is root only" || fail "$STATE is root only"
[ "$(stat -c '%a %U:%G' "$STATE/corrections")" = "700 root:root" ] && pass "$STATE/corrections is root only" || fail "$STATE/corrections is root only"
check "the AtriumUi service and its datamodel belong to the package" sh -c "
    dpkg -S /usr/share/openmediavault/engined/rpc/atriumui.inc | grep -q '^$PKG:' &&
    dpkg -S /usr/share/openmediavault/datamodels/rpc.atriumui.json | grep -q '^$PKG:'"
check "the plugins.d folder belongs to the package" sh -c "dpkg -S $SHARE/plugins.d | grep -q '$PKG'"
check "engine restart requested (restart-engined), so it loads AtriumUi" restart_log_has
check "dpkg --verify: every file as shipped" sh -c "[ -z \"\$(dpkg --verify $PKG)\" ]"
check "no Python byte code written beside the tool" sh -c "[ -z \"\$(find $SHARE -name __pycache__)\" ]"
check "nginx -t passes" nginx -t -q
nginx -s reload
sleep 1

step "The apt repository: its source, its pin and its key"
check "the source is a conffile in $SOURCES" is_conffile "$SOURCES"
check "the pin is a conffile in $PIN" is_conffile "$PIN"
check "the key is in $KEYRING, as shipped" cmp -s "$SHARE/apt/omv-atrium-ui.asc" "$KEYRING"
[ "$(stat -c '%a %U:%G' "$KEYRING")" = "644 root:root" ] && pass "the key is root:root 0644" || fail "the key is root:root 0644"
check "apt reads the source" apt_reads_source
if run "$WORK/pin.log" pin_repository; then
    [ "$(candidate_of "$PKG")" = 99.0 ] && pass "the pin lets Atrium UI come from the repository" ||
        fail "the pin lets Atrium UI come from the repository"
    [ "$(candidate_of openmediavault)" = "$(dpkg-query -W -f='${Version}' openmediavault)" ] && pass "the pin keeps every other package from it (-1)" ||
        fail "the pin keeps every other package from it (-1)"
fi

step "nginx: the plugin index is JSON, never cached, with the UI-1 headers"
check "/ui/ is the interface" sh -c "[ \"\$(curl -s $ORIGIN/ui/ | sha256sum)\" = \"\$(sha256sum <$WEBROOT/index.html)\" ]"
check "a deep link is still the interface" sh -c "[ \"\$(curl -s $ORIGIN/ui/storage/disks | sha256sum)\" = \"\$(sha256sum <$WEBROOT/index.html)\" ]"
check "/ui/plugins/index.json answers 200 with the file" sh -c "
    [ \$(curl -s -o /dev/null -w '%{http_code}' $ORIGIN/ui/plugins/index.json) = 200 ] &&
    [ \"\$(curl -s $ORIGIN/ui/plugins/index.json | sha256sum)\" = \"\$(sha256sum <$INDEX)\" ]"
[ "$(header_of /ui/plugins/index.json Content-Type)" = "application/json" ] && pass "Content-Type: application/json" || fail "Content-Type: application/json"
[ "$(header_of /ui/plugins/index.json Cache-Control)" = "no-store" ] && pass "Cache-Control: no-store" || fail "Cache-Control: no-store"
[ -z "$(header_of /ui/plugins/index.json Pragma)" ] && pass "none of the stock .json headers" || fail "none of the stock .json headers"
for h in Content-Security-Policy X-Frame-Options X-Content-Type-Options Referrer-Policy Cross-Origin-Opener-Policy Permissions-Policy; do
    a=$(header_of /ui/ "$h")
    b=$(header_of /ui/plugins/index.json "$h")
    [ -n "$a" ] && [ "$a" = "$b" ] && pass "$h as on /ui/" || fail "$h as on /ui/"
done
mv "$INDEX" "$WORK/index.json"
check "a missing index is a plain 404, never index.html" sh -c "
    [ \$(curl -s -o /dev/null -w '%{http_code}' $ORIGIN/ui/plugins/index.json) = 404 ] &&
    [ \"\$(curl -s $ORIGIN/ui/plugins/index.json)\" = 'Not found' ]"
[ "$(header_of /ui/plugins/index.json Cache-Control)" = "no-store" ] && pass "missing index: Cache-Control: no-store" || fail "missing index: Cache-Control: no-store"
[ "$(header_of /ui/plugins/index.json Content-Security-Policy)" = "$(header_of /ui/ Content-Security-Policy)" ] && pass "missing index: the UI-1 CSP" || fail "missing index: the UI-1 CSP"
mv "$WORK/index.json" "$INDEX"
echo stray >"$WEBROOT/plugins/stray.json"
check "nothing else in the plugins folder is served" sh -c "
    [ \$(curl -s -o /dev/null -w '%{http_code}' $ORIGIN/ui/plugins/stray.json) = 404 ] &&
    [ \$(curl -s -o /dev/null -w '%{http_code}' $ORIGIN/ui/plugins/) = 404 ] &&
    [ \"\$(curl -s $ORIGIN/ui/plugins/stray.json)\" = 'Not found' ]"
rm -f "$WEBROOT/plugins/stray.json"
check "a missing asset is still a plain 404" sh -c "[ \"\$(curl -s $ORIGIN/ui/assets/missing-0000.js)\" = 'Not found' ]"

step "A plugin installed: the trigger fires and it appears in the index"
clear_triggers_log
run "$WORK/dpkg.log" dpkg -i "$WORK/openmediavault-alpha.deb" || :
check "dpkg processed this package's trigger" grep -q "Processing triggers for $PKG" "$WORK/dpkg.log"
check "openmediavault-alpha is in the index" in_index openmediavault-alpha
check "index still matches its schema" index_valid
check "the plugin's own install restarts the engine, not this package" restart_log_has
check "status: alpha opens in Atrium UI" sh -c "$TOOL status --short openmediavault-alpha | grep -q 'openmediavault-alpha 1.2.0-1: opens in Atrium UI'"
check "index still served" sh -c "curl -s $ORIGIN/ui/plugins/index.json | grep -q openmediavault-alpha"

step "A plugin with a packaged page setup in plugins.d"
run "$WORK/dpkg.log" dpkg -i "$WORK/openmediavault-beta.deb" || :
check "openmediavault-beta is in the index" in_index openmediavault-beta
check "its packaged page setup is used" sh -c "$TOOL status openmediavault-beta | grep -q 'Page setup: its packaged page setup'"
check "the packaged words reach the index" grep -q '"All items"' "$INDEX"

step "A correction and a choice of the administrator, kept in $STATE"
$TOOL page-setup openmediavault-alpha --json | python3 -B -c 'import json, sys
ps = json.load(sys.stdin)["pageSetup"]
ps["calls"]["Alpha.deleteJob"]["destructive"]["lost"] = "Package test words."
json.dump(ps, open(sys.argv[1], "w"))' "$WORK/alpha.page-setup.json"
check "set-corrections saves it" sh -c "$TOOL set-corrections openmediavault-alpha $WORK/alpha.page-setup.json --json | grep -q '\"saved\": true'"
check "the correction reaches the index" grep -q 'Package test words.' "$INDEX"
[ "$(stat -c '%U:%G' "$STATE/corrections/openmediavault-alpha.json")" = "root:root" ] && pass "correction file is root's" || fail "correction file is root's"
check "disable takes beta out" sh -c "$TOOL disable openmediavault-beta && ! grep -q openmediavault-beta $INDEX"
check "enable puts it back" sh -c "$TOOL enable openmediavault-beta && grep -q openmediavault-beta $INDEX"

step "The tool fails during a trigger: dpkg goes on and the previous index stays"
before=$(sha "$INDEX")
cp "$SCHEMA" "$WORK/schema.json"
echo '{' >"$SCHEMA"
if dpkg -r openmediavault-beta >"$WORK/dpkg.log" 2>&1; then pass "removing a plugin still succeeds"; else fail "removing a plugin still succeeds"; sed 's/^/        /' "$WORK/dpkg.log" | tail -20; fi
check "postinst said what happened" grep -q "the plugin pages could not be built again" "$WORK/dpkg.log"
check "the package stays configured (ii)" sh -c "[ \"\$(dpkg-query -W -f='\${db:Status-Abbrev}' $PKG)\" = 'ii ' ]"
[ "$(sha "$INDEX")" = "$before" ] && pass "the previous index is unchanged" || fail "the previous index is unchanged"
check "nginx still serves it" sh -c "[ \$(curl -s -o /dev/null -w '%{http_code}' $ORIGIN/ui/plugins/index.json) = 200 ]"
check "no temporary file left beside it" sh -c "[ -z \"\$(find $WEBROOT/plugins -name '.tmp-*')\" ]"
cp "$WORK/schema.json" "$SCHEMA"
check "rebuild by hand, as the message says, drops beta" sh -c "$TOOL rebuild && ! grep -q openmediavault-beta $INDEX"

step "A plugin removed: the trigger fires and it disappears"
run "$WORK/dpkg.log" dpkg -r openmediavault-alpha || :
check "dpkg processed this package's trigger" grep -q "Processing triggers for $PKG" "$WORK/dpkg.log"
check "openmediavault-alpha is gone from the index" not_in_index openmediavault-alpha
check "index still matches its schema" index_valid
run "$WORK/dpkg.log" dpkg -i "$WORK/openmediavault-alpha.deb" || :
check "alpha back, with its correction" sh -c "grep -q openmediavault-alpha $INDEX && grep -q 'Package test words.' $INDEX"

step "Remove: the service and the index go, the corrections stay"
clear_triggers_log
run "$WORK/apt.log" apt-get remove -y -qq "$PKG" || :
check "engine restart requested, so it drops AtriumUi" restart_log_has
check "no web root (index included)" test ! -e "$WEBROOT"
check "no tool" sh -c "[ ! -e $TOOL ] && [ ! -L $TOOL ]"
check "no AtriumUi service or datamodel" sh -c "
    [ ! -e /usr/share/openmediavault/engined/rpc/atriumui.inc ] &&
    [ ! -e /usr/share/openmediavault/datamodels/rpc.atriumui.json ]"
check "the corrections are kept" test -f "$STATE/corrections/openmediavault-alpha.json"
check "the apt source and its pin are kept until purge (conffiles)" sh -c "[ -f $SOURCES ] && [ -f $PIN ]"
check "so is the key they name, so apt still checks the repository" test -f "$KEYRING"
check "apt still reads the source" apt_reads_source
check "nginx -t passes" nginx -t -q
nginx -s reload
sleep 1
check "/ui/plugins/index.json is the stock 404 redirect again" sh -c "[ \$(curl -s -o /dev/null -w '%{http_code}' $ORIGIN/ui/plugins/index.json) = 302 ]"
check "a plugin removed now runs no trigger of this package" sh -c "dpkg -r openmediavault-alpha >$WORK/dpkg.log 2>&1 && ! grep -q 'Processing triggers for $PKG' $WORK/dpkg.log"
run "$WORK/dpkg.log" dpkg -i "$WORK/openmediavault-alpha.deb" || :

step "Reinstall: the index is built again, with the kept correction"
run "$WORK/apt.log" apt-get install -y -qq "$DEB" || :
check "package configured (ii)" sh -c "[ \"\$(dpkg-query -W -f='\${db:Status-Abbrev}' $PKG)\" = 'ii ' ]"
check "alpha in the index with its correction" sh -c "grep -q openmediavault-alpha $INDEX && grep -q 'Package test words.' $INDEX"

step "Purge: nothing is left"
run "$WORK/dpkg.log" dpkg -r openmediavault-alpha || :
run "$WORK/apt.log" apt-get purge -y -qq "$PKG" || :
check "no state folder" test ! -e "$STATE"
check "no apt source, pin or key" sh -c "[ ! -e $SOURCES ] && [ ! -e $PIN ] && [ ! -e $KEYRING ]"
check "no web root" test ! -e "$WEBROOT"
check "nothing in $SHARE" test ! -e "$SHARE"
run "$WORK/dpkg.log" dpkg --purge openmediavault-alpha openmediavault-beta || :
run "$WORK/apt.log" apt-get autoremove --purge -y -qq || :
file_list >"$WORK/files-after"
if diff -u "$WORK/files-before" "$WORK/files-after" >"$WORK/files.diff"; then
    pass "every file and folder as before the package was installed"
else
    fail "every file and folder as before the package was installed"
    sed 's/^/        /' "$WORK/files.diff" | head -40
fi
check "nginx -t passes" nginx -t -q

echo
if [ "$FAILED" -eq 0 ]; then
    echo "package test (container): all checks passed"
else
    echo "package test (container): $FAILED check(s) FAILED"
    exit 1
fi
