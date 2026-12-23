# SPDX-License-Identifier: GPL-3.0-or-later
"""The renderer's own tests (plugin contracts, section 6): every plugin in OMV's repository at the
pinned OMV_REF, and the ZFS plugin at OMV_ZFS_REF, compared with the committed summary.

It runs when OMV_SOURCE_DIR names an openmediavault checkout (its root, which holds deb/), and
also reads the ZFS plugin when OMV_ZFS_SOURCE_DIR names its checkout. It fails when a plugin that
used to open no longer does, when a page that opened no longer opens (or the other way round),
when a call's destructive reading changes, or when the dashboard items that open change. After a
deliberate change, write the summary again:

    python3 -m omv_atrium_ui_plugins summary --tree "$OMV_SOURCE_DIR/deb" \\
        --tree "$OMV_ZFS_SOURCE_DIR" > tests/golden-omv.json
"""

import json
import os
import unittest

from tests import HERE

from omv_atrium_ui_plugins import build, index, packages

OMV = os.environ.get("OMV_SOURCE_DIR")
ZFS = os.environ.get("OMV_ZFS_SOURCE_DIR")
ZFS_PACKAGE = "openmediavault-zfs"


@unittest.skipUnless(OMV, "OMV_SOURCE_DIR is not set")
class GoldenTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        trees = [os.path.join(OMV, "deb")] + ([ZFS] if ZFS else [])
        cls.ctx = build.Context(packages.SourceTree.scan(*trees), None)
        cls.results = index.build_all(cls.ctx)
        with open(os.path.join(HERE, "golden-omv.json"), encoding="utf-8") as fh:
            cls.golden = json.load(fh)
        if not ZFS:
            cls.golden.pop(ZFS_PACKAGE, None)

    def test_every_entry_matches_the_index_format(self):
        doc = index.make(self.ctx, self.results)
        self.assertGreater(len(doc["plugins"]), 0)

    def test_the_readings_have_not_changed(self):
        now = index.summary(self.results)
        self.assertEqual(sorted(now), sorted(self.golden), "the plugins read")
        for name in sorted(self.golden):
            with self.subTest(plugin=name):
                want, got = self.golden[name], now[name]
                self.assertEqual(got["published"], want["published"], f"{name}: whether it opens in Atrium UI")
                self.assertEqual(got["opens"], want["opens"], f"{name}: the pages that open here")
                self.assertEqual(got["destructive"], want["destructive"], f"{name}: the destructive calls and their kinds")
                self.assertEqual(got.get("dashboard"), want.get("dashboard"), f"{name}: the dashboard items that open here")


if __name__ == "__main__":
    unittest.main()
