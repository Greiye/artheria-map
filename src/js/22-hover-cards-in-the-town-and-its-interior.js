  // ---------------------------------------------------------------- hover cards in the town and its interiors
  function showTTip(html, cx, cy) {
    ttip.innerHTML = html; ttip.classList.add('on');
    const w = ttip.offsetWidth, h = ttip.offsetHeight; let x = cx + 16, y = cy + 16;
    if (x + w > innerWidth - 8) x = cx - w - 12; if (y + h > innerHeight - 8) y = cy - h - 12;
    ttip.style.transform = `translate(${Math.max(8, x)}px,${Math.max(8, y)}px)`;
  }
  const DKIND = { noble: 'nobles and manors', craft: 'workshops', market: 'market', temple: 'temple ward', docks: 'docks and warehouses', slums: 'slums', residential: 'homes', outskirts: 'outskirts' };
  const distName = (k) => { const q = (curG && curG.dist || []).find((d) => d.key === k); return q ? q.name : k === 'outskirts' ? 'Outskirts' : ''; };
  function nearB(x, y, max) { let bi = -1, bd = max; curG.bl.forEach((B, i) => { const d = Math.hypot(B.x - x, B.y - y); if (d < bd) { bd = d; bi = i; } }); return bi; }
  function townCardB(i) {
    const B = curG.bl[i]; if (!B) return '';
    const S = sitesFor(curTown[0]).find((s) => s.bi === i), P = peopleOf(curG, curTown, i), FL = floorsOf(curG, curTown, i), dn = distName(B.d);
    const out = ['<b>' + esc(S ? S.name : B.name || B.kind) + '</b>' + (S || B.name ? ' <i>' + esc(B.kind) + '</i>' : '')];
    out.push(esc([dn && dn + ' · ' + (DKIND[B.d] || ''), FL.length > 1 ? FL.map((f) => f.label.toLowerCase()).join(', ') : 'one storey'].filter(Boolean).join(' · ')));
    if (P.length) out.push(P.slice(0, 3).map((p) => esc(p.name) + ' <i>' + esc(p.role) + '</i>').join('<br>') + (P.length > 3 ? '<br><i>and ' + (P.length - 3) + ' more</i>' : ''));
    if (canWrite && S) { const n = privGet('site.' + S.id); if (n) out.push('<span class="dmn">' + esc(n.slice(0, 140)) + (n.length > 140 ? '…' : '') + '</span>'); }
    out.push('<i>Click for details' + (tinnerOk(B) ? ' and the interior' : '') + '</i>');
    return out.join('<br>');
  }
  const tinnerOk = (B) => B.kind !== 'Gatehouse';
  const THING = { ground: 'Open ground', field: 'Fields', sea: 'The sea', river: 'The river', bank: 'Riverbank', main: 'Main street', ring: 'Ring road', lane: 'Lane', plaza: 'Market square', wall: 'Town wall', tower: 'Wall tower', gate: 'Town gate', citadel: 'Citadel wall', trees: 'Trees', stall: 'Market stall', pier: 'Pier' };
  const THING2 = { field: 'Farmland worked from the town', sea: 'Ships come in to the docks', river: 'Crossed by bridges in town', main: 'From the square out through the gates', ring: 'Circles the town', plaza: 'Stalls, the town hall and the gossip', wall: 'Stone, about 7 m high', tower: 'A lookout on the wall', gate: 'Watched by the guard', citadel: 'The keep’s own wall', trees: 'Groves outside the town', pier: 'Where the boats tie up' };
  function townCardThing(h, x, y) {
    const bi = nearB(x, y, 40), dn = bi >= 0 ? distName(curG.bl[bi].d) : '', r = Math.hypot(x, y);
    const lines = ['<b>' + esc(THING[h] || h) + '</b>' + (dn && !/sea|field|trees/.test(h) ? ' <i>' + esc(dn) + '</i>' : '')];
    if (THING2[h]) lines.push(esc(THING2[h]));
    if (h === 'plaza') { const n = Math.round(curG.pr / 3); lines.push(n + ' stalls'); }
    if (h === 'ground' && r > curG.Rt * 1.1) lines[0] = '<b>Countryside</b>';
    return lines.join('<br>');
  }
  // interior: furniture, people and rooms
  const FNAME = Object.fromEntries(FURN.map((f) => [f[0], f[1]])), FNAME2 = { forge: 'Forge', anvil: 'Anvil', pew: 'Pew', bars: 'Cell bars', vat: 'Tanning vat', tomb: 'Tomb', merlon: 'Battlement', bunk: 'Bunk', rack: 'Weapon rack', desk: 'Desk', bed: 'Bed', stall: 'Stall' };
  isvg.addEventListener('pointermove', (e) => {
    if (intDrag || !curInt || e.pointerType === 'touch') return;
    const m = isvg.getScreenCTM(); if (!m) return; const pt = isvg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY; const q = pt.matrixTransform(m.inverse());
    const I = curInt.I, room = I.rooms.findIndex((r) => q.x >= r.x && q.x <= r.x + r.w && q.y >= r.y && q.y <= r.y + r.h), rm = I.rooms[room];
    const pe = e.target.closest && e.target.closest('[data-p]'), fe = e.target.closest && e.target.closest('[data-f]');
    let html = '';
    if (pe) { const p = peopleOf(curG, curTown, curInt.bi)[+pe.dataset.p]; if (p) html = '<b>' + esc(p.name) + '</b> <i>' + esc(p.role) + '</i>' + (p.age ? '<br>' + p.age + ', ' + esc(p.trait || '') : '') + (p.want ? '<br>Wants: ' + esc(p.want) : ''); }
    else if (fe) { const f = I.F[+fe.dataset.f]; if (f) html = '<b>' + esc(FNAME[f.t] || FNAME2[f.t] || f.t) + '</b>' + (rm ? ' <i>' + esc(rm.name) + '</i>' : '') + (intEdit ? '<br><i>Drag to move</i>' : ''); }
    else if (rm) { const n = canWrite ? (I.notes[room] || '') : ''; html = '<b>' + esc(rm.name) + '</b> <i>' + Math.round(rm.w * 3.28) + ' × ' + Math.round(rm.h * 3.28) + ' ft</i>' + (n ? '<br><span class="dmn">' + esc(n.slice(0, 160)) + (n.length > 160 ? '…' : '') + '</span>' : ''); }
    if (html) showTTip(html, e.clientX, e.clientY); else ttip.classList.remove('on');
  });
  isvg.addEventListener('pointerleave', () => ttip.classList.remove('on'));
  // the town's side panel: hidden until you ask for it or pick a building
  function setTside(on) { document.body.classList.toggle('tsoff', !on); $('#tsidebtn').classList.toggle('on', on); $('#tsidebtn').setAttribute('aria-pressed', String(on)); }
  $('#tsidebtn').addEventListener('click', () => setTside(document.body.classList.contains('tsoff')));
