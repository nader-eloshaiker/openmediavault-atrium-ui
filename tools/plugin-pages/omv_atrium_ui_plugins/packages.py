# SPDX-License-Identifier: GPL-3.0-or-later
"""Where a plugin's files come from (plugin contracts, sections 3 and 5).

On the NAS, the installed packages, read through dpkg: a file counts only when the package owns
it (`dpkg-query -L`) and it is unchanged since install (`dpkg --verify`). In CI and for a plugin's
owner, a source tree: OMV's `deb/` folder (one folder per package) or one plugin's repository
root. A source tree has nothing "changed".
"""

import os
import re
import subprocess

PLUGIN_NAME = re.compile(r"^openmediavault-[a-z0-9][a-z0-9+.-]*$")
SHARE = "usr/share/openmediavault"
CORE = "openmediavault"
SELF = "openmediavault-atrium-ui"
# Where a plugin's owner packages its fragment, relative to the root.
FRAGMENT_DIR = "usr/share/openmediavault-atrium-ui/plugins.d"
# The largest file the tool reads.
FILE_LIMIT = 1 << 20


class NotOwned(Exception):
    """A file the tool was asked to read is not the package's own, or was changed."""


class Package:
    """One package: its name, version and the files it installed (paths without the leading /)."""

    def __init__(self, name, version, root, files, changed=()):
        self.name = name
        self.version = version
        self.root = root
        self.files = frozenset(files)
        self.changed = frozenset(changed)
        self.read_files = []

    def path(self, rel):
        return os.path.join(self.root, rel)

    def has(self, rel):
        return rel in self.files

    def list(self, folder, suffix):
        """The package's files directly in `folder` that end in `suffix`, sorted."""
        prefix = folder.rstrip("/") + "/"
        return sorted(
            f
            for f in self.files
            if f.startswith(prefix) and "/" not in f[len(prefix):] and f.endswith(suffix)
        )

    def read(self, rel, limit=FILE_LIMIT):
        """Read one of the package's own files as UTF-8 text. Refuses a file the package does not
        own, a changed file, a link and a file over the size limit."""
        if rel not in self.files:
            raise NotOwned(f"/{rel} does not belong to {self.name}")
        if rel in self.changed:
            raise NotOwned(f"/{rel} was changed after {self.name} installed it")
        full = self.path(rel)
        real_root = os.path.realpath(self.root)
        if os.path.islink(full) or os.path.realpath(full) != os.path.join(real_root, rel):
            raise NotOwned(f"/{rel} is a link")
        with open(full, "rb") as fh:
            data = fh.read(limit + 1)
        if len(data) > limit:
            raise ValueError(f"/{rel} is larger than {limit} bytes")
        self.read_files.append(rel)
        try:
            return data.decode("utf-8")
        except UnicodeDecodeError as e:
            raise ValueError(f"/{rel} is not UTF-8 text") from e


def version_key(v):
    """A sort key for Debian-like versions: numbers compare as numbers. Enough for OMV's
    versions (8.0.5-1, 8.1.4) and for the ranges a fragment names."""
    if v is None:
        return ()
    v = v.split(":", 1)[-1]
    parts = []
    for tok in re.findall(r"\d+|[A-Za-z]+|~", v):
        if tok == "~":
            parts.append((-1, 0, ""))
        elif tok.isdigit():
            parts.append((1, int(tok), ""))
        else:
            parts.append((0, 0, tok))
    return tuple(parts)


