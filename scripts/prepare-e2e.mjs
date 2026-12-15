import { spawnSync } from "node:child_process";
const python =
  process.env.ESAFE_TEST_PYTHON ||
  (process.platform === "win32" ? "python" : "python3");
const result = spawnSync(python, ["scripts/render-test-entry.py"], {
  stdio: "inherit",
});
if (result.error) {
  console.error(
    "Python is required for the website-entry regression tests. Set ESAFE_TEST_PYTHON to your Python executable.",
  );
  process.exit(1);
}
process.exit(result.status ?? 1);
