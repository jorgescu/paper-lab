"""Run the Explorer checks in an isolated tree during Workbench checks."""
import hashlib
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
HTML_SHA256 = "36f9073da422daf1b96527ac7a53be94216d53dfb65ef51bccd2e92df226db7c"


class ExplorerTest(unittest.TestCase):
    def test_clean_build_and_offline_browser(self):
        # Do not import a developer's dist/ or generated evidence manifest.
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            shutil.copytree(ROOT / "trace-explorer", root / "trace-explorer",
                            ignore=shutil.ignore_patterns("dist", "evidence"))
            for name in (
                "mark.svg", "lab.css", "tests/explorer.test.cjs", "tests/trace-css.test.cjs",
                "tests/browser_explorer.py", "tests/native.cjs", "field-lab/yee.js",
                "field-lab/loop.js", "field-lab/meep_square.py", "studies/criteria.json",
                "evidence/square.json",
            ):
                (root / name).parent.mkdir(parents=True, exist_ok=True)
                shutil.copyfile(ROOT / name, root / name)

            subprocess.run(["node", "--test", "tests/explorer.test.cjs", "tests/trace-css.test.cjs"],
                           cwd=root, check=True, timeout=90)
            html = root / "trace-explorer/dist/index.html"
            html.unlink()  # The standalone build must produce the file from scratch.
            subprocess.run(["node", "trace-explorer/build.mjs"], cwd=root, check=True, timeout=30)
            self.assertEqual(hashlib.sha256(html.read_bytes()).hexdigest(), HTML_SHA256)

            env = os.environ.copy()
            chrome = env.get("CHROMIUM") or shutil.which("google-chrome") or shutil.which("chromium")
            if chrome:
                env["CHROMIUM"] = str(Path(shutil.which(chrome) or chrome).resolve())
            if env.get("SHOTS"):
                env["SHOTS"] = str(Path(env["SHOTS"]).resolve())
            subprocess.run([sys.executable, "tests/browser_explorer.py"],
                           cwd=root, check=True, env=env, timeout=180)
