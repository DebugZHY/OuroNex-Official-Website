"""Contract tests for the early-access request page and the hero link into it."""

from __future__ import annotations

import json
import re
import unittest
from pathlib import Path

if __package__:
    from .test_home_footer import descendants, has_class, normalised_text, parse
else:
    from test_home_footer import descendants, has_class, normalised_text, parse

REPO_ROOT = Path(__file__).resolve().parents[3]
INDEX = REPO_ROOT / "index.html"
PAGE = REPO_ROOT / "early-access.html"
CSS = REPO_ROOT / "assets" / "early-access.css"
SCRIPT = REPO_ROOT / "assets" / "early-access.js"
MANIFEST = REPO_ROOT / "package-manifest.json"
AUTH = REPO_ROOT / "backend" / "templates" / "accounts"

REQUIRED = ("name", "email")
OPTIONAL = ("organisation", "phone", "role", "team", "notes")


def read(path: Path) -> str:
    return path.read_text(encoding="utf-8")


def one(nodes, *, tag=None, cls=None):
    matches = [node for node in nodes if (not tag or node['tag'] == tag)
               and (not cls or has_class(node, cls))]
    if len(matches) != 1:
        raise AssertionError(f"Expected one {tag or ''}.{cls or ''}, found {len(matches)}")
    return matches[0]


