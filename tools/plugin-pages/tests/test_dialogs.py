# SPDX-License-Identifier: GPL-3.0-or-later
"""A table's form dialogs (OMV's formDialog actions), from the synthetic plugin gamma to the index
and its page setup."""

import io
import json
import os
import shutil
import tempfile
import unittest

from tests import HERE, TREE

from omv_atrium_ui_plugins import build, cli, index, packages
from omv_atrium_ui_plugins.state import State

CORE = os.path.join(TREE, "openmediavault")
GAMMA = os.path.join(HERE, "fixtures", "dialogs", "openmediavault-gamma")
PACKAGE = "openmediavault-gamma"


def actions_of(result, slug):
    pg = next(p for p in result.pages if p.slug == slug)
    return pg.config["actions"]


def action(actions, words):
    for a in actions:
        if a.get("tooltip") == words or a.get("label") == words:
            return a
        found = action(a.get("actions") or [], words) if a.get("kind") == "menu" else None
        if found is not None:
            return found
    return None


class DialogTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp(prefix="atrium-ui-dialogs-")
        self.state = os.path.join(self.tmp, "state")
        self.ctx = build.Context(packages.SourceTree.scan(CORE, GAMMA), State(self.state))
        self.r = build.build(self.ctx, PACKAGE, "3.0.0-1")
        self.actions = actions_of(self.r, "items")

    def tearDown(self):
        shutil.rmtree(self.tmp)

    def test_the_page_opens_and_the_entry_matches_the_index_format(self):
        self.assertTrue(self.r.published)
        doc = index.make(self.ctx, [self.r])
        self.assertEqual([p["id"] for p in doc["plugins"]], ["gamma"])

    def test_a_dialog_without_a_selection(self):
        a = action(self.actions, "Import")
        self.assertNotIn("enabled", a)
        ex = a["execute"]
        self.assertEqual((ex["type"], ex["title"]), ("dialog", "Import items"))
        self.assertEqual([f["type"] for f in ex["fields"]], ["textarea", "checkbox", "hint"])
        self.assertEqual(ex["submit"]["label"], "Import")
        req = ex["submit"]["execute"]["request"]
        self.assertEqual((ex["submit"]["execute"]["type"], req["call"]), ("request", "Gamma.importItems"))
        self.assertEqual(req["successNotification"], "Items imported.")
        self.assertNotIn("intersect", req)

    def test_a_request_without_a_datamodel_takes_the_fields_it_sends(self):
        schema = self.r.calls["Gamma.importItems"]["request"]
        self.assertEqual(sorted(schema["properties"]), ["replace", "text"])
        self.assertFalse(schema["additionalProperties"])

    def test_the_row_is_the_dialogs_context(self):
        ex = next(a for a in self.actions if a["kind"] == "edit")["execute"]
        self.assertEqual(ex["type"], "dialog")
        self.assertEqual(ex["subtitle"], "The item's choice and offset.")
        self.assertEqual(ex["cancelLabel"], "Close")
        uuid = next(f for f in ex["fields"] if f["name"] == "uuid")
        self.assertEqual(uuid["value"], {"template": [{"out": {"path": ["_selected", 0, "uuid"]}}]})
        choice = next(f for f in ex["fields"] if f["name"] == "choice")
        self.assertEqual(choice["options"]["call"], "Gamma.getChoices")
        # The dialog's list is one of the page's reads; its save the datamodel's request.
        self.assertTrue(self.r.calls["Gamma.getChoices"]["readonly"])
        self.assertEqual(self.r.calls["Gamma.setItem"]["request"]["x-omv-datamodel"], "rpc.gamma.setitem")
        self.assertIsNone(self.r.calls["Gamma.setItem"]["destructive"])

    def test_intersect_params_sends_only_the_named_parameters(self):
        a = action(self.actions, "Rename")
        self.assertEqual(a["enabled"], {"minSelected": 1, "maxSelected": 1})
        req = a["execute"]["submit"]["execute"]["request"]
        self.assertTrue(req["intersect"])
        # OMV's intersectParams keeps the parameters that are also fields: not old, not note.
        self.assertEqual(sorted(req["params"]), ["newname", "uuid"])
        self.assertEqual(sorted(self.r.calls["Gamma.renameItem"]["request"]["properties"]), ["newname", "uuid"])

    def test_a_destructive_dialog_keeps_its_confirmation(self):
        d = self.r.calls["Gamma.restoreItem"]["destructive"]
        self.assertEqual(d["kind"], "data")
        self.assertIn('its name says "restore"', d["reasons"])
        self.assertEqual(d["typeField"], "name")

    def test_a_dialog_that_starts_a_task(self):
        run = action(self.actions, "Pull")["execute"]["submit"]["execute"]
        self.assertEqual((run["type"], run["title"], run["startOnInit"]), ("task", "Pull item", True))
        c = self.r.calls["Gamma.pullBg"]
        self.assertTrue(c["task"])
        # A job whose name says it pulls adds; nothing else says it erases.
        self.assertIsNone(c["destructive"])
        # A task sends only its own parameters, not the dialog's fields.
        self.assertEqual(sorted(c["request"]["properties"]), ["source"])

    def test_a_dialog_with_a_code_field_opens(self):
        # Slice 8: a codeEditor field is drawn, in a dialog as in a form.
        editor = next(p for p in self.r.pages if p.slug == "editor")
        self.assertTrue(editor.opens, editor.problems)
        self.assertEqual(self.r.calls["Gamma.importItems"]["usedBy"], ["editor", "items"])

    def test_a_table_names_the_paging_the_classic_page_sends(self):
        # OMV's datatable page always sends start and limit: a list method that checks nothing
        # takes them in its request, and the store's own parameters stay as the page wrote them.
        events = next(p for p in self.r.pages if p.slug == "events")
        self.assertTrue(events.opens, events.problems)
        self.assertEqual(events.config["store"]["params"], {})
        req = self.r.calls["Gamma.getEventList"]["request"]
        self.assertIsNone(req["x-omv-datamodel"])
        self.assertEqual(sorted(req["properties"]), ["limit", "start"])
        self.assertFalse(req["additionalProperties"])
        # A list method that checks its parameters keeps its datamodel's schema.
        listed = self.r.calls["Gamma.getItemList"]["request"]
        self.assertEqual(listed["x-omv-datamodel"], "rpc.common.getlist")
        self.assertEqual(sorted(listed["required"]), ["limit", "start"])

    def test_what_keeps_a_page_classic(self):
        why = {p.slug: p.problems for p in self.r.pages if not p.opens}
        self.assertEqual(sorted(why), ["settings", "silent"])
        self.assertEqual(why["silent"], ["a dialog whose button runs nothing"])
        self.assertIn("only from a table's actions", why["settings"][0])
        # The calls of pages that stay classic do not reach the index.
        self.assertNotIn("Gamma.setSettings", self.r.calls)


