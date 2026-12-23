# SPDX-License-Identifier: GPL-3.0-or-later
"""Text, templates, PHP and datamodels, read one at a time."""

import unittest

from tests import TREE  # noqa: F401  (sets the import path)

from omv_atrium_ui_plugins import classify, datamodel, php, template, text


class TextTest(unittest.TestCase):
    def test_gettext_gives_the_english_words(self):
        self.assertEqual(text.plain('_("Shared folder")'), "Shared folder")
        self.assertEqual(text.strip_gettext({"a": ["_('Tags')"]}), {"a": ["Tags"]})

    def test_html_keeps_its_words_and_drops_its_addresses(self):
        s = "Please check the <a href='http://www.example.org/x' target='_blank'>manual page</a> for more details."
        self.assertEqual(text.plain(s), "Please check the manual page for more details.")
        self.assertEqual(text.plain("Use the <em>admin</em> account &amp; change it."), "Use the admin account & change it.")
        self.assertEqual(text.plain("See https://www.example.org/more."), "See")
        self.assertEqual(text.plain("Bad <script>alert(1)</script>words"), "Bad words")

    def test_long_text_is_cut_at_a_word(self):
        s = text.plain("word " * 100, 40)
        self.assertLessEqual(len(s), 40)
        self.assertTrue(s.endswith("\u2026"))

    def test_a_text_with_a_field_becomes_a_template(self):
        w = text.words('_("Updated \\"{{ name }}\\".")', "message")
        self.assertIn("template", w)
        self.assertEqual(w["template"][1], {"out": {"path": ["name"]}})


class TemplateTest(unittest.TestCase):
    def test_the_subset_compiles_to_data(self):
        nodes = template.compile_template("{{ _selected[0].uuid }}")
        self.assertEqual(nodes, [{"out": {"path": ["_selected", 0, "uuid"]}}])
        nodes = template.compile_template("{% if a %}x{% else %}{{ b | default('-') }}{% endif %}")
        self.assertEqual(nodes[0]["if"][0][0], {"path": ["a"]})

    def test_code_and_unknown_values_are_refused(self):
        for src in ("{{ location() }}", "{% for k, v in y %}{% endfor %}", "{% for x in y %}a{% else %}b{% endfor %}", "{% for loop in y %}{% endfor %}", "{{ x | items }}", "{{ _session.username }}", "{{ x | map('name') }}", "{{ x | map('map', 'join') }}"):
            with self.assertRaises(template.Unsupported, msg=src):
                template.compile_template(src)

    def test_entries_and_map_apply_a_filter_to_each_item(self):
        nodes = template.compile_template('{{ labels | entries | map("join", ":") }}')
        e = nodes[0]["out"]
        self.assertEqual((e["filter"], e["args"]), ("map", [{"lit": "join"}, {"lit": ":"}]))
        self.assertEqual(e["value"], {"filter": "entries", "value": {"path": ["labels"]}, "args": []})

    def test_a_loop_over_a_list_compiles_to_data(self):
        nodes = template.compile_template("{% for p in ports %}{{ p.port }}{% if not loop.last %},{% endif %}{% endfor %}")
        self.assertEqual((nodes[0]["for"], nodes[0]["in"]), ("p", {"path": ["ports"]}))
        self.assertEqual(nodes[0]["nodes"][0], {"out": {"path": ["p", "port"]}})
        self.assertIn(("ports",), template.paths(nodes))

    def test_the_time_now_is_a_value_with_a_fixed_format(self):
        nodes = template.compile_template("{{ moment('H:m:ss') | split(':') | get(1) }}")
        self.assertEqual(nodes[0]["out"]["value"]["value"], {"now": "H:m:ss"})
        self.assertEqual(template.compile_template("{{ moment() }}"), [{"out": {"now": "HH:mm:ss"}}])
        for src in ("{{ moment('dddd') }}", "{{ moment(fmt) }}", "{{ moment('H', 'x') }}"):
            with self.assertRaises(template.Unsupported, msg=src):
                template.compile_template(src)

    def test_a_name_set_in_the_template_may_be_read(self):
        nodes = template.compile_template("{% set _minute = minute %}{{ _minute }}")
        self.assertEqual(nodes[1], {"out": {"path": ["_minute"]}})

    def test_single_field(self):
        self.assertEqual(template.single_field(template.compile_template("{{ name | safe }}")), "name")
        self.assertIsNone(template.single_field(template.compile_template("{{ a }}:{{ b }}")))


