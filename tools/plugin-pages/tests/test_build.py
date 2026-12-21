# SPDX-License-Identifier: GPL-3.0-or-later
"""The fixture plugins, from their files to the index."""

import io
import json
import os
import shutil
import stat
import tempfile
import unittest

from tests import TREE

from omv_atrium_ui_plugins import build, cli, fragment, index, jsonschema, packages
from omv_atrium_ui_plugins.state import State


def ctx_for(state_dir=None, tree=TREE):
    return build.Context(packages.SourceTree.scan(tree), State(state_dir) if state_dir else None)


def page(result, slug):
    return next(p for p in result.pages if p.slug == slug)


class Base(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp(prefix="atrium-ui-plugins-")
        self.state = os.path.join(self.tmp, "state")

    def tearDown(self):
        shutil.rmtree(self.tmp)

    def build(self, name, version=None):
        ctx = ctx_for(self.state)
        versions = dict(ctx.source.plugins())
        return build.build(ctx, name, version or versions[name])

    def correct(self, name, frag):
        path = State(self.state).correction_file(name)
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, "w", encoding="utf-8") as fh:
            fh.write(frag if isinstance(frag, str) else json.dumps(frag))


class AlphaTest(Base):
    """A generated page setup: settings-only and erasing deletes, a task, unsupported pages."""

    def setUp(self):
        super().setUp()
        self.r = self.build("openmediavault-alpha")

    def test_published_and_generated(self):
        self.assertTrue(self.r.published)
        self.assertEqual(self.r.source, "generated")
        self.assertTrue(all(c[1] for c in self.r.checks))

    def test_a_settings_only_delete_is_access(self):
        d = self.r.calls["Alpha.deleteJob"]["destructive"]
        self.assertEqual(d["kind"], "access")
        self.assertEqual(d["lost"], "Only its settings are removed.")
        self.assertIn("a page deletes with it", d["reasons"])

    def test_an_erasing_delete_is_data_with_a_typed_name(self):
        d = self.r.calls["Alpha.deleteVolume"]["destructive"]
        self.assertEqual(d["kind"], "data")
        self.assertEqual(d["lost"], "This may erase data that cannot be recovered.")
        self.assertIn("its PHP runs rm", d["reasons"])
        self.assertEqual(d["typeField"], "name")

    def test_a_task_is_data_and_a_task(self):
        c = self.r.calls["Alpha.runJob"]
        self.assertTrue(c["task"])
        self.assertEqual(c["destructive"]["kind"], "data")
        self.assertIn("a page runs it as a background job", c["destructive"]["reasons"])

    def test_reads_are_not_destructive(self):
        for key in ("Alpha.getJobList", "Alpha.getSettings", "Alpha.getVolumeList"):
            self.assertIsNone(self.r.calls[key]["destructive"], key)
            self.assertTrue(self.r.calls[key]["readonly"], key)
        self.assertFalse(self.r.calls["Alpha.setSettings"]["readonly"])

    def test_unsupported_pages_stay_classic(self):
        # Its one graph has no name (`id` only changes looks): no image to show.
        self.assertEqual(page(self.r, "graphs").problems, ["a graph without a name"])
        self.assertIn("field type datatable", page(self.r, "peers").problems[0])
        self.assertTrue(page(self.r, "jobs").opens)

    def test_html_in_a_hint_becomes_plain_words(self):
        fields = page(self.r, "settings").config["fields"]
        port = next(f for f in fields if f.get("name") == "port")
        self.assertEqual(port["hint"], "Read the manual first, or see")
        self.assertNotIn("example.org", json.dumps(self.r.entry))

    def test_request_schema_from_the_datamodel(self):
        req = self.r.calls["Alpha.setSettings"]["request"]
        self.assertEqual(req["x-omv-datamodel"], "rpc.alpha.setsettings")
        self.assertEqual(req["properties"]["port"]["maximum"], 65535)

    def test_secret_and_picker(self):
        fields = {f.get("name"): f for f in page(self.r, "settings").config["fields"]}
        self.assertTrue(fields["password"]["secret"])
        self.assertEqual(fields["sharedfolderref"]["picker"], "sharedFolder")
        self.assertEqual(self.r.calls["ShareMgmt.enumerateSharedFolders"]["picker"], "sharedFolder")

    def test_menu(self):
        menu = {m["path"]: m for m in self.r.menu}
        self.assertEqual(menu["services.alpha"]["group"], "services")
        self.assertEqual(menu["services.alpha.settings"]["page"], "settings")
        self.assertEqual(menu["services.alpha.settings"]["icon"], "tune")
        self.assertIsNone(menu["services.alpha.jobs"]["icon"])  # "<script>" is not an icon name

    def test_a_back_link_to_a_menu_group(self):
        # The interface has no page for a menu group: it opens the dashboard.
        buttons = page(self.r, "settings").config["buttons"]
        self.assertEqual(buttons[1]["execute"], {"type": "link", "to": {"core": "/"}})


