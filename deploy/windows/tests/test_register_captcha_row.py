"""Registration email code markup and its shared form layout."""

from __future__ import annotations

import re
import unittest
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[3]
FORMS_CSS = REPO_ROOT / "assets" / "pages" / "auth" / "forms.css"
REGISTER_HTML = REPO_ROOT / "backend" / "templates" / "accounts" / "register.html"


def declarations(css: str, selector: str) -> dict[str, str]:
    """Collect matching declarations in source order, including grouped selectors."""
    found = {}
    for selectors, body in re.findall(r"([^{}]+)\{([^{}]*)\}", css):
        if selector not in (item.strip() for item in selectors.split(",")):
            continue
        for declaration in body.split(";"):
            prop, colon, value = declaration.partition(":")
            if colon:
                found[prop.strip()] = value.strip()
    return found


class RegistrationEmailCodeTest(unittest.TestCase):
    def test_code_input_and_send_action_share_the_field(self) -> None:
        html = REGISTER_HTML.read_text(encoding="utf-8")
        form = html.split('<form data-password-check method="post">', 1)[1].split("</form>", 1)[0]
        self.assertIn('{% csrf_token %}', form)
        self.assertIn('<label for="register-code">', form)
        field = form.split('<div class="reset-code-field">', 1)[1].split("</div>", 1)[0]
        input_tag = re.search(r"<input\b[^>]*>", field).group()
        for attr in ('id="register-code"', 'name="code"', 'required',
                     'autocomplete="one-time-code"', 'inputmode="numeric"', 'pattern="[0-9]{6}"'):
            self.assertIn(attr, input_tag)
        button = re.search(r"<button\b[^>]*>", field).group()
        for attr in ('formnovalidate', 'name="action"', 'type="submit"', 'value="send"'):
            self.assertIn(attr, button)
        self.assertIn('data-i18n="shared.send-code"', field)

    def test_input_reserves_space_for_the_send_button(self) -> None:
        css = FORMS_CSS.read_text(encoding="utf-8")
        wrapper = declarations(css, ".reset-code-field")
        code_input = declarations(css, ".card .reset-code-field input")
        button = declarations(css, ".card .reset-code-field button")

        self.assertEqual(wrapper.get("position"), "relative")
        self.assertEqual(code_input.get("margin-bottom"), "0")
        self.assertGreaterEqual(int(code_input["padding-inline-end"].removesuffix("px")), 124)
        self.assertEqual(button.get("position"), "absolute")
        self.assertEqual(button.get("inset-block"), "0")
        self.assertIn("inset-inline-end", button)


if __name__ == "__main__":
    unittest.main()
