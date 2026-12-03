"""Homepage wordmark sizing, font isolation and stylesheet integrity."""

from __future__ import annotations

import hashlib
import json
import re
import unittest
from pathlib import Path

from test_home_styles import media_block as all_breakpoint_rules

REPO_ROOT = Path(__file__).resolve().parents[3]
HOME_CSS = REPO_ROOT / "assets" / "home.css"
MANIFEST = REPO_ROOT / "package-manifest.json"
FONT_DIR = REPO_ROOT / "assets" / "fonts"

def css_text() -> str:
    return HOME_CSS.read_text(encoding="utf-8", errors="replace")


def strip_media(body: str) -> str:
    """Drop every ``@media`` block so only base rules remain."""
    out, i = [], 0
    while True:
        start = body.find("@media", i)
        if start < 0:
            out.append(body[i:])
            return "".join(out)
        out.append(body[i:start])
        brace = body.find("{", start)
        depth, j = 0, brace
        while j < len(body):
            if body[j] == "{":
                depth += 1
            elif body[j] == "}":
                depth -= 1
                if depth == 0:
                    break
            j += 1
        i = j + 1


def base_css() -> str:
    return strip_media(css_text())


def rule(selector: str, css: str | None = None) -> str | None:
    body = css if css is not None else css_text()
    found = None
    for match in re.finditer(r"([^{}]+)\{([^{}]*)\}", body):
        if selector in [part.strip() for part in match.group(1).split(",")]:
            found = match.group(2)
    return found


def declarations(block: str | None) -> dict[str, str]:
    out: dict[str, str] = {}
    if not block:
        return out
    for part in block.split(";"):
        if ":" not in part:
            continue
        name, value = part.split(":", 1)
        out[name.strip()] = value.strip()
    return out


class HeroHeadlineTest(unittest.TestCase):
    def test_headline_inherits_manrope_at_medium(self):
        decls = declarations(rule(".hero-copy h1", base_css()))
        self.assertTrue(decls, ".hero-copy h1 must keep a base rule")
        self.assertNotIn("font-family", decls, "the headline must inherit the body face")
        self.assertEqual(decls.get("font-weight"), "500")

    def test_wordmark_scales_down_with_room_for_the_qualifier(self):
        desktop = declarations(rule("#hero-title", base_css()))
        phone = all_breakpoint_rules("home.css", "(max-width:760px)")
        mobile = declarations(rule("#hero-title", phone))
        self.assertEqual(desktop["--sida-size"], "clamp(74px,min(10vw,12svh),120px)")
        self.assertEqual(mobile["--sida-size"], "clamp(42px,12.7vw,66px)")
        self.assertLess(float(desktop["--sida-rest"]), float(mobile["--sida-rest"]))
        self.assertEqual(declarations(rule(".hero-title__rest", phone))["white-space"], "normal")


class RetiredGeistTest(unittest.TestCase):
    def test_demo_font_does_not_replace_the_homepage_face(self):
        self.assertNotIn("Geist", css_text())
        self.assertEqual([p.name for p in FONT_DIR.glob("geist*")], [])
        entries = {e["path"]: e for e in json.loads(MANIFEST.read_text(encoding="utf-8"))["files"]}
        self.assertFalse([p for p in entries if p.startswith("assets/fonts/") and "geist" in p.lower()])


class ManifestTest(unittest.TestCase):
    def test_manifest_pins_the_current_stylesheet(self):
        entries = {e["path"]: e for e in json.loads(MANIFEST.read_text(encoding="utf-8"))["files"]}
        entry = entries["assets/home.css"]
        self.assertEqual(entry["sha256"], hashlib.sha256(HOME_CSS.read_bytes()).hexdigest())


if __name__ == "__main__":
    unittest.main()