class BetaTest(Base):
    """A packaged page setup, a link to another plugin, a call to another package."""

    def setUp(self):
        super().setUp()
        self.r = self.build("openmediavault-beta")

    def test_packaged(self):
        self.assertTrue(self.r.published)
        self.assertEqual(self.r.source, "packaged")
        self.assertEqual(self.r.entry["source"], "packaged")

    def test_the_fragment_sets_kind_and_words(self):
        c = self.r.calls["Beta.deleteItem"]
        self.assertEqual(c["destructive"]["kind"], "access")
        self.assertEqual(c["destructive"]["lost"], "Only the item's settings are removed.")
        self.assertEqual(c["from"]["destructive"], "packaged")
        self.assertEqual(self.r.calls["Beta.getItemList"]["omit"], ["data[].secret"])
        self.assertEqual(page(self.r, "items").title, "All items")
        name = next(f for f in page(self.r, "items-edit").config["fields"] if f.get("name") == "name")
        self.assertEqual(name["label"], "Item name")
        self.assertIn("template", name["hint"])

    def test_without_the_fragment_the_delete_would_be_data(self):
        tree = os.path.join(self.tmp, "tree")
        shutil.copytree(TREE, tree)
        os.unlink(os.path.join(tree, "openmediavault-beta", packages.FRAGMENT_DIR, "openmediavault-beta.json"))
        r = build.build(ctx_for(None, tree), "openmediavault-beta", "2.0.0-1")
        self.assertEqual(r.source, "generated")
        self.assertEqual(r.calls["Beta.deleteItem"]["destructive"]["kind"], "data")

    def test_the_fragment_keeps_a_page_classic(self):
        p = page(self.r, "info")
        self.assertFalse(p.opens)
        self.assertEqual(p.closed_by, "packaged")
        self.assertNotIn("Beta.getInfo", self.r.calls)

    def test_a_link_to_another_plugin_is_refused(self):
        self.assertEqual(page(self.r, "links").problems, ["it links to a page outside this plugin"])

    def test_a_call_to_another_package_is_refused(self):
        self.assertIn("Config.applyChanges, a service of another package", page(self.r, "apply").problems[0])
        self.assertNotIn("Config.applyChanges", self.r.entry["calls"])
        configs = json.dumps([p.get("config") for p in self.r.entry["pages"]])
        self.assertNotIn("Config.applyChanges", configs)

    def test_a_core_picker_call_is_allowed(self):
        c = self.r.calls["UserMgmt.enumerateAllUsers"]
        self.assertEqual(c["picker"], "user")
        self.assertTrue(c["readonly"])

    def test_edit_page_has_its_item(self):
        p = page(self.r, "items-edit")
        self.assertEqual(p.param, "uuid")
        edit = page(self.r, "items").config["actions"][1]["execute"]["to"]
        self.assertEqual(edit["page"], "items-edit")
        self.assertEqual(edit["item"], {"template": [{"out": {"path": ["_selected", 0, "uuid"]}}]})


