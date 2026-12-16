  // ---------------------------------------------------------------- locations
  const KINDS = ['Capital', 'City', 'Town', 'Port', 'Dungeon', 'Lair', 'Ruin', 'Landmark'];
  const LOCS = new Map(), PINS = new Map();
  const locsEl = $('#locs'), addBtn = $('#addloc');
  const DEFAULTS = D.burgs.filter((b) => b[5]).map((b) => { const a = T.toAz(b[2], b[3]); return { id: 'b' + b[0], burg: b[0], name: b[1], kind: 'Capital', ax: a[0], ay: a[1] }; });
  const locName = (L) => (L.burg != null ? burgName(L.burg) : L.name);
  const pinList = () => PINS.values();
  void 0;
  const trip = { from: null, to: null };
  function persistLoc(id) {
    const body = () => { const c = LOCS.get(id); return c ? { name: locName(c), kind: c.kind, ax: c.ax, ay: c.ay, ...(c.burg != null ? { burg: c.burg } : {}) } : (id.startsWith('b') ? { deleted: true } : null); };
    if (!db) { const s = localGet('artheria-locations', {}); const b = body(); if (b) s[id] = b; else delete s[id]; localSet('artheria-locations', s); return; }
    writeDoc('locations/' + id, body);
  }
  function hotWay(id) { for (const [k, p] of PINS) { const on = k === id; p.el.classList.toggle('hot', on); p.row.classList.toggle('hot', on); } }
  function flyTo(x, y) { const ll = T.lonlat(x, y); view.lonT = ll[0]; view.latT = ll[1]; view.dT = Math.min(view.dT, dFit * 0.32); dirty = true; }
  function upsertPin(L) {
    let p = PINS.get(L.id);
    const [x, y] = T.fromAz(L.ax, L.ay);
    if (!p) {
      const el = document.createElement('button'); el.type = 'button'; el.className = 'pin'; el.innerHTML = '<span><em></em><small></small></span>'; labelsEl.appendChild(el);
      const row = document.createElement('div'); row.className = 'loc';
      row.innerHTML = '<button class="kind" type="button" title="Change type"></button><input class="nm" maxlength="40" spellcheck="false" aria-label="Location name"><button class="hx" type="button" title="Fly to it"></button><button class="go" type="button" title="Plan travel from or to here" aria-label="Travel">⇢</button><button class="del" type="button" aria-label="Delete location">×</button>';
      locsEl.appendChild(row);
      p = { el, row, x, y }; PINS.set(L.id, p);
      const nmEl = row.querySelector('.nm'), kd = row.querySelector('.kind');
      nmEl.readOnly = !canWrite; kd.disabled = !canWrite; row.querySelector('.del').hidden = !canWrite;
      nmEl.addEventListener('keydown', (e) => { if (e.key === 'Enter') nmEl.blur(); });
      nmEl.addEventListener('change', () => { const c = LOCS.get(L.id); if (!c) return; const v = nmEl.value.trim() || 'Unnamed'; if (c.burg != null) { saveName('burg-' + c.burg, v); return; } c.name = v; upsertPin(c); persistLoc(c.id); });
      kd.addEventListener('click', () => { const c = LOCS.get(L.id); if (!c) return; c.kind = KINDS[(KINDS.indexOf(c.kind) + 1) % KINDS.length]; upsertPin(c); persistLoc(c.id); });
      row.querySelector('.del').addEventListener('click', () => { LOCS.delete(L.id); removePin(L.id); persistLoc(L.id); });
      row.querySelector('.go').addEventListener('click', () => pickTrip(L.id));
      const fly = () => { flyTo(p.x, p.y); hotWay(L.id); if (innerWidth <= 820) setSheet(false); const c = LOCS.get(L.id); if (c && c.burg != null && burgById.has(c.burg)) showTown(burgById.get(c.burg)); };
      row.querySelector('.hx').addEventListener('click', fly); el.addEventListener('click', (e) => { if (e.detail === 0) fly(); }); el.addEventListener('pointerdown', (e) => grabFromPin(e, fly));
      for (const e of [el, row]) { e.addEventListener('pointerenter', () => hotWay(L.id)); e.addEventListener('pointerleave', () => hotWay(null)); }
      el.addEventListener('pointerenter', (e) => { if (e.pointerType === 'touch') return; const c = LOCS.get(L.id); if (!c) return; const sr = stage.getBoundingClientRect(), x = e.clientX - sr.left, y = e.clientY - sr.top; tip.innerHTML = '<b>' + esc(locName(c)) + '</b> <i>' + esc(c.kind || '') + '</i><br>' + infoAt(p.x, p.y) + '<br><i>Click to fly there</i>'; tip.classList.add('on'); tip.style.transform = `translate(${Math.min(x + 16, vw - tip.offsetWidth - 8)}px,${y + 18 + tip.offsetHeight > vh - 8 ? Math.max(8, y - 14 - tip.offsetHeight) : y + 18}px)`; });
      el.addEventListener('pointerleave', tipOff);
    }
    const name = locName(L), h = hexAt(x, y);
    p.x = x; p.y = y;
    p.el.querySelector('em').textContent = name; p.el.querySelector('small').textContent = L.kind + ' · ' + h.ref;
    const nmEl = p.row.querySelector('.nm'); if (document.activeElement !== nmEl) nmEl.value = name;
    p.row.querySelector('.kind').textContent = L.kind; p.row.querySelector('.hx').textContent = h.ref;
    p.row.classList.toggle('from', trip.from === L.id); p.row.classList.toggle('to', trip.to === L.id);
    dirty = true;
  }
  function removePin(id) { const p = PINS.get(id); if (!p) return; PINS.delete(id); p.el.remove(); p.row.remove(); dirty = true; }
  function applyAll(saved) {
    const want = new Map(); for (const d of DEFAULTS) want.set(d.id, { ...d });
    for (const [id, v] of saved) {
      if (v.deleted) { want.delete(id); continue; }
      if (!Number.isFinite(+v.ax) || !Number.isFinite(+v.ay)) continue;
      const b = want.get(id) || {};
      want.set(id, { ...b, id, name: String(v.name || b.name || 'Unnamed').slice(0, 40), kind: KINDS.includes(v.kind) ? v.kind : 'Landmark', ax: +v.ax, ay: +v.ay, ...(Number.isInteger(v.burg) && burgById.has(v.burg) ? { burg: v.burg } : {}) });
    }
    for (const [id, L] of want) { const k = LOCS.get(id); LOCS.set(id, L); if (!k || k.name !== L.name || k.kind !== L.kind || k.ax !== L.ax || k.ay !== L.ay) upsertPin(L); }
    for (const id of [...LOCS.keys()]) if (!want.has(id)) { LOCS.delete(id); removePin(id); }
  }
  function setPlacing(on) { placing = on && canWrite; addBtn.classList.toggle('on', placing); addBtn.textContent = placing ? 'Click the map…' : '+ Add'; canvas.classList.toggle('placing', placing); if (placing && innerWidth <= 820) setSheet(false); }
  addBtn.addEventListener('click', () => setPlacing(!placing));
  addBtn.hidden = !canWrite;
  function placeAt(sx, sy) {
    const m = pick(sx, sy); if (!m) { note('Zoom to the flat map to place a location.'); return; }
    const id = 'l' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);
    const kind = T.elev(m[0], m[1]) < 20 ? 'Landmark' : 'Town', a = T.toAz(m[0], m[1]);
    const L = { id, name: 'New ' + kind.toLowerCase(), kind, ax: Math.round(a[0] * 100) / 100, ay: Math.round(a[1] * 100) / 100 };
    LOCS.set(id, L); upsertPin(L); persistLoc(id); setPlacing(false);
    if (innerWidth <= 820) setSheet(true);
    const p = PINS.get(id); if (p) setTimeout(() => { const n = p.row.querySelector('.nm'); n.scrollIntoView({ block: 'nearest' }); n.focus({ preventScroll: true }); n.select(); }, 80);
  }
  function startLocations() {
    if (!canWrite) note('View only: the map’s editors place and name locations.');
    if (!db) { applyAll(new Map(Object.entries(localGet('artheria-locations', {})))); return; }
    applyAll(new Map());
    let first = true; const timer = setTimeout(() => { if (first) note('Saved locations can’t be reached yet.'); }, 10000);
    db.collection('locations').onSnapshot((snap) => {
      if (!snap.metadata.fromCache && first) { first = false; clearTimeout(timer); if (noteEl.textContent.startsWith('Saved locations can')) note(''); }
      applyAll(new Map(snap.docs.filter((d) => d.exists).map((d) => [d.id, d.data()])));
    }, () => { clearTimeout(timer); note('Saved locations can’t be reached right now.'); });
  }

