// The world: an Azgaar Fantasy Map Generator export, boiled down to what this page draws,
// then cut into contour bands. World.fromAzgaar() is the importer; World.build() makes the model.
const World = (() => {
  const WORLD_B64 = '__WORLD__';    // the built-in map: World.fromAzgaar(export) as zlib'd JSON
  const TARGET_AREA = 1.85e6;       // map area in CSS px (about 4x the old 660 square)
  const CELL = 2;

  // ---- import ---------------------------------------------------------------
  function fromAzgaar(j) {
    if (!j || !j.pack || !Array.isArray(j.pack.cells) || !j.info) throw new Error('That file is not an Azgaar full JSON export.');
    const P = j.pack, C = P.cells, AW = +j.info.width, AH = +j.info.height;
    // crop to the land, with a margin of sea
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const c of C) if (c.h >= 20) { x0 = Math.min(x0, c.p[0]); y0 = Math.min(y0, c.p[1]); x1 = Math.max(x1, c.p[0]); y1 = Math.max(y1, c.p[1]); }
    if (x0 > x1) throw new Error('This map has no land.');
    const pad = 0.04 * Math.max(x1 - x0, y1 - y0);
    x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(AW, x1 + pad); y1 = Math.min(AH, y1 + pad);
    const S = Math.sqrt(TARGET_AREA / ((x1 - x0) * (y1 - y0)));
    const W = Math.round((x1 - x0) * S / CELL) * CELL, H = Math.round((y1 - y0) * S / CELL) * CELL;
    const VX = P.vertices || [], GC = (j.grid && Array.isArray(j.grid.cells)) ? j.grid.cells : [];
    const tx = (x) => Math.round((x - x0) * S * 10) / 10, ty = (y) => Math.round((y - y0) * S * 10) / 10;
    const col = (c) => (typeof c === 'string' && /^#[0-9a-f]{3,8}$/i.test(c) ? c : '#999999');
    const zoneOf = new Map(); (P.zones || []).forEach((z, k) => (z.cells || []).forEach((ci) => zoneOf.set(ci, k)));
    const mc = j.mapCoordinates || { latN: 60, latS: -60, lonW: -90, lonE: 90 };
    const lon = (x) => mc.lonW + x / AW * (mc.lonE - mc.lonW), lat = (y) => mc.latN - y / AH * (mc.latN - mc.latS);
    const s = j.settings || {};
    return {
      v: 2, source: String(j.info.mapName || ''), W, H, X0: x0, Y0: y0, S, AW, AH,
      mi: (+s.distanceScale || 1) / S, unit: s.distanceUnit || 'mi', hexp: +s.heightExponent || 2,
      geo: { lonW: lon(x0), lonE: lon(x1), latN: lat(y0), latS: lat(y1) },
      cells: {
        x: C.map((c) => Math.round((c.p[0] - x0) * S * 10)), y: C.map((c) => Math.round((c.p[1] - y0) * S * 10)),
        h: C.map((c) => c.h | 0), b: C.map((c) => c.biome | 0), s: C.map((c) => c.state | 0), p: C.map((c) => c.province | 0),
        c: C.map((c) => c.culture | 0), r: C.map((c) => c.religion | 0), z: C.map((c, i) => (zoneOf.has(i) ? zoneOf.get(i) : -1)),
        n: C.map((c) => c.c || []), bu: C.map((c) => c.burg | 0), v: C.map((c) => c.v || []),
        tp: C.map((c) => { const g = GC[c.g]; return g && Number.isFinite(+g.temp) ? +g.temp : 15; }), pr: C.map((c) => { const g = GC[c.g]; return g && Number.isFinite(+g.prec) ? +g.prec : 20; })
      },
      verts: VX.map((v) => (v && v.p ? [Math.round((v.p[0] - x0) * S * 10), Math.round((v.p[1] - y0) * S * 10)] : [0, 0])),
      biomes: (P.biomes || []).map((b) => [String(b.name), col(b.color)]),
      states: (P.states || []).map((x) => (x && typeof x === 'object' ? [String(x.name || ''), col(x.color), String(x.fullName || x.name || ''), x.capital | 0, String(x.form || ''), String(x.type || ''), (Array.isArray(x.diplomacy) ? x.diplomacy : []).map(String), Math.round((+x.urban || 0) * 10) / 10, Math.round((+x.rural || 0) * 10) / 10, x.culture | 0, (x.neighbors || []).map((n) => n | 0), String(x.formName || '')] : ['', '#999999', '', 0, '', '', [], 0, 0, 0, [], ''])),
      events: (P.events || []).filter((e) => e && typeof e === 'object').map((e) => [String(e.type || ''), String(e.name || ''), e.start != null ? +e.start : null, e.end != null ? +e.end : null, (e.attackers || []).map((n) => n | 0), (e.defenders || []).map((n) => n | 0)]),
      military: (P.states || []).filter((x) => x && Array.isArray(x.military)).flatMap((x) => x.military.filter((m) => m && Number.isFinite(m.x)).map((m) => { const u = m.u || {}, tot = Object.values(u).reduce((a, b) => a + (+b || 0), 0); return [x.i | 0, String(m.name || ''), tx(m.x), ty(m.y), Math.round(tot * 1000), Object.fromEntries(Object.entries(u).map(([k, v]) => [k, Math.round((+v || 0) * 1000)])), m.n ? 1 : 0, String(m.note || '').slice(0, 300)]; })),
      calendar: (() => { const c = (((s.options || {}).map || {}).lore || {}).calendar || {}; return { year: +c.year || 0, era: String(c.era || ''), short: String(c.eraShort || '') }; })(),
      names: (() => { const out = {}; for (const c of P.cultures || []) { const nb = (j.nameBases || []).find((b) => b && (b.id === c.base || b.i === c.base)); if (!nb || out[c.base]) continue; const pk = (o) => (o && Array.isArray(o.names) ? o.names.slice(0, 80).map(String) : []); out[c.base] = [pk(nb.people && nb.people.male), pk(nb.people && nb.people.female), pk(nb.places).slice(0, 60)]; } return out; })(),
      provinces: (P.provinces || []).map((x) => (x && typeof x === 'object' ? [String(x.name || ''), col(x.color), String(x.fullName || x.name || '')] : ['', '#999999', ''])),
      cultures: (P.cultures || []).map((x) => [String(x.name || ''), col(x.color), String(x.base == null ? '' : x.base)]),
      religions: (P.religions || []).map((x) => [String(x.name || ''), col(x.color), String(x.deity || '')]),
      zones: (P.zones || []).map((z) => [String(z.name || ''), String(z.type || ''), String(z.note || '').slice(0, 400)]),
      burgs: (P.burgs || []).filter((b) => b && typeof b === 'object' && b.name && !b.removed).map((b) => {
        const c = C[b.cell] || {}, river = c.r ? 1 : 0, farms = (river ? [1, 2, 3, 4, 5, 6, 7, 8] : [5, 6, 7, 8]).includes(c.biome) ? 1 : 0;
        const flags = (b.citadel ? 1 : 0) | (b.walls ? 2 : 0) | (b.plaza ? 4 : 0) | (b.temple ? 8 : 0) | (b.shanty ? 16 : 0) | (river ? 32 : 0) | (farms ? 64 : 0);
        return [b.i, String(b.name), tx(b.x), ty(b.y), b.state | 0, b.capital | 0, Math.round((+b.population || 0) * 1000) / 1000, b.port | 0, b.cell | 0, String(b.MFCG || (String(j.info.seed || '') + String(b.i).padStart(4, '0'))), flags, b.culture | 0, String(b.type || '')];
      }),
      town: { popRate: +s.populationRate || 1000, urbanization: +s.urbanization || 1, urbanDensity: +s.urbanDensity || 10 },
      markers: (P.markers || []).filter((m) => m && Number.isFinite(m.x)).map((m) => [String(m.icon || ''), String(m.type || ''), String(m.name || ''), tx(m.x), ty(m.y), String(m.note || '').slice(0, 400)]),
      rivers: (P.rivers || []).map((r) => [String(r.name || ''), String(r.type || ''), +r.discharge || 0, (r.cells || []).filter((ci) => C[ci]).map((ci) => [tx(C[ci].p[0]), ty(C[ci].p[1])])]),
      routes: (P.routes || []).filter((r) => Array.isArray(r.points)).map((r) => [String(r.group || ''), r.points.map((p) => [tx(p[0]), ty(p[1]), p[2] | 0])]),
      journeys: (P.journeys || []).map((jr) => [String(jr.name || ''), String(jr.type || ''), (jr.segments || []).map((sg) => [String(sg.name || ''), String(sg.transport || ''), (sg.points || []).map((p) => [tx(p[0]), ty(p[1])])])])
    };
  }

  async function decode(b64) {
    const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const txt = await new Response(new Blob([bin]).stream().pipeThrough(new DecompressionStream('deflate'))).text();
    return JSON.parse(txt);
  }
  const builtIn = () => decode(WORLD_B64);

  // ---- the model -------------------------------------------------------------
  function build(D) {
    const MAPW = D.W, MAPH = D.H, NX = MAPW / CELL, NY = MAPH / CELL, W = NX + 1, H = NY + 1;
    const BASE = 20, STEP = 6.5, BANDS = 12;              // Azgaar height units: 20 is the coast, 100 the top
    const n = D.cells.h.length, cx = new Float32Array(n), cy = new Float32Array(n);
    for (let i = 0; i < n; i++) { cx[i] = D.cells.x[i] / 10; cy[i] = D.cells.y[i] / 10; }
    // nearest cell centre (Azgaar cells are the Voronoi cells of these points)
    const BS = 24, BW = Math.ceil(MAPW / BS) + 1, BH = Math.ceil(MAPH / BS) + 1, buckets = Array.from({ length: BW * BH }, () => []);
    const bk = (x, y) => Math.max(0, Math.min(BH - 1, Math.floor(y / BS))) * BW + Math.max(0, Math.min(BW - 1, Math.floor(x / BS)));
    for (let i = 0; i < n; i++) buckets[bk(cx[i], cy[i])].push(i);
    function nearest(x, y) {
      const bx = Math.max(0, Math.min(BW - 1, Math.floor(x / BS))), by = Math.max(0, Math.min(BH - 1, Math.floor(y / BS)));
      let best = -1, bd = Infinity;
      for (let r = 0; r < Math.max(BW, BH); r++) {
        for (let j = by - r; j <= by + r; j++) {
          if (j < 0 || j >= BH) continue;
          for (let i = bx - r; i <= bx + r; i++) {
            if (i < 0 || i >= BW || (Math.abs(i - bx) !== r && Math.abs(j - by) !== r)) continue;
            for (const k of buckets[j * BW + i]) { const d = (cx[k] - x) ** 2 + (cy[k] - y) ** 2; if (d < bd) { bd = d; best = k; } }
          }
        }
        if (best >= 0 && (r * BS) ** 2 > bd) break;
      }
      return best;
    }
    // height grid: each node takes its cell's height, then a soft blur rounds the Voronoi corners
    let grid = new Float32Array(W * H);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) grid[j * W + i] = D.cells.h[nearest(i * CELL, j * CELL)];
    {
      const sg = 3.3, R = 10, k = []; let ks = 0; for (let t = -R; t <= R; t++) { const v = Math.exp(-t * t / (2 * sg * sg)); k.push(v); ks += v; }
      const tmp = new Float32Array(W * H);
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { let s = 0; for (let t = -R; t <= R; t++) s += k[t + R] * grid[j * W + Math.max(0, Math.min(W - 1, i + t))]; tmp[j * W + i] = s / ks; }
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { let s = 0; for (let t = -R; t <= R; t++) s += k[t + R] * tmp[Math.max(0, Math.min(H - 1, j + t)) * W + i]; grid[j * W + i] = s / ks; }
    }
    let hMin = 1e9, hMax = -1e9; for (const v of grid) { if (v < hMin) hMin = v; if (v > hMax) hMax = v; }
    const gridAt = (i, j) => grid[j * W + i];
    function elev(x, y) {
      const gx = Math.max(0, Math.min(NX - 1e-4, x / CELL)), gy = Math.max(0, Math.min(NY - 1e-4, y / CELL));
      const i = Math.floor(gx), j = Math.floor(gy), fx = gx - i, fy = gy - j;
      const a = gridAt(i, j), b = gridAt(i + 1, j), c = gridAt(i, j + 1), d = gridAt(i + 1, j + 1);
      return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
    }
    const feet = (h) => (h >= 20 ? Math.pow(h - 18, D.hexp) * 3.281 : 0);
    const fmt = (m) => { const s = String(Math.round(m)); return s.length > 3 ? s.slice(0, -3) + ' ' + s.slice(-3) : s; };
    const fmtFt = (h) => fmt(Math.round(feet(h) / 100) * 100) + ' ft';

    let top = 0; for (let k = 1; k < grid.length; k++) if (grid[k] > grid[top]) top = k;
    const sx = (top % W) * CELL, sy = Math.floor(top / W) * CELL;
    const g = D.geo, toRad = Math.PI / 180;
    const lonlat = (x, y) => [(g.lonW + x / MAPW * (g.lonE - g.lonW)) * toRad, (g.latN - y / MAPH * (g.latN - g.latS)) * toRad];
    const fromLL = (lon, lat) => [((lon / toRad) - g.lonW) / (g.lonE - g.lonW) * MAPW, (g.latN - lat / toRad) / (g.latN - g.latS) * MAPH];
    return {
      D, MAPW, MAPH, W, H, NX, NY, CELL, BASE, STEP, TOP: hMax, grid, summit: { x: sx, y: sy },
      elev, feet, fmt, fmtFt, nearest, cx, cy, lonlat, fromLL,
      toAz: (x, y) => [x / D.S + D.X0, y / D.S + D.Y0], fromAz: (ax, ay) => [(ax - D.X0) * D.S, (ay - D.Y0) * D.S]
    };
  }
  return { fromAzgaar, decode, builtIn, build };
})();
if (typeof module !== 'undefined') module.exports = World;
module.exports = World;