class FragmentTest(Base):
    def frag(self, **kw):
        base = {"format": 1, "package": "openmediavault-alpha"}
        base.update(kw)
        return base

    def test_a_correction_that_adds_a_call_is_refused(self):
        self.correct("openmediavault-alpha", self.frag(pluginVersion="1.2.0-1", calls={"Alpha.dropEverything": {"readonly": True}}))
        r = self.build("openmediavault-alpha")
        self.assertFalse(r.corrected)
        self.assertIn("Alpha.dropEverything", r.correction_refused[0])
        self.assertNotIn("Alpha.dropEverything", r.calls)

    def test_a_setting_for_a_call_of_a_classic_page_is_kept_aside_quietly(self):
        self.correct("openmediavault-alpha", self.frag(pluginVersion="1.2.0-1", calls={"Alpha.getStats": {"readonly": True}}))
        r = self.build("openmediavault-alpha")
        self.assertTrue(r.corrected)
        self.assertEqual(r.correction_refused, [])
        self.assertNotIn("Alpha.getStats", r.calls)

    def test_a_correction_with_a_request_or_role_is_refused(self):
        self.correct(
            "openmediavault-alpha",
            self.frag(calls={"Alpha.deleteJob": {"role": "user", "request": {"type": "object"}}}),
        )
        r = self.build("openmediavault-alpha")
        self.assertFalse(r.corrected)
        self.assertTrue(any("does not match the page setup format" in x for x in r.correction_refused))
        self.assertEqual(r.calls["Alpha.deleteJob"]["role"], "admin")

    def test_a_correction_lowers_a_kind(self):
        self.correct("openmediavault-alpha", self.frag(calls={"Alpha.deleteVolume": {"destructive": {"kind": "access"}}}))
        r = self.build("openmediavault-alpha")
        self.assertTrue(r.corrected)
        d = r.calls["Alpha.deleteVolume"]["destructive"]
        self.assertEqual((d["kind"], d["lost"], d["typeField"]), ("access", "Only its settings are removed.", None))
        self.assertEqual(r.calls["Alpha.deleteVolume"]["from"]["destructive"], "correction")
        self.assertTrue(r.entry["corrected"])

    def test_corrections_win_over_the_packaged_fragment(self):
        self.correct(
            "openmediavault-beta",
            {"format": 1, "package": "openmediavault-beta", "calls": {"Beta.deleteItem": {"destructive": {"kind": "data", "typeField": "name"}}}},
        )
        r = self.build("openmediavault-beta")
        d = r.calls["Beta.deleteItem"]["destructive"]
        self.assertEqual((d["kind"], d["typeField"]), ("data", "name"))
        self.assertEqual(r.calls["Beta.deleteItem"]["from"]["destructive"], "correction")

    def test_after_an_upgrade_a_missing_name_is_set_aside(self):
        self.correct(
            "openmediavault-alpha",
            self.frag(pluginVersion="1.1.0-1", pages={"omv-services-alpha-gone-page": {"opensHere": False}}, calls={"Alpha.deleteJob": {"destructive": {"kind": "data"}}}),
        )
        r = self.build("openmediavault-alpha")
        self.assertTrue(r.corrected)
        self.assertEqual(r.calls["Alpha.deleteJob"]["destructive"]["kind"], "data")
        self.assertIn("omv-services-alpha-gone-page", r.set_aside[0])

    def test_a_correction_cannot_open_a_page_that_cannot_be_drawn(self):
        self.correct("openmediavault-alpha", self.frag(pages={"omv-services-alpha-peers-form-page": {"opensHere": True}}))
        r = self.build("openmediavault-alpha")
        self.assertFalse(r.corrected)
        self.assertIn("cannot draw", r.correction_refused[0])
        self.assertFalse(page(r, "peers").opens)

    def test_a_correction_for_another_plugin_is_refused(self):
        self.correct("openmediavault-alpha", {"format": 1, "package": "openmediavault-beta"})
        r = self.build("openmediavault-alpha")
        self.assertIn("not openmediavault-alpha", r.correction_refused[0])

    def test_html_and_addresses_are_refused(self):
        for words in ("<b>Bold</b> label", "See https://www.example.org", "{% if x %}y{% endif %}"):
            with self.assertRaises(fragment.Refused, msg=words):
                fragment.parse(json.dumps(self.frag(pages={"p": {"title": words}})))

    def test_text_limits(self):
        with self.assertRaises(fragment.Refused):
            fragment.parse(json.dumps(self.frag(pages={"p": {"title": "x" * 81}})))
        with self.assertRaises(fragment.Refused):
            fragment.parse(b"{" + b" " * (fragment.SIZE_LIMIT + 1) + b"}")

    def test_x_omv_download_has_no_place(self):
        with self.assertRaises(fragment.Refused):
            fragment.parse(json.dumps(self.frag(calls={"Alpha.getStats": {"download": {"contentType": "text/plain"}}})))

    def test_an_omv_version_it_does_not_hold_for(self):
        frag = self.frag(omv={"below": "8.0"})
        self.assertTrue(fragment.header_problems(frag, "openmediavault-alpha", "1", "8.1.0-1"))
        self.assertFalse(fragment.header_problems(self.frag(omv={"min": "8.0", "below": "9"}), "openmediavault-alpha", "1", "8.1.0-1"))

    def test_a_broken_packaged_fragment_keeps_the_plugin_classic(self):
        tree = os.path.join(self.tmp, "tree")
        shutil.copytree(TREE, tree)
        path = os.path.join(tree, "openmediavault-beta", packages.FRAGMENT_DIR, "openmediavault-beta.json")
        with open(path, "w", encoding="utf-8") as fh:
            json.dump({"format": 1, "package": "openmediavault-beta", "calls": {"Beta.nothing": {"readonly": True}}}, fh)
        r = build.build(ctx_for(None, tree), "openmediavault-beta", "2.0.0-1")
        self.assertFalse(r.published)
        self.assertFalse(r.checks[3][1])
        self.assertIn("Beta.nothing", r.checks[3][2][0])


