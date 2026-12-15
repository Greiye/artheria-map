#!/usr/bin/env python3
"""Build dist/map.html: one self-contained page (the Claude artifact) from src/.

src/page.html   markup and CSS, with /*@APP@*/ where the app script goes and __WORLDJS__ for the world module
src/js/*.js     the app, in file-name order; the parts share one async scope, so they are concatenated, not imported
src/world/      the World module (Azgaar importer + terrain model); __WORLD__ is replaced by data/world.b64
"""
import pathlib, sys
root = pathlib.Path(__file__).resolve().parent.parent
page = (root / 'src/page.html').read_text()
app = ''.join(p.read_text() for p in sorted((root / 'src/js').glob('*.js')))
world = (root / 'src/world/world.js').read_text().replace('__WORLD__', (root / 'data/world.b64').read_text().strip())
for token, n in (('/*@APP@*/\n', page.count('/*@APP@*/\n')), ('__WORLDJS__', page.count('__WORLDJS__'))):
    if n != 1: sys.exit(f'build: expected one {token.strip()} in src/page.html, found {n}')
out = page.replace('__WORLDJS__', world).replace('/*@APP@*/\n', app)
(root / 'dist').mkdir(exist_ok=True)
(root / 'dist/map.html').write_text(out)
print(f'dist/map.html  {len(out.encode()) / 1024:.0f} KB  ({len(list((root / "src/js").glob("*.js")))} app parts)')
