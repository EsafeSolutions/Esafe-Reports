import importlib
import json
from pathlib import Path
import sys
import tempfile
import types
import unittest
from unittest.mock import Mock, patch

from jinja2 import DebugUndefined, Environment

from esafe_reports.build import load_viewer_entry, publish_viewer_assets
from esafe_reports import hooks

ROOT = Path(__file__).resolve().parents[2]


def fixture_build(root):
    viewer = root / "esafe_reports" / "public" / "viewer"
    (viewer / ".vite").mkdir(parents=True)
    (viewer / "assets").mkdir()
    (viewer / "assets" / "app.js").write_text("// compiled viewer", encoding="utf-8")
    (viewer / "assets" / "app.css").write_text("body{}", encoding="utf-8")
    (viewer / ".vite" / "manifest.json").write_text(json.dumps({"index.html":{"file":"assets/app.js","css":["assets/app.css"]}}), encoding="utf-8")
    return viewer


class EntryTests(unittest.TestCase):
    def setUp(self):
        self.temporary=tempfile.TemporaryDirectory()
        self.addCleanup(self.temporary.cleanup)
        self.root=Path(self.temporary.name)
        self.viewer=fixture_build(self.root)
        self.fake=types.ModuleType("frappe")
        self.fake.__path__=[]
        self.fake.session=types.SimpleNamespace(user="user@example.com")
        self.fake.local=types.SimpleNamespace(flags=types.SimpleNamespace())
        self.fake.get_cached_value=Mock(return_value="System User")
        self.fake.get_app_path=Mock(return_value=str(self.root/"esafe_reports"))
        self.fake.PermissionError=PermissionError
        self.fake.Redirect=type("Redirect",(Exception,),{})
        def throw(message,exc=ValueError): raise exc(message)
        self.fake.throw=throw
        self.sessions=types.ModuleType("frappe.sessions")
        self.sessions.get_csrf_token=Mock(return_value="test-csrf-token")
        self.fake.sessions=self.sessions
        self.modules=patch.dict(sys.modules,{"frappe":self.fake,"frappe.sessions":self.sessions})
        self.modules.start();self.addCleanup(self.modules.stop)
        sys.modules.pop("esafe_reports.www.esafe_reports",None)
        self.controller=importlib.import_module("esafe_reports.www.esafe_reports")

    def test_hyphenated_route_has_the_underscore_controller_frappe_loads(self):
        website=ROOT/"esafe_reports"/"www"
        html=website/"esafe-reports.html"
        controller=html.with_name(html.stem.replace("-","_")+".py")
        self.assertTrue(controller.is_file())
        self.assertFalse(html.with_suffix(".py").exists())

    def test_authenticated_entry_resolves_css_js_and_csrf(self):
        context=types.SimpleNamespace()
        self.controller.get_context(context)
        self.assertEqual(context.viewer_js,"/assets/esafe_reports/viewer/assets/app.js")
        self.assertEqual(context.viewer_css,["/assets/esafe_reports/viewer/assets/app.css"])
        self.assertEqual(json.loads(context.csrf_json),"test-csrf-token")
        self.assertEqual(context.no_cache,1)
        template=(ROOT/"esafe_reports/www/esafe-reports.html").read_text(encoding="utf-8")
        rendered=Environment(undefined=DebugUndefined,autoescape=True).from_string(template).render(vars(context))
        self.assertNotIn("{{",rendered)
        self.assertIn('src="/assets/esafe_reports/viewer/assets/app.js"',rendered)
        self.assertIn("Opening your report workspace",rendered)

    def test_guest_redirects_before_reading_assets_or_creating_csrf(self):
        self.fake.session.user="Guest"
        with self.assertRaises(self.fake.Redirect):self.controller.get_context(types.SimpleNamespace())
        self.assertEqual(self.fake.local.flags.redirect_location,"/login?redirect-to=/esafe-reports")
        self.fake.get_app_path.assert_not_called()
        self.sessions.get_csrf_token.assert_not_called()

    def test_website_users_cannot_open_the_app(self):
        self.fake.get_cached_value.return_value="Website User"
        with self.assertRaises(PermissionError):self.controller.get_context(types.SimpleNamespace())

    def test_unbuilt_app_has_an_actionable_error(self):
        (self.viewer/".vite/manifest.json").unlink()
        with self.assertRaisesRegex(ValueError,"bench build --app esafe_reports"):
            self.controller.get_context(types.SimpleNamespace())

    def test_missing_context_renders_an_error_instead_of_empty_script_sources(self):
        template=(ROOT/"esafe_reports/www/esafe-reports.html").read_text(encoding="utf-8")
        html=Environment(undefined=DebugUndefined,autoescape=True).from_string(template).render()
        self.assertIn("ESAFE Reports needs an update",html)
        self.assertNotIn("{{",html)
        self.assertNotIn('type="module"',html)

    def test_missing_or_outside_manifest_assets_are_rejected(self):
        (self.viewer/"assets/app.js").unlink()
        with self.assertRaises(ValueError):load_viewer_entry(self.root)
        (self.viewer/".vite/manifest.json").write_text(json.dumps({"index.html":{"file":"../../outside.js"}}))
        with self.assertRaises(ValueError):load_viewer_entry(self.root)

    def test_hard_link_bench_build_publishes_viewer_assets(self):
        app=self.root/"bench/apps/esafe_reports"
        fixture_build(app)
        destination=self.root/"bench/sites/assets/esafe_reports"
        destination.mkdir(parents=True)
        publish_viewer_assets(app)
        self.assertTrue((destination/"viewer/assets/app.js").is_file())
        self.assertTrue((destination/"viewer/.vite/manifest.json").is_file())

    def test_apps_screen_and_build_hooks_are_registered(self):
        tile=hooks.add_to_apps_screen[0]
        self.assertEqual(tile["route"],"/esafe-reports?v=0.2.1")
        self.assertEqual(tile["title"],"ESAFE Reports")
        self.assertTrue((ROOT/"esafe_reports/public/images/esafe-reports.svg").is_file())
        self.assertEqual(hooks.after_build,"esafe_reports.build.build_viewer")

    def test_launcher_permission_is_for_desk_users_only(self):
        sys.modules.pop("esafe_reports.permissions",None)
        permissions=importlib.import_module("esafe_reports.permissions")
        self.assertTrue(permissions.can_open_app())
        self.fake.session.user="Guest";self.assertFalse(permissions.can_open_app())
        self.fake.session.user="user@example.com";self.fake.get_cached_value.return_value="Website User"
        self.assertFalse(permissions.can_open_app())
