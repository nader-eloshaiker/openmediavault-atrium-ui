# SPDX-License-Identifier: GPL-3.0-or-later
"""The tool's table of core pages (derive.CORE_LINKS; UI-3, owner 2026-12-21): every page it maps
to is a route of the interface, as the app's route tree holds it, and a classic address with a
value maps only to a route that takes one value."""

import os
import re
import unittest

from tests import HERE

from omv_atrium_ui_plugins import derive

ROUTE_TREE = os.path.join(HERE, "..", "..", "..", "web", "apps", "omv-web-app", "src", "routeTree.gen.ts")


def _routes():
    with open(ROUTE_TREE, encoding="utf-8") as fh:
        src = fh.read()
    block = re.search(r"export interface FileRoutesByFullPath \{(.*?)\n\}", src, re.S)
    if block is None:
        raise AssertionError("routeTree.gen.ts has no FileRoutesByFullPath")
    paths = re.findall(r"^\s*'([^']+)':", block.group(1), re.M)
    return {p.rstrip("/") or "/" for p in paths}


class CoreLinksTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.routes = _routes()

    def test_the_route_tree_is_read(self):
        self.assertIn("/", self.routes)
        self.assertIn("/usermgmt/users/$name", self.routes)

    def test_every_target_is_a_route_of_the_interface(self):
        for classic, route in sorted(derive.CORE_LINKS.items()):
            with self.subTest(classic=classic):
                self.assertIn(route, self.routes, f"{classic} maps to {route}, which the route tree does not hold")

    def test_a_target_is_not_a_catch_all_route(self):
        for classic, route in sorted(derive.CORE_LINKS.items()):
            with self.subTest(classic=classic):
                self.assertNotIn(route, ("/$", "/$group/$item"))
                self.assertFalse(route.endswith("/$"), route)

    def test_a_value_maps_only_to_a_route_that_takes_one(self):
        for classic, route in sorted(derive.CORE_LINKS.items()):
            with self.subTest(classic=classic):
                takes = [s for s in route.split("/") if s.startswith("$")]
                gives = [s for s in classic.split("/") if s.startswith(":")]
                self.assertEqual(len(takes), len(gives))
                self.assertLessEqual(len(takes), 1)

    def test_every_target_passes_the_index_pattern(self):
        pattern = re.compile(r"^(?:/|(?:/(?:[a-z0-9][a-z0-9-]*|\$[a-z][A-Za-z]*))+)$")
        for route in sorted(set(derive.CORE_LINKS.values())):
            self.assertRegex(route, pattern)


if __name__ == "__main__":
    unittest.main()
