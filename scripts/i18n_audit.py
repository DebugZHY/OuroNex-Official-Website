"""Audit HTML translation references against the canonical JSON dictionaries."""

from pathlib import Path
import json
import re
import sys

from django.conf import settings
from django.template import Context, Engine

ROOT = Path(__file__).resolve().parents[1]
I18N = ROOT / 'assets' / 'i18n'
TEMPLATES = ROOT / 'backend' / 'templates'
manifest = json.loads((ROOT / 'package-manifest.json').read_text(encoding='utf-8'))
# Standalone embeds and their sample documents do not use the website dictionaries.
EMBEDDED_DEMO_HTML = {
    'assets/sida-bot-demo/index.html',
    'assets/sida-bot-demo/bot/index.html',
    'assets/sida-bot-demo/media/web/site/index.html',
}
FILES = sorted(ROOT / entry['path'] for entry in manifest['files']
               if entry['path'].endswith('.html')
               and not entry['path'].startswith('workflow-stages/')
               and entry['path'] not in EMBEDDED_DEMO_HTML)
FILES.extend(sorted(path for path in TEMPLATES.rglob('*.html') if not path.name.startswith('_')))
settings.configure(USE_I18N=False)
engine = Engine(dirs=[str(TEMPLATES)])
KEY_REFERENCE = re.compile(r'\bdata-i18n(?:-(?:content|alt|aria-label|placeholder|title|value))?="([^"]+)"')
PAGE = re.compile(r'\bdata-i18n-page="([^"]+)"')
SCRIPT = re.compile(r'<script[^>]+src="([^"]+)"')
USER_VALUE = re.compile(r'<(?:input|textarea)\b[^>]*\bdata-i18n(?:-value|-dynamic)?\s*=', re.I)
EDITABLE_VALUE = re.compile(r'<[^>]+contenteditable[^>]+data-i18n\s*=', re.I)

errors = []
referenced = set()
entry_count = 0

for path in FILES:
    rel = path.relative_to(ROOT)
    text = path.read_text(encoding='utf-8')
    if path.is_relative_to(TEMPLATES):
        template = engine.get_template(path.relative_to(TEMPLATES).as_posix())
        rendered = template.render(Context({'csrf_token': 'audit'}, use_l10n=False, use_tz=False))
    else:
        rendered = text
    page_match = PAGE.search(rendered)
    if not page_match:
        errors.append(f'{rel}: missing data-i18n-page')
        continue
    page = page_match.group(1)
    shared_path = I18N / 'shared.json'
    page_path = I18N / f'{page}.json'
    dynamic_path = I18N / 'dynamic.json'
    for required in (shared_path, page_path):
        if not required.exists():
            errors.append(f'{rel}: missing {required.relative_to(ROOT)}')
    has_dynamic = 'data-i18n-dynamic' in text or 'data-i18n-dynamic' in rendered
    if has_dynamic and not dynamic_path.exists():
        errors.append(f'{rel}: missing dynamic.json')
    dictionaries = {}
    for dictionary_path in (shared_path, page_path, dynamic_path):
        if dictionary_path.exists():
            data = json.loads(dictionary_path.read_text(encoding='utf-8'))
            dictionaries.update(data)
    keys = set(KEY_REFERENCE.findall(text)) | set(KEY_REFERENCE.findall(rendered))
    referenced.update(keys)
    for key in sorted(keys):
        if key not in dictionaries:
            errors.append(f'{rel}: unresolved key {key}')
    if any(USER_VALUE.search(markup) or EDITABLE_VALUE.search(markup) for markup in (text, rendered)):
        errors.append(f'{rel}: user-editable value has a translation annotation')
    scripts = SCRIPT.findall(rendered)
    expected = ['/assets/i18n/shared.js']
    if has_dynamic:
        expected.append('/assets/i18n/dynamic.js')
    expected.extend([f'/assets/i18n/{page}.js', '/assets/i18n.js'])
    positions = []
    for resource in expected:
        try:
            positions.append(scripts.index(resource))
        except ValueError:
            errors.append(f'{rel}: missing script {resource}')
    if len(positions) == len(expected) and positions != sorted(positions):
        errors.append(f'{rel}: translation scripts are out of order')
    if '/assets/i18n.js' in scripts:
        runtime = scripts.index('/assets/i18n.js')
        for index, resource in enumerate(scripts):
            if index < runtime and resource.rsplit('/', 1)[-1] in ('site.js', 'motion.js'):
                errors.append(f'{rel}: {resource} runs before i18n.js')

for dictionary_path in sorted(I18N.glob('*.json')):
    data = json.loads(dictionary_path.read_text(encoding='utf-8'))
    entry_count += len(data)
    for key, entry in data.items():
        if set(entry) != {'en', 'zh-CN', 'zh-TW'} or any(not isinstance(value, str) or not value for value in entry.values()):
            errors.append(f'{dictionary_path.relative_to(ROOT)}:{key}: invalid language fields')

if errors:
    print('\n'.join(errors), file=sys.stderr)
    raise SystemExit(1)
print(f'OK: {len(FILES)} pages, {len(referenced)} referenced keys, {entry_count} dictionary entries.')
