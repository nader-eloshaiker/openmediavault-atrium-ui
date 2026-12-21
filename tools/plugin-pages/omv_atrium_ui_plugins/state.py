# SPDX-License-Identifier: GPL-3.0-or-later
"""What the administrator chose, kept in /var/lib/openmediavault-atrium-ui/: the plugins taken out
of Atrium UI (`disabled.json`) and each plugin's corrections (`corrections/<package>.json`)."""

import contextlib
import fcntl
import json
import os
import tempfile

from .packages import PLUGIN_NAME

STATE_DIR = "/var/lib/openmediavault-atrium-ui"
INDEX_FILE = "/var/www/openmediavault-atrium-ui/plugins/index.json"


def write_atomic(path, data, mode=0o644):
    """Write a file whole or not at all: a temporary file in the same folder, then a rename."""
    folder = os.path.dirname(os.path.abspath(path))
    os.makedirs(folder, mode=0o755, exist_ok=True)
    fd, tmp = tempfile.mkstemp(prefix=".tmp-", dir=folder)
    try:
        with os.fdopen(fd, "wb") as fh:
            fh.write(data if isinstance(data, bytes) else data.encode("utf-8"))
            fh.flush()
            os.fsync(fh.fileno())
        os.chmod(tmp, mode)
        os.replace(tmp, path)
    except BaseException:
        if os.path.exists(tmp):
            os.unlink(tmp)
        raise


class State:
    def __init__(self, root=STATE_DIR):
        self.root = root

    @property
    def disabled_file(self):
        return os.path.join(self.root, "disabled.json")

    def correction_file(self, package):
        if not PLUGIN_NAME.match(package):
            raise ValueError(f"{package} is not a plugin name")
        return os.path.join(self.root, "corrections", f"{package}.json")

    def disabled(self):
        try:
            with open(self.disabled_file, encoding="utf-8") as fh:
                data = json.load(fh)
        except FileNotFoundError:
            return set()
        except ValueError:
            return set()
        names = data.get("disabled") if isinstance(data, dict) else None
        return {n for n in names or [] if isinstance(n, str) and PLUGIN_NAME.match(n)}

    def set_disabled(self, package, disabled):
        if not PLUGIN_NAME.match(package):
            raise ValueError(f"{package} is not a plugin name")
        names = self.disabled()
        (names.add if disabled else names.discard)(package)
        write_atomic(self.disabled_file, json.dumps({"disabled": sorted(names)}, indent=2) + "\n")

    def correction(self, package, limit):
        """The raw bytes of a plugin's corrections, or None."""
        path = self.correction_file(package)
        if os.path.islink(path) or not os.path.isfile(path):
            return None
        with open(path, "rb") as fh:
            return fh.read(limit + 1)

    @contextlib.contextmanager
    def lock(self):
        """One writer at a time: two administrators who save at once, or a save during the
        package trigger's rebuild, take turns."""
        os.makedirs(self.root, mode=0o755, exist_ok=True)
        with open(os.path.join(self.root, ".lock"), "a", encoding="utf-8") as fh:
            fcntl.flock(fh.fileno(), fcntl.LOCK_EX)
            try:
                yield
            finally:
                fcntl.flock(fh.fileno(), fcntl.LOCK_UN)
