#!/usr/bin/env bash
set -euo pipefail

if [[ $# -ne 2 ]]; then
  echo "Usage: bash scripts/install-bench.sh /path/to/frappe-bench SITE_NAME" >&2
  exit 2
fi
SOURCE_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BENCH_DIR="$(cd "$1" && pwd)"
SITE_NAME="$2"
command -v bench >/dev/null
command -v npm >/dev/null
command -v git >/dev/null
[[ -f "$BENCH_DIR/sites/$SITE_NAME/site_config.json" ]] || { echo "No site_config.json found for that site." >&2; exit 1; }
[[ -x "$BENCH_DIR/env/bin/python" ]] || { echo "Run this on the Linux ERPNext bench server." >&2; exit 1; }
cd "$BENCH_DIR"
"$BENCH_DIR/env/bin/python" -c 'import frappe,erpnext; assert frappe.__version__.split(".")[0] == "16" and erpnext.__version__.split(".")[0] == "16", "Frappe and ERPNext 16 are required"'
bench --site "$SITE_NAME" backup --with-files

if [[ ! -d "$BENCH_DIR/apps/esafe_reports" ]]; then
  if [[ ! -e "$SOURCE_DIR/.git" ]]; then
    git -C "$SOURCE_DIR" init
    git -C "$SOURCE_DIR" add .
    git -C "$SOURCE_DIR" -c user.name="ESAFE local installation" -c user.email="install@localhost" commit -m "Prepare ESAFE Reports local installation"
  fi
  git -C "$SOURCE_DIR" rev-parse --verify HEAD >/dev/null || { echo "The source repository needs a committed revision before Bench can register it." >&2; exit 1; }
  bench get-app esafe_reports "$SOURCE_DIR" --skip-assets
fi

cd "$BENCH_DIR/apps/esafe_reports"
npm ci
npm run build:frappe
cd "$BENCH_DIR"
if ! bench --site "$SITE_NAME" list-apps --format text | grep -q '^esafe_reports'; then
  bench --site "$SITE_NAME" install-app esafe_reports
fi
bench build --app esafe_reports
bench --site "$SITE_NAME" migrate
bench --site "$SITE_NAME" clear-cache
printf '\nESAFE Reports installed. Restart your normal deployment services, then open /esafe-reports on your site.\n'