class InstalledTest(unittest.TestCase):
    """The dpkg backend, with dpkg's answers given by the test."""

    def run_fake(self, changed):
        files = []
        for base, _d, names in os.walk(os.path.join(TREE, "openmediavault-alpha", "usr")):
            files += ["/" + os.path.relpath(os.path.join(base, n), os.path.join(TREE, "openmediavault-alpha")) for n in names]

        class Done:
            def __init__(self, out, code=0):
                self.stdout, self.returncode = out, code

        def run(args, **_kw):
            if args[:2] == ["dpkg-query", "-L"]:
                return Done("\n".join(files) + "\n")
            if args[:2] == ["dpkg", "--verify"]:
                return Done("".join(f"??5??????   /{c}\n" for c in changed))
            if args[:2] == ["dpkg-query", "-W"]:
                return Done("1.2.0-1")
            return Done("", 1)

        return packages.Installed(run=run, root=os.path.join(TREE, "openmediavault-alpha"))

    def test_owned_files(self):
        inst = self.run_fake([])
        pkg = inst.package("openmediavault-alpha")
        self.assertIn("usr/share/openmediavault/engined/rpc/alpha.inc", pkg.files)
        self.assertTrue(pkg.read("usr/share/openmediavault/engined/rpc/alpha.inc").startswith("<?php"))
        with self.assertRaises(packages.NotOwned):
            pkg.read("etc/passwd")

    def test_a_changed_file_fails_check_one(self):
        rel = "usr/share/openmediavault/engined/rpc/alpha.inc"
        inst = self.run_fake([rel])
        pkg = inst.package("openmediavault-alpha")
        self.assertIn(rel, pkg.changed)
        with self.assertRaises(packages.NotOwned):
            pkg.read(rel)

        class Src:
            def package(self, name):
                return pkg

            def owner(self, rel):
                return None

            def core(self):
                return packages.SourceTree.scan(TREE).core()

        ctx = build.Context(Src(), None)
        r = build.build(ctx, "openmediavault-alpha", "1.2.0-1")
        self.assertFalse(r.checks[0][1])
        self.assertIn("was changed", r.checks[0][2][0])
        self.assertFalse(r.published)


