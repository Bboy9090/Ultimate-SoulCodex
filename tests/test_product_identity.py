"""Isolated negative controls for the product identity gate."""
import importlib.util
import json
from pathlib import Path
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("identity_gate", ROOT / "scripts/verify_product_identity.py")
gate = importlib.util.module_from_spec(spec)
spec.loader.exec_module(gate)


class ProductIdentityTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.meta = self.root / "desktop_suite/app_meta.json"
        self.meta.parent.mkdir()
        self.contract = self.root / "product-identity.json"
        self.meta.write_bytes((ROOT / "desktop_suite/app_meta.json").read_bytes())
        self.contract.write_bytes((ROOT / "product-identity.json").read_bytes())
        self.ui = self.root / "desktop_suite/ui/index.html"
        self.ui.parent.mkdir(exist_ok=True)
        self.ui.write_bytes((ROOT / "desktop_suite/ui/index.html").read_bytes())
        for relative in ("client/index.html", "public/manifest.webmanifest", "public/manifest.json"):
            target = self.root / relative
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes((ROOT / relative).read_bytes())

    def test_current_source(self):
        self.assertEqual(gate.verify(ROOT), 9)

    def test_old_name(self):
        data = json.loads(self.meta.read_text())
        data["title"] = "Ultimate SoulCodex"
        self.meta.write_text(json.dumps(data))
        with self.assertRaisesRegex(ValueError, "Identity mismatch"):
            gate.verify(self.root)

    def test_changed_slug(self):
        data = json.loads(self.meta.read_text())
        data["slug"] = "new-slug"
        self.meta.write_text(json.dumps(data))
        with self.assertRaisesRegex(ValueError, "Identity mismatch"):
            gate.verify(self.root)

    def test_missing_source(self):
        self.meta.unlink()
        with self.assertRaisesRegex(ValueError, "Missing metadata"):
            gate.verify(self.root)

    def test_missing_check(self):
        data = json.loads(self.contract.read_text())
        data["checks"].pop()
        self.contract.write_text(json.dumps(data))
        with self.assertRaisesRegex(ValueError, "Required identity checks missing"):
            gate.verify(self.root)

    def test_duplicate_key(self):
        self.meta.write_text('{"title":"Legacy","title":"Soul Codex"}')
        with self.assertRaisesRegex(ValueError, "Duplicate JSON key"):
            gate.verify(self.root)

    def test_contract_rename(self):
        data = json.loads(self.contract.read_text())
        data["public_name"] = "Ultimate SoulCodex"
        self.contract.write_text(json.dumps(data))
        with self.assertRaisesRegex(ValueError, "Unresolved or changed"):
            gate.verify(self.root)

    def test_old_ui_title(self):
        self.ui.write_text("<title>Ultimate SoulCodex</title>")
        with self.assertRaisesRegex(ValueError, "Desktop UI title mismatch"):
            gate.verify(self.root)

    def test_uppercase_retired_public_name(self):
        self.ui.write_text(self.ui.read_text().replace("<h1>Soul Codex</h1>", "<h1>ULTIMATE SOULCODEX</h1>"))
        with self.assertRaisesRegex(ValueError, "Desktop UI title mismatch"):
            gate.verify(self.root)

    def test_missing_foundation_title(self):
        path = self.root / "client/index.html"
        path.write_text(path.read_text().replace("<title>Soul Codex</title>", "<title>Old product</title>"))
        with self.assertRaisesRegex(ValueError, "Foundation HTML title mismatch"):
            gate.verify(self.root)

    def test_pwa_old_name(self):
        path = self.root / "public/manifest.webmanifest"
        data = json.loads(path.read_text())
        data["name"] = "Ultimate SoulCodex"
        path.write_text(json.dumps(data))
        with self.assertRaisesRegex(ValueError, "Identity mismatch"):
            gate.verify(self.root)

    def test_alternate_short_name(self):
        path = self.root / "public/manifest.json"
        data = json.loads(path.read_text())
        data["short_name"] = "SoulCodex"
        path.write_text(json.dumps(data))
        with self.assertRaisesRegex(ValueError, "Identity mismatch"):
            gate.verify(self.root)

    def test_recovery_must_not_collect_profile_data(self):
        self.ui.write_text(self.ui.read_text().replace("</main>", '<input value="Sample"></main>'))
        with self.assertRaisesRegex(ValueError, "Desktop recovery screen"):
            gate.verify(self.root)

    def test_missing_ui(self):
        self.ui.unlink()
        with self.assertRaisesRegex(ValueError, "Missing or unsafe"):
            gate.verify(self.root)


if __name__ == "__main__":
    unittest.main()
