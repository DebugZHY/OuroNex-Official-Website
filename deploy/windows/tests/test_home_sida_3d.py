"""The standalone animated logo and centred early-access band."""

from __future__ import annotations

import hashlib
import json
import re
import unittest
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[3]
HOME = REPO_ROOT / "index.html"
HOME_CSS = REPO_ROOT / "assets" / "home.css"
LOGO_PATH = "workflow-stages/features/SIDA-logo-flow.html"
MANIFEST = REPO_ROOT / "package-manifest.json"


def read(path: Path) -> str:
    return path.read_text(encoding="utf-8").replace("\r\n", "\n")


class DownloadBandMarkupTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.html = read(HOME)

    def test_band_holds_a_3d_host_before_the_buttons(self) -> None:
        host = self.html.index('<iframe class="sida-3d"')
        actions = self.html.index('class="download-actions"')
        self.assertLess(host, actions, "the logo sits above the download actions")

    def test_page_loads_the_standalone_animation(self) -> None:
        self.assertIn(f'data-home-src="{LOGO_PATH}"', self.html)
        self.assertNotIn('data-home-src="assets/sida-3d.js"', self.html)

    def test_early_access_links_open_the_registration_page(self) -> None:
        for style in ("button-outline", "button"):
            with self.subTest(style=style):
                control = re.search(
                    rf'<a class="{style} early-access"([^>]*)>(.*?)</a>', self.html
                )
                assert control is not None
                attrs, label = control.groups()
                self.assertNotIn('data-coming-soon', attrs)
                self.assertIn('href="/early-access.html"', attrs)
                self.assertIn('data-i18n="home.request-access"', label)
                if style == "button":
                    self.assertNotIn("→", label)


class DownloadBandStyleTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.css = read(HOME_CSS)

    def rule(self, selector: str) -> str:
        match = re.search(re.escape(selector) + r"\{([^}]*)\}", self.css)
        self.assertIsNotNone(match, f"{selector} must exist")
        return match.group(1).replace(" ", "")

    def test_download_band_uses_one_centred_column(self) -> None:
        row = self.rule(".download-row")
        self.assertIn("grid-template-columns:minmax(0,1fr)", row)
        self.assertIn("justify-items:center", row)
        self.assertIn("text-align:center", self.rule(".sida-section .download-actions .release-note"))
        self.assertIn("width:min(100%,400px)", self.rule(".sida-3d-host"))

    def test_band_pill_keeps_a_usable_width(self) -> None:
        rules = re.findall(r"\.download-actions \.early-access\{([^}]*)\}", self.css)
        self.assertTrue(any("min-width:200px" in rule.replace(" ", "") for rule in rules),
                        "the copied pill needs a floor so it does not shrink to its text")


class LogoAssetTests(unittest.TestCase):
    def test_animation_and_model_ship_in_one_allowlisted_file(self) -> None:
        payload = (REPO_ROOT / LOGO_PATH).read_bytes()
        for marker in (b'id="app-data"', b'id="model-data"'):
            self.assertIn(marker, payload)
        entry, = [entry for entry in json.loads(read(MANIFEST))["files"] if entry["path"] == LOGO_PATH]
        self.assertEqual(entry["bytes"], len(payload))
        self.assertEqual(entry["size"], len(payload))
        self.assertEqual(entry["sha256"], hashlib.sha256(payload).hexdigest())


if __name__ == "__main__":
    unittest.main()