PHP = """<?php
// a comment that says rm -rf and wipefs
class OMVRpcServiceDemo extends \\OMV\\Rpc\\ServiceAbstract {
    public function getName() { return "Demo"; }
    public function initialize() {
        $this->registerMethod("deleteRule");
        $this->registerMethod("wipeDisk");
        $this->registerMethod("getList", "listAll");
        $this->registerMethod("getInfo");
        $this->registerMethod("resetPicture");
        $this->registerMethod("dropPicture");
    }
    public function resetPicture($params, $context) {
        $imgPath = "/var/www/demo/picture.jpg";
        if (file_exists(sprintf("%s.orig", $imgPath))) {
            unlink($imgPath);
        }
        $cmd = new \\OMV\\System\\Process('dpkg-divert', [
            '--local', '--rename', '--remove', $imgPath
        ]);
        $cmd->execute();
    }
    public function dropPicture($params, $context) {
        $imgPath = "/var/www/demo/picture.jpg";
        $other = "/var/www/demo/other.jpg";
        unlink($imgPath);
        $cmd = new \\OMV\\System\\Process('dpkg-divert', [
            '--local', '--rename', '--remove', $other
        ]);
        $cmd->execute();
        $cmd = new \\OMV\\System\\Process('dpkg-divert', [
            '--add', '--local', '--rename', $imgPath
        ]);
        $cmd->execute();
    }
    public function deleteRule($params, $context) {
        $this->validateMethodContext($context, ["role" => OMV_ROLE_ADMINISTRATOR]);
        $this->validateMethodParams($params, "rpc.common.objectuuid");
        $db = \\OMV\\Config\\Database::getInstance();
        $db->delete($db->get("conf.demo.rule", $params['uuid']));
    }
    public function wipeDisk($params, $context) {
        $this->validateMethodContext($context, ["role" => OMV_ROLE_ADMINISTRATOR]);
        $this->validateMethodParams(
            $params,
            "rpc.demo.wipe"
        );
        $cmd = new \\OMV\\System\\Process("wipefs", "-a", $params['devicefile']);
        $cmd->execute();
    }
    public function listAll($params, $context) {
        $this->validateMethodContext($context, ["role" => OMV_ROLE_ADMINISTRATOR | OMV_ROLE_USER]);
        return [];
    }
    public function getInfo($params, $context) {
        $this->validateMethodParams($params, $model);
        return [];
    }
}
"""


class PhpTest(unittest.TestCase):
    def setUp(self):
        (self.svc,) = php.read_services(PHP)

    def test_service_and_methods(self):
        self.assertEqual(self.svc.name, "Demo")
        self.assertEqual(
            sorted(self.svc.methods), ["deleteRule", "dropPicture", "getInfo", "getList", "resetPicture", "wipeDisk"]
        )

    def test_roles_and_params(self):
        m = self.svc.methods
        self.assertEqual(m["deleteRule"].role, "admin")
        self.assertEqual(m["getList"].role, "user")
        self.assertEqual(m["deleteRule"].params, ["rpc.common.objectuuid"])
        self.assertEqual(m["wipeDisk"].params, ["rpc.demo.wipe"])
        self.assertTrue(m["getInfo"].params_unreadable)

    def test_erasing_and_settings_only(self):
        m = self.svc.methods
        self.assertTrue(m["deleteRule"].settings_only)
        self.assertEqual(m["deleteRule"].erases, [])
        self.assertEqual(m["wipeDisk"].erases, ["wipefs"])
        self.assertFalse(m["wipeDisk"].settings_only)

    def test_an_unlink_that_dpkg_divert_restores_is_not_an_erase(self):
        # The wallpaper plugin's reset: the package's own file comes back with --rename --remove.
        self.assertEqual(self.svc.methods["resetPicture"].erases, [])
        # Another path restored, or the same path diverted with --add, leaves the unlink an erase.
        self.assertEqual(self.svc.methods["dropPicture"].erases, ["unlink"])

    def test_comments_do_not_count(self):
        self.assertEqual(self.svc.methods["getList"].erases, [])
        self.assertEqual(self.svc.methods["deleteRule"].erases, [])


