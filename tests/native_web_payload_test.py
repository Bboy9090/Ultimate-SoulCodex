"""Isolated byte-level fixture tests; no real user profiles or signing material."""
import importlib.util
from pathlib import Path
import tempfile
import unittest
import warnings
import zipfile

spec = importlib.util.spec_from_file_location("verify_native", Path(__file__).resolve().parents[1] / "scripts/verify-native-web-payload.py")
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)
SHA = "a" * 40


class PayloadTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.source = self.root / "dist"
        (self.source / "assets").mkdir(parents=True)
        self.files = {"index.html": b"<html>fixture</html>", "assets/main.js": SHA.encode(), "sw.js": b"fixture-worker"}
        for name, data in self.files.items():
            (self.source / name).write_bytes(data)

    def package(self, files, prefix="base/assets/public/"):
        path = self.root / "fixture.zip"
        with zipfile.ZipFile(path, "w") as archive:
            for name, data in files:
                archive.writestr(prefix + name, data)
        return path

    def test_zip_and_directory_match(self):
        for prefix in ["base/assets/public/", "assets/public/"]:
            result = module.verify(self.source, self.package(self.files.items(), prefix), prefix, SHA)
            self.assertEqual(result["matched_files"], 3)
            self.assertEqual(result["candidate"], SHA)
        result = module.verify(self.source, self.source, "", SHA)
        self.assertEqual(result["matched_files"], 3)

    def test_missing_changed_and_stale_assets_rejected(self):
        for files in [
            {k: v for k, v in self.files.items() if k != "sw.js"},
            {**self.files, "assets/main.js": b"stale"},
            {**self.files, "assets/stale.js": b"stale"},
        ]:
            with self.assertRaisesRegex(ValueError, "Payload mismatch"):
                module.verify(self.source, self.package(files.items()), "base/assets/public/", SHA)

    def test_wrong_candidate_and_missing_prefix_rejected(self):
        with self.assertRaisesRegex(ValueError, "Candidate SHA"):
            module.verify(self.source, self.source, "", "b" * 40)
        with self.assertRaisesRegex(ValueError, "Payload mismatch"):
            module.verify(self.source, self.package(self.files.items()), "wrong/", SHA)

    def test_duplicate_zip_entry_rejected(self):
        with warnings.catch_warnings():
            warnings.simplefilter("ignore", UserWarning)
            path = self.package([*self.files.items(), ("index.html", b"duplicate")])
        with self.assertRaisesRegex(ValueError, "duplicate"):
            module.verify(self.source, path, "base/assets/public/", SHA)

    def test_capacitor_bridge_extra_recorded(self):
        result = module.verify(self.source, self.package({**self.files, "capacitor.js": b"bridge"}.items()), "base/assets/public/", SHA)
        self.assertEqual(result["extra_non_asset_files"], ["capacitor.js"])


if __name__ == "__main__":
    unittest.main()
