  // ---------------------------------------------------------------- colours and layers
  const ELEV = [[226, 208, 160], [200, 204, 142], [178, 194, 124], [138, 166, 102], [112, 146, 90], [164, 162, 106], [172, 152, 110], [158, 138, 112], [166, 156, 144], [194, 190, 182], [226, 224, 216], [244, 243, 236]];
  const PARCH = [239, 227, 198];
  const mute = (rgb, k) => rgb.map((v, i) => Math.round(v * (1 - k) + PARCH[i] * k));
  const elevRGB = (i) => ELEV[clamp(i, 1, 12) - 1].map((v, k) => Math.round(v * 0.8 + PARCH[k] * 0.2));
  const MODES = {
    biomes: { key: 'b', list: () => D.biomes, mute: 0.28, borders: false },
    states: { key: 's', list: () => D.states, mute: 0.42, borders: true, names: 'state' },
    provinces: { key: 'p', list: () => D.provinces, mute: 0.45, borders: true, names: 'province' },
    cultures: { key: 'c', list: () => D.cultures, mute: 0.42, borders: true, names: 'culture' },
    religions: { key: 'r', list: () => D.religions, mute: 0.42, borders: true, names: 'religion' },
    diplomacy: { key: 's', list: () => D.states, mute: 0.3, borders: true, names: 'state', dip: true }
  };
  let mode = 'biomes';
  const LAYERS = { rivers: true, roads: true, towns: true, markers: true, grid: false, terrace: false, armies: false, trees: true };

  // cell outlines (Azgaar's Voronoi cells) and the edges between them, for crisp fills and borders at any zoom
  const V = D.verts.map((v) => [v[0] / 10, v[1] / 10]);
  const cellPath = D.cells.v.map((vs) => { const p = new Path2D(); vs.forEach((k, i) => { const q = V[k] || [0, 0]; i ? p.lineTo(q[0], q[1]) : p.moveTo(q[0], q[1]); }); p.closePath(); return p; });
  const edges = []; {
    const seen = new Map();
    D.cells.v.forEach((vs, c) => { for (let i = 0; i < vs.length; i++) { const a = vs[i], b = vs[(i + 1) % vs.length], k = a < b ? a + ',' + b : b + ',' + a; if (seen.has(k)) edges.push([a, b, seen.get(k), c]); else seen.set(k, c); } });
  }
  const fillCache = {}, borderCache = {};
  function modeFills(m) {
    if (fillCache[m]) return fillCache[m];
    const M = MODES[m], list = M.list(), vals = D.cells[M.key], by = new Map();
    for (let c = 0; c < vals.length; c++) {
      if (D.cells.h[c] < 20) continue;
      const v = vals[c] || 0, rgb = v === 0 && M.borders ? [228, 218, 192] : mute(hex2rgb(list[v] ? list[v][1] : '#999'), M.mute), key = 'rgb(' + rgb + ')';
      if (!by.has(key)) by.set(key, new Path2D()); by.get(key).addPath(cellPath[c]);
    }
    return (fillCache[m] = [...by]);
  }
  function modeBorders(m) {
    if (borderCache[m]) return borderCache[m];
    const vals = D.cells[MODES[m].key], p = new Path2D();
    for (const [a, b, c1, c2] of edges) if (D.cells.h[c1] >= 20 && D.cells.h[c2] >= 20 && vals[c1] !== vals[c2]) { p.moveTo(V[a][0], V[a][1]); p.lineTo(V[b][0], V[b][1]); }
    return (borderCache[m] = p);
  }
  const riverW = (q) => clamp(0.5 + Math.log10(1 + q) * 0.42, 0.5, 2.8);
  const polyPath = (pts, p) => { p = p || new Path2D(); if (pts.length < 2) return p; p.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1]; p.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); } const l = pts[pts.length - 1]; p.lineTo(l[0], l[1]); return p; };
  const riverPaths = new Map(); for (const r of D.rivers) { const w = Math.round(riverW(r[2]) * 2) / 2; riverPaths.set(w, polyPath(r[3], riverPaths.get(w))); }
  const roadPath = new Path2D(), trailPath = new Path2D(), seaPath = new Path2D();
  for (const r of D.routes) polyPath(r[1], r[0] === 'roads' ? roadPath : r[0] === 'searoutes' ? seaPath : trailPath);
  let RT = [];                              // the planned route, map px

  // paint a window of the map into a canvas; s = canvas px per map px
  // ---- trees: scattered from each cell's biome, the same every time; drawn as map symbols up close and in 3D on the close-up tile
  // kind: 0 broadleaf, 1 conifer, 2 tropical, 3 shrub; density per biome
  const TREE_B = { 3: [0.07, 3], 4: [0.05, 0], 5: [0.6, 2], 6: [0.85, 0], 7: [0.95, 2], 8: [0.9, 1], 9: [0.85, 1], 10: [0.05, 3], 12: [0.3, 3], 2: [0.02, 3], 1: [0.01, 3] };
  const TREES = (() => {
    const step = 2.6, xs = [], ys = [], ks = [], ss = [], burgCell = new Set(D.burgs.map((b) => b[8]));
    let a = 0x9e3779b9; const rr = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    for (let y = step / 2; y < MAPH; y += step) for (let x = step / 2; x < MAPW; x += step) {
      const px = x + (rr() - 0.5) * step, py = y + (rr() - 0.5) * step, c = T.nearest(px, py), r = rr(), r2 = rr();
      if (c < 0 || D.cells.h[c] < 20 || burgCell.has(c)) continue;
      const tb = TREE_B[D.cells.b[c]]; if (!tb) continue;
      const clump = 0.55 + 0.9 * (Math.sin(px * 0.21 + Math.sin(py * 0.13) * 2) * Math.sin(py * 0.19 + px * 0.07) * 0.5 + 0.5);   // groves and clearings
      if (r > tb[0] * clump) continue;
      let k = tb[1]; if (k === 0 && D.cells.h[c] > 55) k = 1;                                                              // conifers up the mountains
      if (D.cells.h[c] > 75 && r2 < 0.6) continue;                                                                         // the tree line
      xs.push(px); ys.push(py); ks.push(k); ss.push(0.75 + r2 * 0.5);
    }
    const n = xs.length, X = Float32Array.from(xs), Y = Float32Array.from(ys), K = Uint8Array.from(ks), S = Float32Array.from(ss);
    const BS = 32, bw = Math.ceil(MAPW / BS), bh = Math.ceil(MAPH / BS), cnt = new Uint32Array(bw * bh + 1);
    for (let i = 0; i < n; i++) cnt[Math.min(bh - 1, Math.floor(Y[i] / BS)) * bw + Math.min(bw - 1, Math.floor(X[i] / BS)) + 1]++;
    for (let i = 1; i <= bw * bh; i++) cnt[i] += cnt[i - 1];
    const order = new Uint32Array(n), fill = cnt.slice(0, bw * bh);
    for (let i = 0; i < n; i++) order[fill[Math.min(bh - 1, Math.floor(Y[i] / BS)) * bw + Math.min(bw - 1, Math.floor(X[i] / BS))]++] = i;
    const each = (x0, y0, x1, y1, fn) => { for (let j = Math.max(0, Math.floor(y0 / BS)); j <= Math.min(bh - 1, Math.floor(y1 / BS)); j++) for (let i = Math.max(0, Math.floor(x0 / BS)); i <= Math.min(bw - 1, Math.floor(x1 / BS)); i++) { const b0 = j * bw + i; for (let q = cnt[b0]; q < cnt[b0 + 1]; q++) { const t = order[q]; if (X[t] >= x0 && X[t] <= x1 && Y[t] >= y0 && Y[t] <= y1) fn(t); } } };
    return { n, X, Y, K, S, each };
  })();
  const TREE_COL = [['#5f8a3e', '#3e5e2a'], ['#3f6a3a', '#2a4728'], ['#6c9a35', '#456a22'], ['#8c8f55', '#5f6238']];
  let treeSyms = false;                     // only on the zoomed-in window, and not where 3D trees stand
  function paintTrees(cx, s, x0, y0, x1, y1) {
    if (!LAYERS.trees || !treeSyms || s < 1.4) return;
    const fade = clamp((s - 1.4) / 0.8, 0, 1), sz = clamp(2.4 / s, 0.5, 1.0);       // symbol size in map px: about 2-6 screen texels
    cx.save(); cx.globalAlpha = 0.85 * fade; cx.setLineDash([]); cx.lineWidth = Math.max(0.12, 0.6 / s);
    const L = []; TREES.each(x0 - 2, y0 - 2, x1 + 2, y1 + 2, (t) => L.push(t)); L.sort((p, q) => TREES.Y[p] - TREES.Y[q]);
    for (const t of L) {
      const x = TREES.X[t], y = TREES.Y[t], k = TREES.K[t], r = sz * TREES.S[t], [f, o] = TREE_COL[k];
      cx.fillStyle = f; cx.strokeStyle = o; cx.beginPath();
      if (k === 1) { cx.moveTo(x, y - r * 1.9); cx.lineTo(x + r * 0.8, y + r * 0.2); cx.lineTo(x - r * 0.8, y + r * 0.2); cx.closePath(); }
      else if (k === 3) cx.arc(x, y, r * 0.55, 0, 7);
      else { cx.arc(x, y - r * 0.55, r * (k === 2 ? 0.75 : 0.85), 0, 7); }
      cx.fill(); cx.stroke();
      if (k !== 3) { cx.beginPath(); cx.moveTo(x, y + r * 0.2); cx.lineTo(x, y + r * 0.55); cx.strokeStyle = '#5a4630'; cx.stroke(); }
    }
    cx.restore();
  }
  function paint(cv, x0, y0, x1, y1) {
    const cx = cv.getContext('2d'), s = cv.width / (x1 - x0);
    cx.setTransform(1, 0, 0, 1, 0, 0); cx.clearRect(0, 0, cv.width, cv.height);
    cx.setTransform(s, 0, 0, s, -x0 * s, -y0 * s);
    cx.lineJoin = 'round'; cx.lineCap = 'round';
    if (mode !== 'elevation') {
      for (const [col, p] of (mode === 'diplomacy' ? dipFills() : modeFills(mode))) { cx.fillStyle = col; cx.fill(p); cx.strokeStyle = col; cx.lineWidth = 1.2 / s; cx.stroke(p); }
      if (MODES[mode].borders) { cx.strokeStyle = 'rgba(70,45,25,.62)'; cx.lineWidth = Math.max(0.5, 1.5 / s); cx.stroke(modeBorders(mode)); }
    }
    paintTrees(cx, s, x0, y0, x1, y1);
    if (LAYERS.roads) {
      cx.setLineDash([3, 4]); cx.strokeStyle = 'rgba(40,52,64,.45)'; cx.lineWidth = Math.max(0.35, 1 / s); cx.stroke(seaPath);
      cx.setLineDash([2.4, 2]); cx.strokeStyle = 'rgba(110,62,32,.6)'; cx.lineWidth = Math.max(0.3, 1 / s); cx.stroke(trailPath);
      cx.setLineDash([]); cx.strokeStyle = 'rgba(110,62,32,.8)'; cx.lineWidth = Math.max(0.5, 1.6 / s); cx.stroke(roadPath);
    }
    if (LAYERS.rivers) { cx.setLineDash([]); cx.strokeStyle = 'rgba(78,128,165,.95)'; for (const [w, p] of riverPaths) { cx.lineWidth = Math.max(w * 0.7, 1 / s); cx.stroke(p); } }
    warOverlay(cx, s);
    if (RT.length > 1) { cx.setLineDash([]); cx.strokeStyle = 'rgba(255,248,232,.9)'; cx.lineWidth = Math.max(2.6, 5 / s); cx.stroke(polyPath(RT)); cx.strokeStyle = '#a8322a'; cx.lineWidth = Math.max(1.4, 2.8 / s); cx.stroke(polyPath(RT)); }
  }

