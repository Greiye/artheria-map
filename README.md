# Artheria map

A single-page D&D world map for **Artheria (aka Eteria)**, built from an [Azgaar Fantasy Map Generator](https://azgaar.github.io/Fantasy-Map-Generator/) export and published as a Claude artifact.

**Live map:** https://claude.ai/artifact/1bhtGWVhE61jAKmmkYmL9n (private to the owner unless shared)

Related: [Artheria-Town3D](https://github.com/Greiye/Artheria-Town3D) (3D town view), [Artheria-Lore-Repo-2027](https://github.com/Greiye/Artheria-Lore-Repo-2027) (lore).

## What it does
- **Terrain**: three.js (r128) height-displaced map that morphs from a flat map into a true-scale globe as you zoom out; dynamic texture resolution; a close-up tile with its own half-float height field and river valleys.
- **Layers**: biomes, elevation, states, provinces, cultures, religions, diplomacy; rivers, roads, towns, markers, armies, trees, hex grid (100 mi).
- **Weather**: per-cell climate (Azgaar temperature and precipitation) + season + hour + moving fronts. Clouds, rain, snow, storms, fog, dust; travel-day rolls with biome encounter tables. A campaign date set by the DM.
- **Towns**: seeded street plans (radial, planned grid, street village), districts, walls, docks, fields, groves; NPCs, quest hooks, game locations.
- **Interiors**: multi-storey floor plans (cellars to tower tops), editable furniture, room notes.
- **Factions**: courts, armies (Azgaar regiments), relations by history year, wars.
- **Data**: the DM (artifact owner) edits; viewers read. DM notes, NPC secrets and room notes live under the owner's private store path.

## Layout
```
src/page.html        markup + CSS (placeholders for the scripts)
src/js/NN-*.js       the app, one file per section, concatenated in order (shared async scope)
src/world/world.js   World module: Azgaar -> compact model, terrain sampling, projections
data/world.b64       the built-in world (zlib + base64 of World.fromAzgaar output)
tools/build.py       -> dist/map.html (the artifact page) and dist/game/ (the player map for the TextTale game)
tools/convert.js     node tools/convert.js <azgaar-full-export.json> -> data/world.b64
tests/*.js           Playwright checks (Chromium + SwiftShader)
```

## Use
```
npm install
npm run build              # dist/map.html
npm run convert -- path/to/azgaar.json && npm run build   # new built-in world
npm test                   # build + core checks; npm run test:all for the slow visual ones (screenshots in tests/out)
```
The page also imports a newer Azgaar export at runtime (World card → Import), so a rebuild is only needed to change the built-in world.

## In the TextTale game
`npm run build` also writes `dist/game/` (page + three.js, nothing loaded from other sites). [MLLM-Texttale](https://github.com/Greiye/MLLM-Texttale) keeps a copy in `web/public/map/` and shows it in an iframe as `index.html?game`. That view hides the editor and every generated name, draws land the player has not found as a pale sketch, and shows only the places the game sends. The messages are listed at the top of `src/js/27b-game-view.js`. To update the game after a map change, build here and run `python scripts/update_map.py <this folder>` there.

## Storage (claude.ai artifact runtime)
| collection | contents | read | write |
|---|---|---|---|
| world | imported world pointer, campaign date | view | admin |
| locations, names, sites, npcs, hooks, interiors | shared map data | view | admin |
| data/users/&lt;owner&gt; | DM notes, NPC-secret salt | owner only | owner only |

Saved data is keyed by a building's position (`x_y`), not its index, and re-anchored to the nearest building when a town plan changes.

## Next steps
- Move from concatenated parts to ES modules (explicit imports instead of one shared scope).
- Party token, fog of war / player view, measure & draw, battle-map export, lore-repo sync.