class DatamodelTest(unittest.TestCase):
    def test_translate(self):
        s = datamodel.translate(
            {
                "type": "object",
                "properties": {
                    "uuid": {"type": "string", "format": "uuidv4", "required": True},
                    "limit": {"type": ["integer", "null"]},
                    "any": {"type": "any"},
                },
            }
        )
        self.assertEqual(s["required"], ["uuid"])
        self.assertEqual(s["properties"]["limit"]["type"], ["integer", "null"])
        self.assertIn("pattern", s["properties"]["uuid"])
        self.assertEqual(s["properties"]["any"], {})

    def test_unknown_datamodel_is_refused(self):
        with self.assertRaises(datamodel.Unreadable):
            datamodel.request_schema({}, ["rpc.nowhere"])
        with self.assertRaises(datamodel.Unreadable):
            datamodel.request_schema({"a": {}, "b": {}}, ["a", "b"])

    def test_no_check_means_only_what_the_pages_send(self):
        s = datamodel.from_pages({"uuid"})
        self.assertFalse(s["additionalProperties"])
        self.assertEqual(list(s["properties"]), ["uuid"])


class NameTest(unittest.TestCase):
    def test_verbs_at_the_start_or_the_end(self):
        self.assertEqual(classify.name_verb("deleteShare"), "delete")
        self.assertEqual(classify.name_verb("imageDelete"), "delete")
        self.assertEqual(classify.name_verb("deleteObjectBg"), "delete")
        self.assertEqual(classify.name_verb("rollbackSnapshot"), "rollback")
        self.assertIsNone(classify.name_verb("getDeletedList"))
        self.assertIsNone(classify.name_verb("setSettings"))

    def test_creating_verbs_at_the_start_or_the_end(self):
        self.assertEqual(classify.creating_verb("imagePullBg"), "pull")
        self.assertEqual(classify.creating_verb("importItems"), "import")
        self.assertEqual(classify.creating_verb("scanBg"), "scan")
        self.assertIsNone(classify.creating_verb("execute"))
        # A reading verb counts first only (slice 8): "list" at the end is a noun.
        self.assertEqual(classify.creating_verb("getAddressList"), "get")
        self.assertIsNone(classify.creating_verb("runCommandList"))


class ClassifyTest(unittest.TestCase):
    """A background job is destructive by being a job only when nothing says it creates."""

    class _Use:
        def __init__(self, task=False, confirmed=False, delete=False):
            self.use, self.task, self.confirmed, self.delete, self.row_name = "run", task, confirmed, delete, None

    def method(self, name, body="$this->execBgProc(function () {});"):
        return php.Method(name, body)

    def test_a_job_that_pulls_is_not_destructive_by_itself(self):
        d, task = classify.classify("P.imagePullBg", [self._Use(task=True)], self.method("imagePullBg"))
        self.assertIsNone(d)
        self.assertTrue(task)

    def test_a_job_with_another_name_stays_data(self):
        d, _ = classify.classify("P.execute", [self._Use(task=True)], self.method("execute"))
        self.assertEqual(d["kind"], "data")
        self.assertIn("a page runs it as a background job", d["reasons"])

    def test_another_signal_keeps_a_creating_job_destructive(self):
        d, _ = classify.classify("P.importBg", [self._Use(task=True, confirmed=True)], self.method("importBg"))
        self.assertEqual(d["kind"], "data")
        self.assertIn("a page runs it as a background job", d["reasons"])
        d, _ = classify.classify(
            "P.restoreBackup", [self._Use(task=True)], self.method("restoreBackup")
        )
        self.assertIn('its name says "restore"', d["reasons"])
        d, _ = classify.classify(
            "P.pullBg", [self._Use(task=True)], self.method("pullBg", "$this->execBgProc(function () { exec('rm -rf x'); });")
        )
        self.assertEqual(d["kind"], "data")


if __name__ == "__main__":
    unittest.main()