class EarlyAccessPageTests(unittest.TestCase):
    def test_page_exists_and_is_wired(self):
        self.assertTrue(PAGE.exists(), PAGE)
        markup = read(PAGE)
        self.assertIn("<title>Request early access — OuroNex</title>", markup)
        self.assertIn('href="https://ouronex.ai/early-access.html" rel="canonical"', markup)
        self.assertNotRegex(markup, r'{%|{{', 'The public page must render as static HTML')
        self.assertIn('data-i18n-page="early-access"', markup)
        shared = read(AUTH / '_auth_assets.html').replace('{{ dictionary }}', 'early-access')

        def assets(html):
            return {(n['tag'], n['attrs'].get('src') or n['attrs'].get('href'), n['attrs'].get('type'))
                    for n in descendants(parse(html)) if n['tag'] == 'script'
                    or (n['tag'] == 'link' and n['attrs'].get('rel') == 'stylesheet')}
        expected = assets(shared) | {('script', '/assets/pages/auth/forms.js', None),
                                     ('script', '/assets/early-access.js', None),
                                     ('link', '/assets/early-access.css', None)}
        self.assertEqual(expected - assets(markup), set())

    def test_page_has_one_heading_and_the_shared_chrome(self):
        body = one(descendants(parse(read(PAGE))), tag='body', cls='auth-page')
        children = body['children']
        background = one(children, cls='auth-background')
        self.assertIn('data-auth-background', background['attrs'])
        main = one(children, tag='main', cls='auth-main--credentials')
        self.assertTrue(has_class(main, 'auth-main'))
        brand = one(main['children'], tag='a', cls='auth-login-brand')
        self.assertTrue(has_class(brand, 'brand'))
        reference = one(descendants(parse(read(AUTH / '_auth_brand.html'))), tag='a')
        self.assertEqual(brand['attrs']['href'], reference['attrs']['href'])
        self.assertEqual(one(descendants(brand), tag='img')['attrs']['src'],
                         one(descendants(reference), tag='img')['attrs']['src'])
        self.assertEqual(normalised_text(brand), normalised_text(reference))
        card = one(main['children'], cls='card')
        one(descendants(card), tag='form')
        self.assertIs(one(descendants(body), tag='h1'), one(descendants(card), tag='h1'))
        switcher = one(main['children'], cls='language-switcher')
        self.assertLess(main['children'].index(brand), main['children'].index(card))
        self.assertLess(main['children'].index(card), main['children'].index(switcher))
        self.assertCountEqual([n['attrs'].get('data-lang') for n in descendants(switcher) if n['tag'] == 'button'],
                              ['en', 'zh-CN', 'zh-TW'])
        footer = one(children, tag='footer', cls='auth-copyright')
        self.assertLess(children.index(main), children.index(footer))
        self.assertEqual(normalised_text(footer), normalised_text(parse(read(AUTH / '_auth_copyright.html'))))

    def test_form_only_requires_name_and_email(self):
        form = one(descendants(parse(read(PAGE))), tag='form')
        nodes = descendants(form)
        controls = [n['attrs'] for n in nodes if n['tag'] in ('input', 'select', 'textarea')]
        dial_code = one([n for n in nodes if n['attrs'].get('id') == 'access-dial-code'], tag='select')
        self.assertEqual(dial_code['attrs']['autocomplete'], 'tel-country-code')
        self.assertNotIn('name', dial_code['attrs'])
        defaults = [n['attrs'] for n in descendants(dial_code) if 'selected' in n['attrs']]
        self.assertEqual([(n['data-region'], n['value']) for n in defaults], [('HK', '+852')])
        controls.remove(dial_code['attrs'])
        self.assertEqual([c.get('name') for c in controls], list(REQUIRED + OPTIONAL))
        labels = [n for n in nodes if n['tag'] == 'label']
        for control in controls:
            name = control['name']
            with self.subTest(field=name):
                required = name in REQUIRED
                self.assertEqual('required' in control, required)
                self.assertEqual(control.get('aria-required') == 'true', required)
                label = one([n for n in labels if n['attrs'].get('for') == control['id']], tag='label')
                markers = [n for n in descendants(label) if has_class(n, 'required-marker')]
                self.assertEqual(len(markers), int(required))
                if required:
                    self.assertEqual((markers[0]['tag'], normalised_text(markers[0])), ('sup', '*'))
                else:
                    self.assertNotIn('*', normalised_text(label))
        self.assertEqual(sum(has_class(n, 'required-marker') for n in nodes), len(REQUIRED))
        self.assertNotRegex(normalised_text(form), r'(?i)\boptional\b')
        self.assertFalse(any(n['attrs'].get('data-i18n') == 'early-access.form.optional' for n in nodes))
        by_name = {c['name']: c for c in controls}
        self.assertEqual((by_name['email']['type'], by_name['email']['autocomplete']), ('email', 'email'))
        self.assertEqual((by_name['phone']['type'], by_name['phone']['autocomplete']), ('tel', 'tel-national'))

    def test_every_control_has_a_bound_label_and_an_error_slot(self):
        markup = read(PAGE)
        for field in REQUIRED + OPTIONAL:
            with self.subTest(field=field):
                control = re.search(rf'<(?:input|select|textarea)[^>]*id="access-{field}"', markup)
                self.assertIsNotNone(control, f"no control for {field}")
        for label_for in re.findall(r'<label for="([^"]+)"', markup):
            self.assertRegex(markup, rf'id="{label_for}"', f"label {label_for} has no control")
        for field in REQUIRED + ("phone",):
            self.assertIn(f'id="access-{field}-error"', markup)

    def test_form_submits_to_django_with_csrf(self):
        script = read(SCRIPT)
        self.assertIn("novalidate", read(PAGE))
        for rule in ("name:", "email:", "phone:"):
            self.assertIn(rule, script, rule)
        self.assertIn("e.preventDefault()", script.replace("event.preventDefault()", "e.preventDefault()"))
        form = one(descendants(parse(read(PAGE))), tag='form')
        self.assertEqual(form['attrs']['action'], '/api/v1/early-access/')
        self.assertEqual(form['attrs']['method'].lower(), 'post')
        self.assertIn("fetch(form.action", script)
        self.assertIn("X-CSRFToken", script)
        self.assertIn("result.ok !== true", script)
        self.assertIn('role="status"', read(PAGE))
        self.assertIn("data-access-done", script)

    def test_hero_cta_opens_the_page_in_a_new_tab(self):
        markup = read(INDEX)
        anchor = re.search(r'<a[^>]*class="button-outline early-access"[^>]*>.*?</a>', markup, re.S)
        self.assertIsNotNone(anchor, "the hero CTA must be a link")
        tag = anchor.group(0)
        self.assertIn('href="/early-access.html"', tag)
        self.assertIn('target="_blank"', tag)
        self.assertIn('rel="noopener"', tag)
        self.assertNotIn("data-coming-soon", tag)
        hero = re.search(r'<div class="hero-actions">.*?</div>', markup, re.S).group(0)
        self.assertNotIn("<button", hero, "the hero CTA row may only hold links")

    def test_submit_matches_the_shared_credentials_button(self):
        form = one(descendants(parse(read(PAGE))), tag='form')
        submit = one([n for n in descendants(form) if n['attrs'].get('type') == 'submit'], tag='button')
        self.assertIn(submit, form['children'], 'Shared auth button effects target a direct child of form')

    def test_required_markers_use_the_label_color(self):
        css = read(CSS)
        self.assertRegex(css, r'\.required-marker\s*\{[^}]*\bcolor\s*:\s*(?:inherit|currentColor)\s*[;}]')
        for label in descendants(parse(read(PAGE))):
            if label['tag'] == 'sup' and has_class(label, 'required-marker'):
                self.assertNotRegex(label['attrs'].get('style', ''), r'(?i)(?:^|;)\s*color\s*:')

    def test_shared_card_pointer_and_button_effects_are_wired(self):
        forms = REPO_ROOT / 'assets/pages/auth'
        script = read(forms / 'forms.js')
        self.assertIn("querySelectorAll('.auth-main .card')", script)
        self.assertIn('shared/pointer-light.js', script)
        self.assertIn('initPointerLight(authCards', script)
        css = read(forms / 'forms.css').replace('"', "'")
        button = ".auth-main .card form > button[type='submit']"
        for state in (':focus-visible', ':enabled:active', ':enabled:hover::before'):
            with self.subTest(state=state):
                self.assertIn(button + state, css)

    def test_hero_pills_share_one_shape(self):
        markup = read(INDEX)
        hero = re.search(r'<div class="hero-actions">.*?</div>', markup, re.S).group(0)
        marks = re.findall(r'<span aria-hidden="true"[^>]*>([^<]+)</span>', hero)
        self.assertEqual(marks, ["→", "→"],
                         "both hero pills end in the same horizontal arrow")
        self.assertNotIn("↗", hero)

        home = read(REPO_ROOT / "assets" / "home.css")
        self.assertIn(".hero-actions .button,.hero-actions .early-access{gap:10px;padding-inline:24px}", home)
        self.assertIn("min-width:14.2em", home)

    def test_new_files_are_in_the_public_manifest(self):
        entries = {entry["path"] for entry in json.loads(read(MANIFEST))["files"]}
        for path in ("early-access.html", "assets/early-access.css",
                     "assets/early-access.js", "assets/i18n/early-access.js"):
            self.assertIn(path, entries, path)


if __name__ == "__main__":
    unittest.main()