class DialogPageSetupTest(unittest.TestCase):
    """The dialogs' calls and fields are in the plugin's page setup and take corrections."""

    def setUp(self):
        self.tmp = tempfile.mkdtemp(prefix="atrium-ui-dialogs-")
        self.state = os.path.join(self.tmp, "state")
        self.out = os.path.join(self.tmp, "www", "index.json")

    def tearDown(self):
        shutil.rmtree(self.tmp)

    def run_cli(self, *args):
        out = io.StringIO()
        code = cli.main([*args, "--tree", CORE, "--tree", GAMMA, "--state", self.state, "--out", self.out], out)
        self.assertEqual(code, 0, out.getvalue())
        return json.loads(out.getvalue())

    def test_dialog_calls_and_fields_are_in_the_page_setup(self):
        v = self.run_cli("page-setup", PACKAGE, "--json")
        keys = [c["key"] for c in v["calls"]]
        for key in ("Gamma.importItems", "Gamma.setItem", "Gamma.renameItem", "Gamma.restoreItem", "Gamma.pullBg"):
            self.assertIn(key, keys)
        items = next(p for p in v["pages"] if p["component"] == "omv-services-gamma-item-datatable-page")
        self.assertIn("point", [f["name"] for f in items["fields"]])

    def test_a_correction_of_a_dialog_call_and_field(self):
        doc = self.run_cli("page-setup", PACKAGE, "--json")["pageSetup"]
        doc["calls"]["Gamma.restoreItem"]["destructive"] = {"kind": "access"}
        doc["pages"]["omv-services-gamma-item-datatable-page"].setdefault("fields", {})["point"] = {"label": "Snapshot"}
        path = os.path.join(self.tmp, "in.page-setup.json")
        with open(path, "w", encoding="utf-8") as fh:
            json.dump(doc, fh)
        answer = self.run_cli("set-corrections", PACKAGE, path, "--json")
        self.assertTrue(answer["saved"], answer)
        with open(self.out, encoding="utf-8") as fh:
            entry = json.load(fh)["plugins"][0]
        self.assertEqual(entry["calls"]["Gamma.restoreItem"]["destructive"]["kind"], "access")
        restore = action(next(p for p in entry["pages"] if p["slug"] == "items")["config"]["actions"], "Restore")
        point = next(f for f in restore["execute"]["fields"] if f["name"] == "point")
        self.assertEqual(point["label"], "Snapshot")


if __name__ == "__main__":
    unittest.main()
