"""Synchronize shared controls into directly served HTML pages."""

import argparse
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
COMPONENTS = ROOT / 'backend' / 'templates' / 'components'


def stamp(text, name, fragment):
    opening = f'<!-- site-component: {name} -->'
    closing = f'<!-- /site-component: {name} -->'
    pattern = re.compile(re.escape(opening) + r'.*?' + re.escape(closing), re.S)
    replacement = '\n'.join((opening, fragment, closing))
    result, count = pattern.subn(lambda match: replacement, text)
    if count != 1:
        raise ValueError(f'expected one {name} component, found {count}')
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true', help='report stale copies without editing HTML')
    options = parser.parse_args()
    manifest = json.loads((ROOT / 'package-manifest.json').read_text(encoding='utf-8'))
    pages = sorted(entry['path'] for entry in manifest['files']
                   if entry['path'].endswith('.html') and not entry['path'].startswith(('assets/', 'workflow-stages/')))
    names = ('language-switcher', 'footer-socials')
    fragments = {name: (COMPONENTS / f'_{name}.html').read_text(encoding='utf-8').strip() for name in names}
    home = (ROOT / 'index.html').read_text(encoding='utf-8')
    legal_blocks = {}
    for tag in ('header', 'footer'):
        pattern = re.compile(fr'<{tag} class="site-{tag}">.*?</{tag}>', re.S)
        match = pattern.search(home)
        if match is None:
            raise ValueError(f'homepage is missing its site {tag}')
        block = match.group()
        if tag == 'header':
            block = block.replace('href="#', 'href="/index.html#').replace('src="assets/', 'src="/assets/')
        legal_blocks[pattern] = block
    stale = []
    for relative in pages:
        path = ROOT / relative
        original = path.read_bytes().decode('utf-8')
        newline = '\r\n' if '\r\n' in original else '\n'
        updated = original.replace('\r\n', '\n')
        if relative in ('terms.html', 'privacy.html'):
            for pattern, block in legal_blocks.items():
                updated, count = pattern.subn(lambda _: block, updated)
                if count != 1:
                    raise ValueError(f'expected one {pattern.pattern} in {relative}')
        updated = stamp(updated, 'language-switcher', fragments['language-switcher'])
        # Early access and the 404 auth-style shell carry no site footer.
        if relative not in ('early-access.html', '404.html'):
            updated = stamp(updated, 'footer-socials', fragments['footer-socials'])
        updated = updated.replace('\n', newline)
        if updated != original:
            stale.append(relative)
            if not options.check:
                path.write_bytes(updated.encode('utf-8'))
    if options.check and stale:
        parser.exit(1, 'Stale site components: ' + ', '.join(stale) + '\n')
    print(f'{len(pages)} pages checked, {len(stale)} updated' if not options.check else f'{len(pages)} pages match the shared components')


if __name__ == '__main__':
    main()