class IndexTest(Base):
    def test_index_matches_its_schema_and_is_written_whole(self):
        ctx = ctx_for(self.state)
        results = index.build_all(ctx)
        doc = index.make(ctx, results)
        self.assertEqual([p["id"] for p in doc["plugins"]], ["alpha", "beta"])
        self.assertEqual(jsonschema.errors(jsonschema.load("plugin-index.schema.json"), doc), [])
        out = os.path.join(self.tmp, "www", "plugins", "index.json")
        index.write(out, doc)
        self.assertEqual(stat.S_IMODE(os.stat(out).st_mode), 0o644)
        with open(out, encoding="utf-8") as fh:
            self.assertEqual(json.load(fh), doc)
        self.assertEqual([n for n in os.listdir(os.path.dirname(out))], ["index.json"])

    def test_a_disabled_plugin_is_left_out(self):
        State(self.state).set_disabled("openmediavault-alpha", True)
        ctx = ctx_for(self.state)
        doc = index.make(ctx, index.build_all(ctx))
        self.assertEqual([p["id"] for p in doc["plugins"]], ["beta"])
        State(self.state).set_disabled("openmediavault-alpha", False)
        ctx = ctx_for(self.state)
        self.assertEqual(len(index.make(ctx, index.build_all(ctx))["plugins"]), 2)

    def test_nothing_in_the_index_is_markup(self):
        ctx = ctx_for(self.state)
        doc = index.dumps(index.make(ctx, index.build_all(ctx)))
        for bad in ("<a ", "<script", "href", "http://", "https://"):
            self.assertNotIn(bad, doc)


class CliTest(Base):
    def run_cli(self, *args):
        out = io.StringIO()
        code = cli.main(list(args), out)
        return code, out.getvalue()

    def test_status_says_page_setup_never_contract(self):
        code, out = self.run_cli("status", "--tree", TREE, "--state", self.state)
        self.assertEqual(code, 0)
        self.assertIn("page setup", out)
        self.assertNotIn("contract", out.lower())
        self.assertNotIn("fragment", out.lower())
        self.assertIn("Alpha.deleteVolume: data", out)
        self.assertIn("Alpha.deleteJob: access", out)

    def test_rebuild_enable_disable(self):
        out_file = os.path.join(self.tmp, "index.json")
        code, out = self.run_cli("disable", "openmediavault-beta", "--tree", TREE, "--state", self.state, "--out", out_file)
        self.assertEqual(code, 0)
        with open(out_file, encoding="utf-8") as fh:
            self.assertEqual([p["id"] for p in json.load(fh)["plugins"]], ["alpha"])
        code, _ = self.run_cli("enable", "openmediavault-beta", "--tree", TREE, "--state", self.state, "--out", out_file)
        with open(out_file, encoding="utf-8") as fh:
            self.assertEqual(len(json.load(fh)["plugins"]), 2)
        code, _ = self.run_cli("disable", "openmediavault-nothing", "--tree", TREE, "--state", self.state, "--out", out_file)
        self.assertEqual(code, 1)

    def test_check_a_page_setup(self):
        good = os.path.join(self.tmp, "good.page-setup.json")
        with open(good, "w", encoding="utf-8") as fh:
            json.dump({"format": 1, "package": "openmediavault-alpha", "calls": {"Alpha.runJob": {"destructive": {"kind": "service"}}}}, fh)
        code, out = self.run_cli("check", good, "--tree", TREE)
        self.assertEqual(code, 0, out)
        self.assertIn("Alpha.runJob: service", out)
        self.assertIn("Nothing was published", out)
        bad = os.path.join(self.tmp, "bad.page-setup.json")
        with open(bad, "w", encoding="utf-8") as fh:
            json.dump({"format": 1, "package": "openmediavault-alpha", "calls": {"Alpha.secret": {"readonly": True}}}, fh)
        code, out = self.run_cli("check", bad, "--tree", TREE)
        self.assertEqual(code, 1)
        self.assertIn("Alpha.secret", out)


if __name__ == "__main__":
    unittest.main()
