"""Only the homepage serves public pricing. The old account page stays retired."""

from __future__ import annotations

import hashlib
import json
import unittest
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[3]
INDEX_HTML = REPO_ROOT / "index.html"
URLS_PY = REPO_ROOT / "backend" / "accounts" / "urls.py"
VIEWS_PY = REPO_ROOT / "backend" / "accounts" / "views.py"
PRICING_TEMPLATE = REPO_ROOT / "backend" / "templates" / "accounts" / "pricing.html"
PRICING_JS = REPO_ROOT / "assets" / "i18n" / "account-pricing.js"
PRICING_JSON = REPO_ROOT / "assets" / "i18n" / "account-pricing.json"
MANIFEST = REPO_ROOT / "package-manifest.json"
DEPLOYMENT_TESTS = REPO_ROOT / "backend" / "accounts" / "tests_deployment.py"
ACCOUNT_TESTS = REPO_ROOT / "backend" / "accounts" / "tests.py"
FONT_TESTS = REPO_ROOT / "deploy" / "windows" / "tests" / "test_account_font_stability.py"

def read(path: Path) -> str:
    return path.read_text(encoding="utf-8")


class RetiredPricingPageTests(unittest.TestCase):
    def test_page_template_and_dictionary_are_deleted(self):
        for path in (PRICING_TEMPLATE, PRICING_JS, PRICING_JSON):
            with self.subTest(path=path.name):
                self.assertFalse(path.exists(), f"{path.name} must be deleted")

    def test_no_pricing_route_or_view(self):
        urls = read(URLS_PY)
        self.assertNotIn("pricing/", urls)
        self.assertNotIn("pricing_view", urls)
        views = read(VIEWS_PY)
        self.assertNotIn("def pricing_view", views)
        self.assertNotIn("accounts/pricing.html", views)

    def test_no_account_pricing_references_survive(self):
        scanned = list((REPO_ROOT / "backend").rglob("*.py")) + list(
            (REPO_ROOT / "backend").rglob("*.html")
        ) + list((REPO_ROOT / "assets" / "i18n").glob("*.js")) + list(
            (REPO_ROOT / "assets" / "i18n").glob("*.json")
        ) + [INDEX_HTML]
        offenders = []
        for path in scanned:
            if "__pycache__" in path.parts:
                continue
            text = read(path)
            if "account-pricing" in text or "accounts/pricing.html" in text:
                offenders.append(str(path.relative_to(REPO_ROOT)))
        self.assertEqual(offenders, [], f"retired page still referenced: {offenders}")

    def test_home_pricing_stays_on_the_same_page(self):
        markup = read(INDEX_HTML)
        self.assertIn('href="#pricing"', markup)
        self.assertIn('id="pricing"', markup)
        self.assertNotIn('href="/pricing/', markup)
        self.assertNotIn('href="/checkout/', markup)


class UpdatedTestCoverageTests(unittest.TestCase):
    def test_backend_tests_stop_expecting_the_template(self):
        deployment = read(DEPLOYMENT_TESTS)
        self.assertNotIn("AccountPricingContactControlTests", deployment)
        self.assertNotIn("account-pricing.contact-sales", deployment)
        self.assertIn("RetainedContactControlTests", deployment, "public contact tests must stay")
        account = read(ACCOUNT_TESTS)
        self.assertNotIn("        '/pricing/',\n", account, "PAGES must not render /pricing/")
        marker = "def test_retired_pricing_page_returns_404(self):"
        self.assertIn(marker, account, "an authenticated 404 assertion is required")
        method = account.split(marker, 1)[1].split("\n    def ", 1)[0]
        self.assertIn("status_code, 404", method)
        self.assertIn("'/pricing/'", method)

    def test_font_stability_covers_three_templates(self):
        source = read(FONT_TESTS)
        self.assertNotIn("pricing.html", source)
        for page in ("profile.html", "security.html", "token_usage.html"):
            self.assertIn(page, source)


class ManifestTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.manifest = json.loads(read(MANIFEST))
        cls.paths = {entry["path"]: entry for entry in cls.manifest["files"]}

    def test_retired_dictionary_is_not_packaged(self):
        self.assertEqual([path for path in self.paths if "account-pricing" in path], [])

    def test_index_entry_matches_the_current_bytes(self):
        entry = self.paths["index.html"]
        payload = INDEX_HTML.read_bytes()
        self.assertEqual(entry["bytes"], len(payload))
        self.assertEqual(entry["sha256"], hashlib.sha256(payload).hexdigest())
        if "size" in entry:
            self.assertEqual(entry["size"], len(payload))

    def test_retired_marketing_dictionary_is_not_packaged(self):
        self.assertNotIn("assets/i18n/pricing.js", self.paths)
        self.assertFalse((REPO_ROOT / "assets" / "i18n" / "pricing.js").exists())
        self.assertFalse((REPO_ROOT / "assets" / "i18n" / "pricing.json").exists())


if __name__ == "__main__":
    unittest.main(verbosity=2)
