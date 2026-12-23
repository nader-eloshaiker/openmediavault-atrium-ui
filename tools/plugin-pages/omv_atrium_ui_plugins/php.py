# SPDX-License-Identifier: GPL-3.0-or-later
"""What a plugin's RPC services declare in their PHP, read as text and never run
(plugin contracts, section 3.2).

For each service: its name (`getName()`), the methods it registers, and for each method its role
check, the datamodel its parameters are checked against, whether it starts a background task,
what it runs that can erase, and whether it does nothing but remove configuration objects.
"""

import re

from .packages import SHARE

_CLASS = re.compile(r"\n\s*(?:(?:final|abstract)\s+)*class\s+")
_GET_NAME = re.compile(
    r"function\s+getName\s*\(\s*\)\s*(?::\s*\w+\s*)?\{\s*return\s+[\"']([A-Za-z0-9_]+)[\"']\s*;", re.S
)
_REGISTER = re.compile(r"registerMethod\s*\(\s*[\"']([A-Za-z0-9_]+)[\"']\s*(?:,\s*[\"']([A-Za-z0-9_]+)[\"'])?")
_FUNC = re.compile(r"\n\s*(?:(?:public|protected|private|static|final|abstract)\s+)*function\s+&?\s*([A-Za-z0-9_]+)\s*\(")
_ROLE = re.compile(r"OMV_ROLE_(ADMINISTRATOR|USER|EVERYONE)")
_PARAMS_CALL = re.compile(r"validateMethodParams\s*\(")
_PARAMS = re.compile(r"validateMethodParams\s*\(\s*\$\w+\s*,\s*[\"']([A-Za-z0-9._-]+)[\"']\s*\)")
_BG = re.compile(r"execBgProc\s*\(")
_LINKS = re.compile(r"<a\s|href\s*=", re.I)
_CALLS = re.compile(r"(?:->|::|\b)([A-Za-z_][A-Za-z0-9_]*)\s*\(")

# What erases or overwrites data when a method runs it, matched on the method's own text, with
# the words `status` shows.
ERASING = [
    (re.compile(r"[\"']\s*(?:/usr/bin/|/bin/)?rm(?:\s|[\"'])|\brm\s+-[a-zA-Z]*[rf]"), "rm"),
    (re.compile(r"(?<![>:$\w])unlink\s*\("), "unlink"),
    (re.compile(r"(?<![>:$\w])rmdir\s*\("), "rmdir"),
    (re.compile(r"wipefs"), "wipefs"),
    (re.compile(r"mkfs"), "mkfs"),
    (re.compile(r"[\"']\s*dd(?:\s|[\"'])|\bdd\s+if="), "dd"),
    (re.compile(r"sgdisk"), "sgdisk"),
    (re.compile(r"blkdiscard"), "blkdiscard"),
    (re.compile(r"\b(?:lv|vg|pv)remove\b"), "lvremove"),
    (
        re.compile(
            r"zfs[\"']?\s*,?\s*[\"']?\s*(?:destroy|rollback)|zpool[\"']?\s*,?\s*[\"']?\s*(?:destroy|labelclear)",
            re.I,
        ),
        "zfs destroy",
    ),
    (re.compile(r"[\"']\s*(?:rmi|prune|volume\s+rm|image\s+rm|container\s+rm|system\s+prune)(?:\s|[\"'])"), "a container tool's remove"),
    (re.compile(r"make-bcache|bcache.*(?:unregister|wipe)", re.I), "bcache"),
    (re.compile(r"\bshred\b"), "shred"),
]

# A container tool's remove written as one quoted word ('prune', 'rmi') is an argument of that
# tool only when the method names the tool too; alone it is a settings key or a list of options
# (compose's job settings list 'backup', 'update', 'prune').
_LONE_TOOL_WORD = re.compile(r"[\"']\s*(?:rmi|prune)[\"']")
_TOOL = re.compile(r"[\"'](?:/usr/bin/)?(?:docker|podman|nerdctl|kubectl|crictl|ctr|buildah)(?:[\"']|\s)")
_CONTAINER_REMOVE = "a container tool's remove"

_UNLINK = re.compile(r"(?<![>:$\w])unlink\s*\(\s*(\$\w+)\s*\)")
# dpkg-divert's arguments, up to the end of the array or call that holds them.
_DIVERT = re.compile(r"[\"']dpkg-divert[\"']\s*,\s*(?:\[([^\]]*)\]|([^)]*)\))")


def _restored(body, var):
    """Whether the method gives `var`'s path back to its package after it unlinks it: a later
    `dpkg-divert --rename --remove` of the same variable moves the package's own file back, so
    nothing is lost (the wallpaper plugin's reset)."""
    for m in _DIVERT.finditer(body):
        args = m.group(1) if m.group(1) is not None else m.group(2)
        words = set(re.findall(r"[\"'](--[a-z-]+)[\"']", args))
        if {"--remove", "--rename"} <= words and re.search(rf"{re.escape(var)}(?!\w)", args):
            return True
    return False


