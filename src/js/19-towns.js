  // ---------------------------------------------------------------- towns: details, a town map, and a game location
  const card = $('#card');
  const FLAG = [[1, 'Citadel'], [2, 'Walls'], [4, 'Plaza'], [8, 'Temple'], [16, 'Shanty town'], [32, 'River']];
  function townURL(b) {
    const tw = D.town || { popRate: 1000, urbanization: 1, urbanDensity: 10 }, f = b[10] | 0;
    const size = clamp(Math.ceil(2.13 * Math.pow(b[6] * tw.popRate / tw.urbanDensity, 0.385)), 6, 100);
    const q = new URLSearchParams({ name: burgName(b[0]), population: Math.round(b[6] * tw.popRate * tw.urbanization), size, seed: b[9] || String(b[0]), river: f & 32 ? 1 : 0, coast: b[7] ? 1 : 0, farms: f & 64 ? 1 : 0, citadel: f & 1 ? 1 : 0, urban_castle: f & 1 && b[0] % 2 === 0 ? 1 : 0, hub: 0, plaza: f & 4 ? 1 : 0, temple: f & 8 ? 1 : 0, walls: f & 2 ? 1 : 0, shantytown: f & 16 ? 1 : 0, gates: -1 });
    return 'https://watabou.github.io/city-generator/?' + q.toString();
  }
  function townFacts(b) {
    const c = T.nearest(b[2], b[3]), C = D.cells, f = b[10] | 0;
    return {
      name: burgName(b[0]), type: b[12] || '', capital: !!b[5], port: !!b[7], hex: hexAt(b[2], b[3]).ref,
      population: Math.round(b[6] * ((D.town && D.town.popRate) || 1000)),
      state: b[4] ? stateName(b[4]) : '', province: C.p[c] ? provinceName(C.p[c]) : '', culture: C.c[c] ? cultureName(C.c[c]) : '', religion: C.r[c] ? religionName(C.r[c]) : '',
      biome: D.biomes[C.b[c]] ? D.biomes[C.b[c]][0] : '', elevationFt: Math.round(T.feet(T.elev(b[2], b[3])) / 10) * 10,
      features: FLAG.filter(([k]) => f & k).map(([, n]) => n), townMap: townURL(b)
    };
  }
  const el = (tag, cls, text, parent) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; if (parent) parent.appendChild(n); return n; };
  function showTown(b) {
    const F = townFacts(b); card.textContent = '';
    const x = el('button', 'x', '\u00d7', card); x.type = 'button'; x.setAttribute('aria-label', 'Close'); x.onclick = () => { card.hidden = true; };
    el('h3', '', F.name, card);
    el('div', 'sub', [F.capital ? 'Capital' : F.population > 20000 ? 'City' : F.population > 2000 ? 'Town' : 'Village', F.type && F.type !== 'Generic' ? F.type : '', 'hex ' + F.hex].filter(Boolean).join(' \u00b7 '), card);
    const dl = el('dl', '', null, card);
    for (const [k, v] of [['Population', T.fmt(F.population)], ['State', F.state], ['Province', F.province], ['Culture', F.culture], ['Religion', F.religion], ['Land', F.biome + ', ' + T.fmt(F.elevationFt) + ' ft']]) if (v) { el('dt', '', k, dl); el('dd', '', v, dl); }
    const tg = el('div', 'tags', null, card); for (const t of [F.port ? 'Port' : '', ...F.features]) if (t) el('span', '', t, tg);
    const acts = el('div', 'acts', null, card);
    const vt = el('button', 'pill on', 'View town', acts); vt.type = 'button'; vt.onclick = () => openTown(b);
    const a = el('a', 'pill', 'Watabou \u2197', acts); a.href = F.townMap; a.target = '_blank'; a.rel = 'noopener';
    a.title = 'Opens Watabou\u2019s Medieval Fantasy City Generator with this town\u2019s seed and features';
    const ns = sitesFor(b[0]).length; if (ns) el('div', 'sub', ns + ' game location' + (ns > 1 ? 's' : '') + ' inside', card);
    const id = 'b' + b[0];
    if (LOCS.has(id)) { const g = el('button', 'pill', 'Plan travel \u21e2', acts); g.type = 'button'; g.onclick = () => pickTrip(id); }
    else if (canWrite) { const add = el('button', 'pill', '+ Add as location', acts); add.type = 'button'; add.onclick = () => {
      const az = T.toAz(b[2], b[3]), L = { id, burg: b[0], name: b[1], kind: b[5] ? 'Capital' : b[7] ? 'Port' : F.population > 20000 ? 'City' : 'Town', ax: az[0], ay: az[1] };
      LOCS.set(id, L); upsertPin(L); persistLoc(id); showTown(b); };
    }
    card.hidden = false;
  }
  function showMarker(m) {
    card.textContent = '';
    const x = el('button', 'x', '\u00d7', card); x.type = 'button'; x.setAttribute('aria-label', 'Close'); x.onclick = () => { card.hidden = true; };
    el('h3', '', glyph(m[0]) + ' ' + m[2], card); el('div', 'sub', (m[1] || '').replace(/-/g, ' ') + ' \u00b7 hex ' + hexAt(m[3], m[4]).ref, card);
    if (m[5]) el('p', 'note2', m[5], card);
    if (canWrite) { const acts = el('div', 'acts', null, card), add = el('button', 'pill', '+ Add as location', acts); add.type = 'button'; add.onclick = () => {
      const id = 'm' + Math.round(m[3] * 10) + '_' + Math.round(m[4] * 10), az = T.toAz(m[3], m[4]);
      if (!LOCS.has(id)) { const L = { id, name: m[2].slice(0, 40), kind: 'Landmark', ax: az[0], ay: az[1] }; LOCS.set(id, L); upsertPin(L); persistLoc(id); }
      card.hidden = true; }; }
    card.hidden = false;
  }
  function selectAt(sx, sy) {
    const m = pick(sx, sy); if (!m) { card.hidden = true; return; }
    const near = Math.max(5, 16 * upp() / (R * (box.y - box.x) / MAPW));
    let bt = null, bd = near * near; for (const b of D.burgs) { const d = (b[2] - m[0]) ** 2 + (b[3] - m[1]) ** 2; if (d < bd) { bd = d; bt = b; } }
    if (bt) { showTown(bt); return; }
    let mk = null, md = near * near; for (const k of D.markers) { const d = (k[3] - m[0]) ** 2 + (k[4] - m[1]) ** 2; if (d < md) { md = d; mk = k; } }
    if (mk) { showMarker(mk); return; }
    card.hidden = true;
    if (mode === 'diplomacy' || mode === 'states') { const c = T.nearest(m[0], m[1]); if (D.cells.h[c] >= 20 && D.cells.s[c]) selectFaction(D.cells.s[c], false); }
  }

