"""Build the distributable from source plus the prebuilt Frappe viewer."""
import json
import zipfile
import tomllib
from pathlib import Path

root = Path(__file__).resolve().parents[1]
manifest = root / "esafe_reports/public/viewer/.vite/manifest.json"
if not manifest.exists():
    raise SystemExit("Run npm run build:frappe before packaging.")
entry = json.loads(manifest.read_text())["index.html"]
for path in [entry["file"], *entry.get("css", [])]:
    if not (root / "esafe_reports/public/viewer" / path).exists():
        raise SystemExit("The compiled viewer manifest references a missing file.")
output = root / "output"
output.mkdir(exist_ok=True)
version = tomllib.loads((root / "pyproject.toml").read_text())["project"]["version"]
archive = output / f"esafe_reports-{version}.zip"
files = [root / name for name in ["README.md", "INSTALL.md", "VERIFICATION.md", "LICENSE", "pyproject.toml", "package.json", "package-lock.json", "index.html", "vite.config.js", "playwright.config.js", "requirements-test.txt", ".gitignore"]]
for directory in ["esafe_reports", "src", "scripts", "tests"]:
    files.extend(p for p in (root / directory).rglob("*") if p.is_file() and "__pycache__" not in p.parts and p.suffix != ".pyc")
with zipfile.ZipFile(archive, "w", zipfile.ZIP_DEFLATED) as bundle:
    for path in sorted(files):
        bundle.write(path, "esafe_reports/" + path.relative_to(root).as_posix())
print(f"Created {archive} ({archive.stat().st_size:,} bytes; {len(files)} files)")