def _erases(body):
    """The erasing words of a method's text. An `unlink($path)` that the method then undoes with
    `dpkg-divert --rename --remove $path` restores the package's file and is not an erase; every
    other unlink is."""
    found = set()
    for rx, word in ERASING:
        if word == _CONTAINER_REMOVE:
            tool = _TOOL.search(body) is not None
            if any(tool or not _LONE_TOOL_WORD.match(body, m.start()) for m in rx.finditer(body)):
                found.add(word)
            continue
        if word != "unlink":
            if rx.search(body):
                found.add(word)
            continue
        for m in rx.finditer(body):
            arg = _UNLINK.match(body, m.start())
            if arg is None or not _restored(body[m.end():], arg.group(1)):
                found.add(word)
                break
    return sorted(found)


# Calls that only check, read and remove configuration objects, and notify. A method whose calls
# are all in this set, and that deletes, removes only settings.
SETTINGS_ONLY = {
    "validateMethodContext", "validateMethodParams", "getInstance", "get", "getAssoc", "delete",
    "deleteByFilter", "notify", "getByFilter", "isReferenced", "assertIsNotReferenced",
    "assertIsReferenced", "exists", "getIdentifier", "getProperty", "isEmpty", "array_key_exists",
    "Database", "Filter", "Exception", "sprintf", "gettext", "isset", "empty", "count",
    "assertExists", "getModel", "getNotificationId", "is_null", "in_array", "array_filter",
    "array_values", "is_array", "strcmp", "unset", "getModelId", "toArray", "is_uuid",
}
_KEYWORDS = {"if", "elseif", "foreach", "for", "while", "return", "array", "function", "switch", "catch", "list", "fn", "match"}


def strip_comments(src):
    """PHP source without its comments; strings stay as they are."""
    out, i, n = [], 0, len(src)
    while i < n:
        c = src[i]
        if c in "\"'":
            j = i + 1
            while j < n and src[j] != c:
                j += 2 if src[j] == "\\" else 1
            out.append(src[i:j + 1])
            i = j + 1
        elif src.startswith("/*", i):
            j = src.find("*/", i + 2)
            i = n if j < 0 else j + 2
            out.append(" ")
        elif src.startswith("//", i) or (c == "#" and not src.startswith("#[", i)):
            j = src.find("\n", i)
            i = n if j < 0 else j
        else:
            out.append(c)
            i += 1
    return "".join(out)


class Method:
    def __init__(self, name, body, found=True):
        self.name = name
        self.found = found
        roles = set(_ROLE.findall(body))
        self.role = "user" if roles & {"USER", "EVERYONE"} else "admin"
        self.has_role_check = bool(roles)
        self.params = sorted(set(_PARAMS.findall(body)))
        self.params_unreadable = len(_PARAMS_CALL.findall(body)) > len(_PARAMS.findall(body))
        self.task = bool(_BG.search(body))
        self.erases = _erases(body)
        # The method writes a link into its answer (`<a href=...>`): a dashboard item never shows
        # one, nor the address or token it may carry (UI-3, UI-5).
        self.links = bool(_LINKS.search(body))
        calls = {c for c in _CALLS.findall(body) if c not in _KEYWORDS and c != name}
        self.calls = calls
        removes = bool(calls & {"delete", "deleteByFilter"})
        self.removes_settings = removes
        self.other_calls = sorted(calls - SETTINGS_ONLY)
        self.settings_only = found and removes and not self.erases and not self.task and not self.other_calls


class Service:
    def __init__(self, name, methods, file):
        self.name = name
        self.methods = methods  # rpc name -> Method
        self.file = file


def read_services(text, file="?"):
    """The services of one .inc file. A file may declare more than one class."""
    text = strip_comments(text)
    services = []
    for chunk in _CLASS.split("\n" + text)[1:]:
        m = _GET_NAME.search(chunk)
        if not m:
            continue
        src = "\n" + chunk
        heads = list(_FUNC.finditer(src))
        bodies = {}
        for i, h in enumerate(heads):
            end = heads[i + 1].start() if i + 1 < len(heads) else len(src)
            bodies[h.group(1)] = src[h.start():end]
        methods = {}
        for rpc_name, php_name in _REGISTER.findall(chunk):
            php_name = php_name or rpc_name
            body = bodies.get(php_name)
            methods[rpc_name] = Method(rpc_name, body or "", found=body is not None)
        services.append(Service(m.group(1), methods, file))
    return services


def load(package, errors):
    """The services that the package's own `engined/rpc/*.inc` files register, by lower-case
    name (OMV looks a service up without regard to case)."""
    found = {}
    for rel in package.list(f"{SHARE}/engined/rpc", ".inc"):
        try:
            text = package.read(rel)
        except Exception as e:  # noqa: BLE001
            errors.append(f"the PHP file /{rel} cannot be read: {e}")
            continue
        for svc in read_services(text, rel):
            found[svc.name.lower()] = svc
    return found
