"""Isolated HTTP and self-test controls for the missing desktop build recovery lane."""
import io
import json
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "desktop_suite"))
import app_engine
import launcher


class DesktopRecoveryTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.meta = {"title": "Soul Codex", "slug": "ultimate-soulcodex"}
        (self.root / "ui").mkdir()
        (self.root / "ui/index.html").write_bytes((ROOT / "desktop_suite/ui/index.html").read_bytes())

    def client(self):
        apps = []
        # Exercise actual Flask handlers through its HTTP test client, not a listener on the user's machine.
        with patch.object(app_engine.Flask, "run", autospec=True, side_effect=lambda app, **kwargs: apps.append(app)):
            app_engine.start_server(0, self.root, self.meta)
        self.assertEqual(len(apps), 1)
        return apps[0].test_client()

    def test_missing_bundle_cannot_report_real_bundle_or_reading(self):
        client = self.client()
        health = client.get("/api/health").get_json()
        self.assertTrue(health["ok"])  # HTTP service is available; application bundle is not.
        self.assertFalse(health["real_bundle"])
        self.assertEqual(health["bundle_source"], "recovery-shell")
        with client.get("/") as response:
            html = response.get_data(as_text=True)
        self.assertIn("Application bundle unavailable", html)
        self.assertNotIn("<input", html)
        self.assertNotIn("<script", html)
        self.assertEqual(client.post("/api/synthesize", json={}).status_code, 404)

    def test_index_only_is_not_a_compiled_client(self):
        (self.root / "real_app").mkdir()
        (self.root / "real_app/index.html").write_text("<html>Partial fixture</html>")
        self.assertFalse(self.client().get("/api/health").get_json()["real_bundle"])

    def test_complete_synthetic_presence_fixture_is_distinguished(self):
        # Presence-only fixture; not evidence of a functional/releasable build.
        (self.root / "real_app/assets").mkdir(parents=True)
        (self.root / "real_app/index.html").write_text("<html>Bundle presence fixture</html>")
        (self.root / "real_app/manifest.webmanifest").write_text('{"name":"Soul Codex"}')
        (self.root / "real_app/assets/example.js").write_text("// synthetic test fixture")
        health = self.client().get("/api/health").get_json()
        self.assertTrue(health["real_bundle"])
        self.assertEqual(health["bundle_source"], "bundled-spa")

    def test_launcher_selftest_rejects_recovery_even_with_assets_and_html(self):
        (self.root / "assets").mkdir()
        for name in ("icon_256.png", "splash_1280x720.jpg"):
            (self.root / "assets" / name).write_bytes(b"synthetic presence fixture")
        health = self.client().get("/api/health").get_json()
        html = (self.root / "ui/index.html").read_bytes()
        responses = [io.BytesIO(json.dumps(health).encode()), io.BytesIO(b'{"os":"linux"}'), io.BytesIO(html)]
        receipt = self.root / "selftest-result.json"
        with patch.object(launcher, "BUNDLE_ROOT", self.root), patch.object(launcher, "wait_for_server", return_value=(True, "")), patch.object(launcher.urllib.request, "urlopen", side_effect=responses):
            code = launcher.run_self_test(0, self.meta, [], str(receipt))
        self.assertEqual(code, 2)
        self.assertFalse(json.loads(receipt.read_text())["ok"])


if __name__ == "__main__":
    unittest.main()
