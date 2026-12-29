#!/usr/bin/env python3
"""Build dist/map.html: one self-contained page (the Claude artifact) from src/.
Also builds dist/game/ (index.html + three.min.js): the same page with nothing loaded from other sites,
which the TextTale game shows in an iframe as its player map (index.html?game).

src/page.html   markup and CSS, with /*@APP@*/ where the app script goes and __WORLDJS__ for the world module
src/js/*.js     the app, in file-name order; the parts share one async scope, so they are concatenated, not imported
src/world/      the World module (Azgaar importer + terrain model); __WORLD__ is replaced by data/world.b64
"""
import pathlib, re, shutil, sys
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

# the game's copy: three.js served next to the page, no web fonts, so it works offline and over a private network
three = root / 'node_modules/three/build/three.min.js'
if three.is_file():
    game = re.sub(r'<link [^>]*fonts\.googleapis\.com[^>]*>\n', '', out)
    game, n = re.subn(r'https://cdnjs\.cloudflare\.com/[^"]*three\.min\.js', 'three.min.js', game)
    if n != 1 or 'fonts.googleapis.com' in game: sys.exit('build: the game page still loads something from another site')
    (root / 'dist/game').mkdir(exist_ok=True)
    (root / 'dist/game/index.html').write_text(game)
    shutil.copy(three, root / 'dist/game/three.min.js')
    print(f'dist/game/      {len(game.encode()) / 1024:.0f} KB + three.min.js')
else:
    print('dist/game/      skipped: run npm install first (needs three.js)')
