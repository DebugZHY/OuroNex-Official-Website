"""The hero demo is the live SIDA workspace, below a centred copy block.

Frozen contract:

1. ``.hero-inner`` carries the copy first and the product demo second, so the
   landing hero stacks vertically instead of placing them side by side;
2. the demo is an ``aside.hero-demo--app`` holding the supplied SIDA workspace iframe;
3. the picture-carousel markup (slides, dots, play/pause pill, stage) is retired
   and must not creep back into the hero;
4. the preview and its accessible name use English in every site language.

The proposed decorative ``.hero-demo__lighting`` layer is tolerated: it may sit
inside the aside, but if it does it must stay out of the accessibility tree and
out of the tab order.
"""

from __future__ import annotations

import re
import unittest
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[3]
INDEX = REPO_ROOT / "index.html"
HOME_CSS = REPO_ROOT / "assets" / "home.css"
DEMO = REPO_ROOT / "assets" / "sida-bot-demo" / "index.html"

RETIRED_CAROUSEL_TOKENS = (
    "data-demo-carousel",
    "data-demo-interval",
    "data-demo-slide",
    "data-demo-target",
    "data-demo-toggle",
    'aria-roledescription="carousel"',
    "hero-demo__stage",
    "hero-demo__slide",
    "hero-demo__control",
    "hero-demo__toggle",
)


def hero_section(markup: str) -> str:
    match = re.search(r'<section[^>]*\bid="home"[^>]*>(.*?)</section>', markup, re.DOTALL)
    if match is None:
        raise AssertionError("the hero section is missing")
    return match.group(1)


class HeroDemoMarkupTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.index = INDEX.read_text(encoding="utf-8")
        cls.css = HOME_CSS.read_text(encoding="utf-8")
        cls.hero = hero_section(cls.index)

        aside = re.search(
            r'<aside[^>]*class="[^"]*\bhero-demo--app\b[^"]*"[^>]*>(.*?)</aside>',
            cls.hero,
            re.DOTALL,
        )
        if aside is None:
            raise AssertionError("the live demo aside is missing")
        cls.aside_tag = aside.group(0)[: aside.group(0).index(">") + 1]
        cls.aside_body = aside.group(1)

    def test_the_copy_comes_first_and_the_demo_second(self) -> None:
        def position(pattern: str) -> int:
            match = re.search(pattern, self.hero)
            return match.start() if match else -1

        inner = position(r'class="[^"]*\bhero-inner\b[^"]*"')
        copy = position(r'class="[^"]*\bhero-copy\b[^"]*"')
        demo = position(r'class="[^"]*\bhero-demo--app\b[^"]*"')
        self.assertNotEqual(inner, -1, "the hero keeps its .hero-inner wrapper")
        self.assertNotEqual(copy, -1, "the headline block must stay in the hero")
        self.assertNotEqual(demo, -1, "the live demo must stay in the hero")
        self.assertLess(inner, copy, ".hero-copy must be inside .hero-inner")
        self.assertLess(copy, demo, "the copy sits above the demo in the vertical hero")
        self.assertEqual(len(re.findall(r'class="[^"]*\bhero-copy\b[^"]*"', self.hero)), 1)

    def test_the_demo_embeds_the_supplied_workspace(self) -> None:
        self.assertTrue(DEMO.is_file())
        self.assertRegex(self.aside_body, r'<iframe class="hero-demo__app" data-home-src="assets/sida-bot-demo/index\.html" title="[^\"]+"')
        self.assertEqual(self.aside_body.count('<iframe'), 1)
        self.assertNotIn('data-sida-workflow', self.hero)
        self.assertNotIn('workflow-stages/ui/embed.js', self.index)
        self.assertNotIn('workflow-stages/ui/embed.css', self.index)
        self.assertNotIn('we-demo-nav', self.hero)

    def test_the_demo_is_not_a_static_picture(self) -> None:
        self.assertNotIn("<img", self.aside_body, "a live embed replaces the screenshot slides")
        self.assertNotRegex(self.hero, r"assets/illustrations/home-[1-4]\.png")

    def test_the_retired_carousel_does_not_return(self) -> None:
        for token in RETIRED_CAROUSEL_TOKENS:
            with self.subTest(token=token):
                self.assertNotIn(token, self.hero, f"{token} belongs to the retired carousel")

    def test_preview_uses_english_in_every_site_language(self) -> None:
        self.assertIn('aria-label="SIDA product preview"', self.aside_tag)
        self.assertIn('lang="en"', self.aside_tag)
        self.assertIn('translate="no"', self.aside_tag)
        self.assertNotIn('data-i18n', self.aside_tag + self.aside_body)

    def test_optional_lighting_layer_stays_decorative(self) -> None:
        lighting = re.search(
            r'<[a-z]+[^>]*class="[^"]*\bhero-demo__lighting\b[^"]*"[^>]*>',
            self.aside_body,
        )
        if lighting is None:
            return  # the layer is proposed, not required
        tag = lighting.group(0)
        self.assertIn('aria-hidden="true"', tag, "a lighting wash must stay out of the a11y tree")
        self.assertNotIn("tabindex", tag, "decorative light must not be tabbable")

    def test_the_app_demo_is_the_styled_variant(self) -> None:
        self.assertIn(".hero-demo--app", self.css,
                      "the live demo must not rely on the retired carousel styles")
        classes = re.search(r'class="([^"]*)"', self.aside_tag)
        self.assertIsNotNone(classes)
        names = classes.group(1).split()
        self.assertIn("hero-demo", names)
        self.assertIn("hero-demo--app", names)


if __name__ == "__main__":
    unittest.main()
