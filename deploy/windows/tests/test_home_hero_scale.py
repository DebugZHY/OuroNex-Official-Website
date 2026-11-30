"""The hero is one vertical stack: centred copy, then the live demo filling it.

These are deliberately small, base-stylesheet checks. Responsive behaviour is
verified in the browser; a hand-written cascade interpreter would only pretend
to model selector specificity.
"""

from __future__ import annotations

import re
import unittest
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[3]
HOME_CSS = REPO_ROOT / "assets" / "home.css"


def rule_body(pattern: str, css: str) -> str | None:
    """First matching rule body, comments already stripped by the caller."""
    match = re.search(pattern + r"\s*\{([^}]*)\}", css)
    return match.group(1) if match else None


def declarations(body: str | None) -> dict[str, str]:
    out: dict[str, str] = {}
    for part in (body or "").split(";"):
        if ":" not in part:
            continue
        name, value = part.split(":", 1)
        out[name.strip()] = re.sub(r"\s*!important\s*$", "", value.strip())
    return out


def top_level_tracks(value: str) -> int:
    depth = 0
    count = 0
    inside = False
    for char in value:
        if char == "(":
            depth += 1
        elif char == ")":
            depth -= 1
        if char.isspace() and depth == 0:
            inside = False
        elif not inside:
            count += 1
            inside = True
    return count


class HeroLayoutTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.css = re.sub(
            r"/\*.*?\*/", "", HOME_CSS.read_text(encoding="utf-8"), flags=re.DOTALL
        )

    def test_the_base_hero_is_one_column_and_centred(self) -> None:
        hero = declarations(rule_body(r"\.hero-inner", self.css))
        columns = hero.get("grid-template-columns")
        self.assertIsNotNone(columns, "the hero needs an explicit column count")
        self.assertEqual(top_level_tracks(columns), 1, "the hero must not split into columns")

        copy = declarations(rule_body(r"\.hero-copy", self.css))
        self.assertTrue(
            "center" in (copy.get("text-align"), copy.get("justify-items"),
                         hero.get("justify-items"), hero.get("place-items")),
            "the copy block must be centred",
        )

    def test_the_demo_never_reintroduces_the_horizontal_bleed(self) -> None:
        bodies = re.findall(r"\.hero-demo(?:--app)?\s*\{([^}]*)\}", self.css)
        self.assertTrue(bodies, "the demo needs its own rules")
        for body in bodies:
            declarations_for_rule = declarations(body)
            width = declarations_for_rule.get("width", "")
            if width.endswith("%"):
                self.assertLessEqual(float(width[:-1]), 100.0,
                                     "the demo may not overflow its column")
            for name in ("mask-image", "-webkit-mask-image"):
                mask = declarations_for_rule.get(name)
                self.assertIn(mask, (None, "none"),
                              "the demo must end on the page edge, not fade out")

    def test_the_live_workspace_is_given_a_definite_size(self) -> None:
        bodies = re.findall(r"\.hero-demo--app\s+\.hero-demo__app\s*\{([^}]*)\}", self.css)
        self.assertTrue(bodies, "the workspace host needs a layout rule")
        sized = any(
            declarations(body).get("width") == "var(--workspace-width,100%)"
            and (declarations(body).get("height") not in (None, "auto")
                 or declarations(body).get("min-height") not in (None, "auto")
                 or declarations(body).get("aspect-ratio") is not None)
            for body in bodies
        )
        self.assertTrue(sized, "the live embed would collapse or overflow")


if __name__ == "__main__":
    unittest.main()
