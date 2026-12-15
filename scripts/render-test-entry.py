"""Render the actual website template for the browser deployment regression tests."""
import json
from pathlib import Path
import sys

from jinja2 import DebugUndefined, Environment

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root))
from esafe_reports.build import load_viewer_entry

entry = load_viewer_entry(root)
context = {
    "viewer_js": "/assets/esafe_reports/viewer/" + entry["file"],
    "viewer_css": ["/assets/esafe_reports/viewer/" + p for p in entry.get("css", [])],
    "csrf_json": json.dumps("test-csrf-token"),
}
template = (root / "esafe_reports/www/esafe-reports.html").read_text(encoding="utf-8")
html = Environment(undefined=DebugUndefined, autoescape=True).from_string(template).render(context)
output = root / "artifacts/rendered-entry.html"
output.parent.mkdir(exist_ok=True)
output.write_text(html, encoding="utf-8")
print("Rendered actual website entry for browser regression testing.")