class Installed:
    """The packages installed on this system, read through dpkg. Never reaches the network."""

    def __init__(self, run=subprocess.run, root="/"):
        self.run = run
        self.root = root

    def _out(self, *args):
        r = self.run(list(args), capture_output=True, text=True, check=False)
        return r.returncode, r.stdout

    def plugins(self):
        """(name, version) of each installed plugin, Atrium UI itself excluded."""
        _code, out = self._out(
            "dpkg-query", "-W", "-f", "${Package}\t${Version}\t${db:Status-Abbrev}\n", "openmediavault-*"
        )
        found = []
        for line in out.splitlines():
            parts = line.split("\t")
            if len(parts) != 3 or not parts[2].startswith("ii"):
                continue
            name, version = parts[0], parts[1]
            if name in (CORE, SELF) or not PLUGIN_NAME.match(name):
                continue
            found.append((name, version))
        return sorted(found)

    def version(self, name):
        code, out = self._out("dpkg-query", "-W", "-f", "${Version}", name)
        return out.strip() if code == 0 and out.strip() else None

    def package(self, name):
        code, out = self._out("dpkg-query", "-L", name)
        if code != 0:
            raise LookupError(f"{name} is not installed")
        files = set()
        for line in out.splitlines():
            if not line.startswith("/"):
                continue  # "diverted by ..." and the like
            full = os.path.join(self.root, line.lstrip("/"))
            if os.path.isfile(full) and not os.path.islink(full):
                files.add(line.lstrip("/"))
        return Package(name, self.version(name), self.root, files, self.changed(name))

    def changed(self, name):
        """The files of a package whose content differs from what dpkg recorded, or that are
        missing."""
        _code, out = self._out("dpkg", "--verify", name)
        changed = set()
        for line in out.splitlines():
            m = re.match(r"^missing\s+(?:c\s+)?(/\S.*)$", line)
            if m:
                changed.add(m.group(1).lstrip("/"))
                continue
            # "??5??????   /usr/share/...": the third flag is the checksum.
            m = re.match(r"^(\S{9})\s+(?:c\s+)?(/\S.*)$", line)
            if m and m.group(1)[2] == "5":
                changed.add(m.group(2).lstrip("/"))
        return changed

    def owner(self, rel):
        """The package that owns an installed path, or None."""
        code, out = self._out("dpkg-query", "-S", "/" + rel)
        if code != 0:
            return None
        first = out.splitlines()[0] if out else ""
        name = first.split(":", 1)[0].strip()
        return name or None

    def core(self):
        return self.package(CORE)


def _debian_name(folder):
    control = os.path.join(folder, "debian", "control")
    if os.path.isfile(control):
        with open(control, encoding="utf-8") as fh:
            for line in fh:
                if line.startswith("Package:"):
                    return line.split(":", 1)[1].strip()
    return None


def _debian_version(folder):
    changelog = os.path.join(folder, "debian", "changelog")
    if os.path.isfile(changelog):
        with open(changelog, encoding="utf-8") as fh:
            m = re.match(r"^\S+\s+\(([^)]+)\)", fh.readline())
            if m:
                return m.group(1)
    return None


class SourceTree:
    """Packages laid out in folders, as in OMV's repository (`deb/<package>/usr/...`), or one
    plugin's repository root (`<repo>/usr/...` with `debian/control`)."""

    def __init__(self, folders):
        self.folders = folders  # name -> folder

    @classmethod
    def scan(cls, *roots):
        folders = {}
        for root in roots:
            root = os.path.normpath(root)
            if os.path.isdir(os.path.join(root, SHARE)) or os.path.isdir(os.path.join(root, FRAGMENT_DIR)):
                name = _debian_name(root) or os.path.basename(root)
                folders[name] = root
                continue
            if not os.path.isdir(root):
                raise LookupError(f"{root} is not a folder")
            for d in sorted(os.listdir(root)):
                p = os.path.join(root, d)
                if os.path.isdir(os.path.join(p, SHARE)):
                    folders[_debian_name(p) or d] = p
        return cls(folders)

    def plugins(self):
        return [
            (n, _debian_version(self.folders[n]))
            for n in sorted(self.folders)
            if n not in (CORE, SELF) and PLUGIN_NAME.match(n)
        ]

    def version(self, name):
        folder = self.folders.get(name)
        return _debian_version(folder) if folder else None

    def package(self, name):
        root = self.folders.get(name)
        if not root:
            raise LookupError(f"{name} is not in the tree")
        files = set()
        for base, _dirs, names in os.walk(os.path.join(root, "usr")):
            for n in names:
                full = os.path.join(base, n)
                if os.path.isfile(full) and not os.path.islink(full):
                    files.add(os.path.relpath(full, root))
        return Package(name, _debian_version(root), root, files)

    def owner(self, rel):
        for name, root in self.folders.items():
            if os.path.isfile(os.path.join(root, rel)):
                return name
        return None

    def core(self):
        if CORE in self.folders:
            return self.package(CORE)
        return None
