# SPDX-License-Identifier: GPL-3.0-or-later
"""The Page setup page's commands: page-setup, status --json, set-corrections and reset-corrections."""

import io
import json
import os
import stat
import unittest

from tests import TREE
from tests.test_build import Base, ctx_for

from omv_atrium_ui_plugins import cli, derive, fragment, jsonschema, pagesetup
from omv_atrium_ui_plugins.state import State


class PageSetupTest(Base):
    def setUp(self):
        super().setUp()
        self.out = os.path.join(self.tmp, "www", "index.json")

    def run_cli(self, *args):
        out = io.StringIO()
        code = cli.main([*args, "--tree", TREE, "--state", self.state, "--out", self.out], out)
        return code, out.getvalue()

    def view(self, package="openmediavault-alpha"):
        code, out = self.run_cli("page-setup", package, "--json")
        self.assertEqual(code, 0, out)
        return json.loads(out)

    def call(self, v, key):
        return next(c for c in v["calls"] if c["key"] == key)

    def page(self, v, component):
        return next(p for p in v["pages"] if p["component"] == component)

    def set(self, doc, package="openmediavault-alpha"):
        path = os.path.join(self.tmp, "in.page-setup.json")
        with open(path, "w", encoding="utf-8") as fh:
            fh.write(doc if isinstance(doc, str) else json.dumps(doc))
        code, out = self.run_cli("set-corrections", package, path, "--json")
        self.assertEqual(code, 0, out)
        return json.loads(out)

    def index_ids(self):
        with open(self.out, encoding="utf-8") as fh:
            return {p["id"]: p for p in json.load(fh)["plugins"]}

    # --- page-setup --------------------------------------------------------------------------

    def test_every_call_with_its_kind_reasons_and_source(self):
        v = self.view()
        d = self.call(v, "Alpha.deleteVolume")
        self.assertEqual((d["kind"], d["typeField"], d["from"]["kind"]), ("data", "name", "reading"))
        self.assertIn("its PHP runs rm", d["reasons"])
        self.assertEqual(d["typeFields"], ["name", "size"])
        r = self.call(v, "Alpha.getSettings")
        self.assertEqual((r["kind"], r["readonly"], r["reasons"]), ("none", True, []))
        self.assertNotIn("ShareMgmt.enumerateSharedFolders", [c["key"] for c in v["calls"]])

    def test_every_page_says_whether_it_opens_and_why_not(self):
        v = self.view()
        rrd = self.page(v, "omv-services-alpha-rrd-page")
        self.assertEqual((rrd["opensHere"], rrd["canOpen"]), (False, False))
        self.assertEqual(rrd["why"], ["a graph without a name"])
        jobs = self.page(v, "omv-services-alpha-job-datatable-page")
        self.assertEqual((jobs["opensHere"], jobs["slugs"]), (True, ["jobs"]))
        self.assertEqual([c["prop"] for c in jobs["columns"]], ["enable", "name"])

    def test_the_packaged_source_is_named(self):
        v = self.view("openmediavault-beta")
        self.assertEqual(v["source"], "packaged")
        self.assertEqual(self.call(v, "Beta.deleteItem")["from"]["kind"], "packaged")
        self.assertEqual(self.page(v, "omv-services-beta-item-datatable-page")["from"]["title"], "packaged")

    def test_the_export_is_a_page_setup_that_passes_its_own_checks(self):
        for package in ("openmediavault-alpha", "openmediavault-beta"):
            doc = self.view(package)["pageSetup"]
            fragment.parse(json.dumps(doc))
            self.assertEqual(jsonschema.errors(jsonschema.load("page-setup.schema.json"), doc), [])
            self.assertEqual(doc["package"], package)
            self.assertIn("pluginVersion", doc)
        doc = self.view()["pageSetup"]
        self.assertEqual(doc["calls"]["Alpha.deleteVolume"]["destructive"]["kind"], "data")
        self.assertEqual(doc["calls"]["Alpha.getSettings"], {"destructive": {"kind": "none"}, "readonly": True})
        self.assertFalse(doc["pages"]["omv-services-alpha-rrd-page"]["opensHere"])

    def test_words_that_the_format_cannot_hold_are_left_out(self):
        self.assertEqual(pagesetup.words_text({"template": [{"text": "Of "}, {"out": {"path": ["name"]}}]}), "Of {{name}}")
        self.assertIsNone(pagesetup.words_text({"template": [{"out": {"filter": "upper", "value": {"path": ["x"]}, "args": []}}]}))
        self.assertIsNone(pagesetup._fit("x" * 81, 80))
        self.assertIsNone(pagesetup._fit("See www.example.org", 300))

    def test_status_json(self):
        code, out = self.run_cli("status", "--json")
        self.assertEqual(code, 0)
        st = {p["package"]: p for p in json.loads(out)}
        self.assertEqual(set(st), {"openmediavault-alpha", "openmediavault-beta"})
        self.assertTrue(st["openmediavault-alpha"]["published"])
        self.assertIn({"key": "Alpha.deleteVolume", "kind": "data"}, st["openmediavault-alpha"]["destructive"])

    def test_an_unknown_plugin(self):
        code, _ = self.run_cli("page-setup", "openmediavault-nothing", "--json")
        self.assertEqual(code, 2)
        code, _ = self.run_cli("reset-corrections", "../../etc/passwd")
        self.assertEqual(code, 2)

    def test_the_page_setup_slug_is_kept_for_the_interface(self):
        self.assertIn("page-setup", derive.RESERVED_SLUGS)
        self.assertEqual(derive.slug_for("/services/x/page-setup", "x", set(derive.RESERVED_SLUGS)), "services-x-page-setup")

    # --- set-corrections ---------------------------------------------------------------------

    def test_lowering_a_kind_is_kept_small_and_published(self):
        doc = self.view()["pageSetup"]
        doc["calls"]["Alpha.deleteVolume"]["destructive"] = {"kind": "access", "lost": "Only its settings are removed."}
        answer = self.set(doc)
        self.assertTrue(answer["saved"], answer)
        path = State(self.state).correction_file("openmediavault-alpha")
        with open(path, encoding="utf-8") as fh:
            stored = json.load(fh)
        # Only what differs from the reading is kept, with the plugin version it was made for.
        self.assertEqual(set(stored), {"format", "package", "pluginVersion", "calls"})
        self.assertEqual(list(stored["calls"]), ["Alpha.deleteVolume"])
        self.assertEqual(stored["pluginVersion"], "1.2.0-1")
        self.assertEqual(stat.S_IMODE(os.stat(path).st_mode), 0o644)
        d = self.call(answer["pageSetup"], "Alpha.deleteVolume")
        self.assertEqual((d["kind"], d["from"]["kind"]), ("access", "correction"))
        entry = self.index_ids()["alpha"]
        self.assertEqual(entry["calls"]["Alpha.deleteVolume"]["destructive"]["kind"], "access")
        self.assertTrue(entry["corrected"])

    def test_the_full_export_saved_as_it_is_changes_nothing(self):
        answer = self.set(self.view()["pageSetup"])
        self.assertTrue(answer["saved"])
        self.assertFalse(os.path.exists(State(self.state).correction_file("openmediavault-alpha")))
        self.assertFalse(answer["pageSetup"]["corrected"])

    def test_words_and_pages(self):
        doc = self.view()["pageSetup"]
        doc["pages"]["omv-services-alpha-job-datatable-page"]["title"] = "Backup jobs"
        doc["pages"]["omv-services-alpha-volume-datatable-page"]["opensHere"] = False
        answer = self.set(doc)
        self.assertTrue(answer["saved"], answer)
        v = answer["pageSetup"]
        self.assertEqual(self.page(v, "omv-services-alpha-job-datatable-page")["title"], "Backup jobs")
        vol = self.page(v, "omv-services-alpha-volume-datatable-page")
        self.assertEqual((vol["opensHere"], vol["canOpen"], vol["from"]["opensHere"]), (False, True, "correction"))
        self.assertNotIn("Alpha.deleteVolume", [c["key"] for c in v["calls"]])
        slugs = {p["slug"]: p["opensHere"] for p in self.index_ids()["alpha"]["pages"]}
        self.assertFalse(slugs["volumes"])

    def test_refusals_change_nothing(self):
        cases = [
            ('{"format": 1, "package": "openmediavault-beta"}', "not openmediavault-alpha"),
            ('{"format": 1, "package": "openmediavault-alpha", "calls": {"Alpha.dropAll": {"readonly": true}}}', "Alpha.dropAll"),
            ('{"format": 1, "package": "openmediavault-alpha", "calls": {"Alpha.deleteJob": {"role": "user"}}}', "format"),
            ('{"format": 1, "package": "openmediavault-alpha", "pages": {"omv-services-alpha-rrd-page": {"opensHere": true}}}', "cannot draw"),
            ('{"format": 1, "package": "openmediavault-alpha", "omv": {"below": "1"}}', "openmediavault below 1"),
            ("not json", "not valid JSON"),
        ]
        for doc, words in cases:
            answer = self.set(doc)
            self.assertFalse(answer["saved"], doc)
            self.assertTrue(any(words in r for r in answer["refused"]), (doc, answer["refused"]))
            self.assertFalse(os.path.exists(State(self.state).correction_file("openmediavault-alpha")))
            self.assertFalse(os.path.exists(self.out))

    def test_a_refusal_keeps_the_corrections_already_there(self):
        doc = self.view()["pageSetup"]
        doc["calls"]["Alpha.deleteJob"]["destructive"] = {"kind": "data"}
        self.assertTrue(self.set(doc)["saved"])
        self.assertFalse(self.set('{"format": 1, "package": "openmediavault-alpha", "calls": {"Alpha.x": {}}}')["saved"])
        self.assertEqual(self.call(self.view(), "Alpha.deleteJob")["kind"], "data")

    def test_a_page_setup_for_an_older_version_keeps_its_version(self):
        doc = {
            "format": 1,
            "package": "openmediavault-alpha",
            "pluginVersion": "1.0.0-1",
            "pages": {"omv-services-alpha-gone-page": {"opensHere": False}},
            "calls": {"Alpha.deleteJob": {"destructive": {"kind": "data"}}},
        }
        answer = self.set(doc)
        self.assertTrue(answer["saved"], answer)
        self.assertIn("omv-services-alpha-gone-page", answer["pageSetup"]["setAside"][0])
        with open(State(self.state).correction_file("openmediavault-alpha"), encoding="utf-8") as fh:
            self.assertEqual(json.load(fh)["pluginVersion"], "1.0.0-1")

    def test_the_cli_says_it_in_words(self):
        path = os.path.join(self.tmp, "bad.json")
        with open(path, "w", encoding="utf-8") as fh:
            fh.write('{"format": 1, "package": "openmediavault-beta"}')
        code, out = self.run_cli("set-corrections", "openmediavault-alpha", path)
        self.assertEqual(code, 1)
        self.assertIn("refused, and nothing changed", out)
        self.assertNotIn("contract", out.lower())

    # --- reset-corrections -------------------------------------------------------------------

    def test_reset(self):
        doc = self.view()["pageSetup"]
        doc["calls"]["Alpha.deleteVolume"]["destructive"] = {"kind": "service"}
        self.assertTrue(self.set(doc)["saved"])
        code, out = self.run_cli("reset-corrections", "openmediavault-alpha", "--json")
        self.assertEqual(code, 0)
        answer = json.loads(out)
        self.assertTrue(answer["reset"])
        self.assertEqual(self.call(answer["pageSetup"], "Alpha.deleteVolume")["kind"], "data")
        self.assertEqual(self.index_ids()["alpha"]["calls"]["Alpha.deleteVolume"]["destructive"]["kind"], "data")
        code, out = self.run_cli("reset-corrections", "openmediavault-alpha", "--json")
        self.assertFalse(json.loads(out)["reset"])

    def test_the_index_keeps_the_other_plugins(self):
        ctx = ctx_for(self.state)
        from omv_atrium_ui_plugins import index

        index.write(self.out, index.make(ctx, index.build_all(ctx)))
        doc = self.view()["pageSetup"]
        doc["calls"]["Alpha.deleteVolume"]["destructive"] = {"kind": "access"}
        self.assertTrue(self.set(doc)["saved"])
        self.assertEqual(sorted(self.index_ids()), ["alpha", "beta"])


if __name__ == "__main__":
    unittest.main()
