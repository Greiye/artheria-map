  // ---------------------------------------------------------------- labels over the map
  const labelsEl = $('#labels');
  const glyph = (icon) => { const m = /^glyph-([0-9a-f-]+)$/i.exec(icon); if (!m) return '◆'; try { return String.fromCodePoint(...m[1].split('-').map((h) => parseInt(h, 16))); } catch (e) { return '◆'; } };
  const bigTowns = new Set(D.burgs.slice().sort((a, b) => b[6] - a[6]).slice(0, 80).map((b) => b[0]));
  const labels = [];
  for (const b of D.burgs) { const el = document.createElement('div'); el.className = 'lbl' + (b[5] ? ' cap' : ''); el.textContent = burgName(b[0]); el.style.display = 'none'; labelsEl.appendChild(el); labels.push({ el, x: b[2], y: b[3], tier: b[5] ? 0 : bigTowns.has(b[0]) ? 1 : 2, kind: 'town', id: b[0], shown: false }); }
  for (const m of D.markers) { const el = document.createElement('div'); el.className = 'lbl mk'; el.textContent = glyph(m[0]); el.style.display = 'none'; labelsEl.appendChild(el); labels.push({ el, x: m[3], y: m[4], tier: 1, kind: 'marker', shown: false }); }
  // region names in the parchment style, at a spot inside each region
  const REG = {};
  function regionsFor(key) {
    if (REG[key]) return REG[key];
    const C = D.cells, acc = new Map();
    for (let c = 0; c < C.h.length; c++) { if (C.h[c] < 20) continue; const v = C[key][c]; if (!v) continue; let a = acc.get(v); if (!a) acc.set(v, (a = { n: 0, x: 0, y: 0, cells: [] })); a.n++; a.x += T.cx[c]; a.y += T.cy[c]; a.cells.push(c); }
    const out = [];
    for (const [v, a] of acc) { if (a.n < 6) continue; const mx = a.x / a.n, my = a.y / a.n; let best = a.cells[0], bd = Infinity; for (const c of a.cells) { const d = (T.cx[c] - mx) ** 2 + (T.cy[c] - my) ** 2; if (d < bd) { bd = d; best = c; } } const e = document.createElement('div'); e.className = 'rlbl'; e.style.display = 'none'; e.style.fontSize = clamp(10 + Math.sqrt(a.n) * 0.9, 11, 30).toFixed(1) + 'px'; labelsEl.insertBefore(e, labelsEl.firstChild); out.push({ v, x: T.cx[best], y: T.cy[best], n: a.n, el: e, shown: false }); }
    return (REG[key] = out);
  }
  const regKey = () => ({ states: 's', provinces: 'p', cultures: 'c', religions: 'r' }[mode] || 's');
  const regName = (key, v) => key === 's' ? stateName(v) : key === 'p' ? provinceName(v) : key === 'c' ? cultureName(v) : religionName(v);
  let lastRegKey = null;
  function placeRegions(t, zoom) {
    const key = regKey();
    if (lastRegKey && lastRegKey !== key) for (const r of REG[lastRegKey]) { r.el.style.display = 'none'; r.shown = false; }
    lastRegKey = key;
    const list = regionsFor(key), lo = key === 'p' ? 0.12 : 0.28, hi = key === 'p' ? 0.75 : 2.4;
    for (const r of list) {
      let vis = false;
      if (LOOK.regions && zoom > lo && zoom < hi && (key !== 'p' || r.n > 25 || zoom < 0.4)) {
        const ll = T.lonlat(r.x, r.y), front = morphCPU(ll[0], ll[1], hnAt(r.x, r.y), P3);
        if (t < 0.5 || front > 0.25) { P3.project(cam); const sx = (P3.x * 0.5 + 0.5) * vw, sy = (-P3.y * 0.5 + 0.5) * vh; if (P3.z < 1 && sx > -200 && sy > -40 && sx < vw + 200 && sy < vh + 40) { vis = true; const nm2 = regName(key, r.v); if (r.el.textContent !== nm2) r.el.textContent = nm2; r.el.style.transform = `translate(${(sx - r.el.offsetWidth / 2).toFixed(1)}px,${(sy - r.el.offsetHeight / 2).toFixed(1)}px)`; } }
      }
      if (vis !== r.shown) { r.el.style.display = vis ? '' : 'none'; r.shown = vis; }
    }
  }
  const P3 = new THREE.Vector3();
  function placeLabels() {
    const t = uniforms.uT.value, zoom = view.d / dFit;
    placeRegions(t, zoom);
    for (const L of labels) {
      const want = (L.kind === 'town' ? LAYERS.towns && !PINS.has('b' + L.id) : L.kind === 'army' ? LAYERS.armies : LAYERS.markers) && (L.tier === 0 ? zoom < 2.6 : L.tier === 1 ? zoom < 0.55 : zoom < 0.16);
      let vis = false;
      if (want) {
        const ll = T.lonlat(L.x, L.y), front = morphCPU(ll[0], ll[1], hnAt(L.x, L.y), P3);
        if (t < 0.5 || front > 0.15) {
          P3.project(cam); const sx = (P3.x * 0.5 + 0.5) * vw, sy = (-P3.y * 0.5 + 0.5) * vh;
          if (P3.z < 1 && sx > -80 && sy > -30 && sx < vw + 20 && sy < vh + 20) { vis = true; L.el.style.transform = L.kind === 'marker' ? `translate(${(sx - 7).toFixed(1)}px,${(sy - 9).toFixed(1)}px)` : `translate(${(sx - 3).toFixed(1)}px,${(sy - 6).toFixed(1)}px)`; }
        }
      }
      if (vis !== L.shown) { L.el.style.display = vis ? '' : 'none'; L.shown = vis; }
    }
    const mini = zoom > 0.8;
    for (const p of pinList()) {
      if (p.turn) p.turn();
      if (p.mini !== mini) { p.el.classList.toggle('mini', mini); p.mini = mini; }
      const ll = T.lonlat(p.x, p.y), front = morphCPU(ll[0], ll[1], hnAt(p.x, p.y), P3);
      let vis = t < 0.6 && (t < 0.5 || front > 0.15);
      if (vis) { P3.project(cam); const sx = (P3.x * 0.5 + 0.5) * vw, sy = (-P3.y * 0.5 + 0.5) * vh; vis = P3.z < 1 && sx > -100 && sy > -40 && sx < vw + 100 && sy < vh + 60; if (vis) p.el.style.transform = `translate(${(sx - p.el.offsetWidth / 2).toFixed(1)}px,${(sy - p.el.offsetHeight).toFixed(1)}px)`; }
      p.el.style.display = vis ? '' : 'none';
    }
    if (GAME) gameDeclutter();
  }

