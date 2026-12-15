"""Build the React viewer during standard bench/Frappe Cloud asset builds."""
import json
from pathlib import Path
import shutil
import subprocess


def load_viewer_entry(app_root):
    viewer = Path(app_root) / "esafe_reports" / "public" / "viewer"
    manifest = viewer / ".vite" / "manifest.json"
    if not manifest.is_file():
        raise ValueError("The viewer manifest was not generated.")
    try:
        entry = json.loads(manifest.read_text(encoding="utf-8"))["index.html"]
        paths = [entry["file"], *entry.get("css", [])]
    except (ValueError, KeyError, TypeError) as exc:
        raise ValueError("The viewer manifest is invalid.") from exc
    for relative in paths:
        asset = (viewer / relative).resolve()
        if not asset.is_relative_to(viewer.resolve()) or not asset.is_file():
            raise ValueError("A compiled viewer asset is missing or invalid.")
    return entry


def publish_viewer_assets(app_root):
    """Handle both normal public-directory symlinks and --hard-link builds."""
    root = Path(app_root).resolve()
    if root.parent.name != "apps":
        return  # A local frontend build, outside a bench.
    public = root / "esafe_reports" / "public"
    asset_app = root.parent.parent / "sites" / "assets" / "esafe_reports"
    if not asset_app.is_dir():
        return
    if asset_app.resolve() == public.resolve():
        return  # The normal Frappe symlink already exposes freshly built files.
    if asset_app.is_symlink():
        raise ValueError("The ESAFE Reports assets link points to an unexpected directory.")
    destination = asset_app / "viewer"
    if not destination.resolve().is_relative_to(asset_app.resolve()):
        raise ValueError("The viewer assets destination is outside the app assets directory.")
    shutil.copytree(public / "viewer", destination, dirs_exist_ok=True)


def build_viewer():
    root = Path(__file__).resolve().parents[1]
    vite = root / "node_modules" / "vite" / "bin" / "vite.js"
    node = shutil.which("node")
    if not node or not vite.is_file():
        raise RuntimeError("Install ESAFE Reports Node dependencies before building (npm ci, or the hosting platform's dependency installation).")
    subprocess.run([node, str(vite), "build", "--mode", "frappe"], cwd=root, check=True)
    load_viewer_entry(root)
    publish_viewer_assets(root)
