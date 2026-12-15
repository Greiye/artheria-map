  // ---------------------------------------------------------------- town scenes: a street plan for any town, built from its seed
  // Deterministic: the same town always gets the same plan, so buildings marked as game locations stay put.
  const townEl = $('#town'), tsvg = $('#tsvg'), tside = $('#tside'), ttip = $('#ttip');
  const SITE_KINDS = ['Manor', 'Tannery', 'Tavern', 'Inn', 'Temple', 'Shrine', 'Town hall', 'Market', 'Guildhall', 'Smithy', 'Stables', 'Shop', 'Alchemist', 'Healer', 'Barracks', 'Keep', 'Gatehouse', 'Mill', 'Docks', 'Warehouse', 'Harbormaster', 'Den', 'House', 'Other'];
  const SITE_ICON = { Manor: '⚜', Tannery: '🧵', Tavern: '🍺', Inn: '🛏', Temple: '⛪', Shrine: '🕯', 'Town hall': '🏛', Market: '⚖', Guildhall: '📜', Smithy: '⚒', Stables: '🐎', Shop: '🧺', Alchemist: '⚗', Healer: '⚕', Barracks: '⚔', Keep: '🏰', Gatehouse: '🚪', Mill: '⚙', Docks: '⚓', Warehouse: '📦', Harbormaster: '⚓', Den: '🗡', House: '🏠', Other: '✦' };
  const SITE_COL = { Manor: '#ead39a', Tannery: '#b9a08a', Tavern: '#d9a35b', Inn: '#d9a35b', Temple: '#c9b6e0', Shrine: '#c9b6e0', 'Town hall': '#e3c46f', Market: '#e3c46f', Guildhall: '#e3c46f', Smithy: '#b9a08a', Stables: '#c7b07c', Shop: '#cfd59a', Alchemist: '#9fd0b8', Healer: '#a9d3e0', Barracks: '#d59c8e', Keep: '#d59c8e', Gatehouse: '#b0a091', Mill: '#a9c4d8', Docks: '#a9c4d8', Warehouse: '#c5b48e', Harbormaster: '#a9c4d8', Den: '#a99aa9', House: '#e6d3ab', Other: '#e6d3ab' };
  const ADJ = ['Gilded', 'Drunken', 'Prancing', 'Sleeping', 'Rusty', 'Laughing', 'Golden', 'Silver', 'Crooked', 'Wandering', 'Salty', 'Red', 'Black', 'Merry', 'Howling', 'Wise', 'Brazen', 'Lucky', 'Hungry', 'Quiet'];
  const NOUN = ['Boar', 'Pony', 'Dragon', 'Griffin', 'Anchor', 'Lantern', 'Goose', 'Stag', 'Kettle', 'Crown', 'Barrel', 'Owl', 'Mermaid', 'Hound', 'Sparrow', 'Tankard', 'Wyvern', 'Oak', 'Bell', 'Fox'];
  const SURN = ['Ashby', 'Brann', 'Corvel', 'Dunmore', 'Ellery', 'Farrow', 'Galt', 'Holloway', 'Ives', 'Jessop', 'Kett', 'Lark', 'Marsh', 'Nyle', 'Orrin', 'Pell', 'Quill', 'Rook', 'Stave', 'Tamsin', 'Underhill', 'Vane', 'Wren', 'Yarrow'];
  function rng(str) { let h = 1779033703 ^ str.length; for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); } let a = h >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const segDist = (px, py, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy; let t = l ? ((px - ax) * dx + (py - ay) * dy) / l : 0; t = clamp(t, 0, 1); return Math.hypot(px - ax - dx * t, py - ay - dy * t); };
  const rectPts = (cx, cy, a, w, d) => { const c = Math.cos(a), s = Math.sin(a), hw = w / 2, hd = d / 2; return [[cx - c * hw - s * hd, cy - s * hw + c * hd], [cx + c * hw - s * hd, cy + s * hw + c * hd], [cx + c * hw + s * hd, cy + s * hw - c * hd], [cx - c * hw + s * hd, cy - s * hw - c * hd]]; };
  function satOverlap(A, B) {
    for (const P of [A, B]) for (let i = 0; i < 4; i++) {
      const p = P[i], q = P[(i + 1) % 4], nx = q[1] - p[1], ny = p[0] - q[0];
      let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
      for (const v of A) { const d = v[0] * nx + v[1] * ny; a0 = Math.min(a0, d); a1 = Math.max(a1, d); }
      for (const v of B) { const d = v[0] * nx + v[1] * ny; b0 = Math.min(b0, d); b1 = Math.max(b1, d); }
      if (a1 < b0 || b1 < a0) return false;
    }
    return true;
  }
  function genTown(b) {
    const F = townFacts(b), f = b[10] | 0, rnd = rng(String(b[9]) + ':' + b[0]);
    const R = (a, z) => a + (z - a) * rnd(), pickR = (arr) => arr[Math.floor(rnd() * arr.length)];
    const people = Math.max(200, F.population), walls = !!(f & 2), citadel = !!(f & 1), plazaOn = !!(f & 4) || !!b[5] || people > 4000;
    const templeOn = !!(f & 8) || !!b[5] || people > 6000, shanty = !!(f & 16), river = !!(f & 32), port = !!b[7], farms = !!(f & 64) || !walls;
    const Rt = 60 + Math.sqrt(people) * 2.0, V = Rt * 3.0;
    const G = { Rt, V, people, sea: null, shore: null, river: null, rw: 0, streets: [], wall: [], towers: [], gates: [], cit: null, keep: null, plaza: null, bl: [], fields: [], piers: [], name: F.name };
    // the sea, if it is a port: a wavy shore across one side
    let sN = null, sD = 0;
    if (port) {
      const a = R(0, Math.PI * 2); sN = [Math.cos(a), Math.sin(a)]; sD = Rt * R(0.5, 0.75);
      const px = -sN[1], py = sN[0], ph = R(0, 6), shore = [];
      for (let t = -V; t <= V; t += 8) { const o = Math.sin(t / Rt * 3 + ph) * Rt * 0.05 + Math.sin(t / Rt * 9 + ph * 2) * 3; shore.push([sN[0] * (sD + o) + px * t, sN[1] * (sD + o) + py * t]); }
      G.shore = shore; G.sea = [...shore, [shore[shore.length - 1][0] + sN[0] * V * 2, shore[shore.length - 1][1] + sN[1] * V * 2], [shore[0][0] + sN[0] * V * 2, shore[0][1] + sN[1] * V * 2]];
    }
    const seaM = Rt * 0.05 + 6, inSea = (x, y) => !!sN && x * sN[0] + y * sN[1] > sD - seaM;
    // a river through town, running into the sea when there is one
    let rpts = null;
    if (river) {
      const a = sN ? Math.atan2(sN[1], sN[0]) + R(-0.5, 0.5) : R(0, Math.PI * 2), dx = Math.cos(a), dy = Math.sin(a), px = -dy, py = dx, off = R(-0.25, 0.25) * Rt, ph = R(0, 6);
      rpts = []; for (let t = -V; t <= V; t += 6) { const w = Math.sin(t / Rt * 2.2 + ph) * Rt * 0.18; const x = dx * t + px * (off + w), y = dy * t + py * (off + w); rpts.push([x, y]); if (inSea(x, y) && t > 0) break; }
      G.river = rpts; G.rw = 8 + Math.pow(people, 0.22);
    }
    const riverD = (x, y) => { if (!rpts) return Infinity; let m = Infinity; for (let i = 1; i < rpts.length; i++) m = Math.min(m, segDist(x, y, rpts[i - 1][0], rpts[i - 1][1], rpts[i][0], rpts[i][1])); return m; };
    // the square, nudged off the river
    let c0 = [0, 0];
    if (rpts && riverD(0, 0) < G.rw + 24) { for (let k = 0; k < 40 && riverD(c0[0], c0[1]) < G.rw + 26; k++) c0 = [c0[0] + R(-8, 8), c0[1] + R(-8, 8)]; }
    if (inSea(c0[0], c0[1])) c0 = [-sN[0] * Rt * 0.3, -sN[1] * Rt * 0.3];
    const pr = plazaOn ? 13 + Math.sqrt(people) * 0.13 : 8;
    G.plaza = []; { const n = 7; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + R(-0.2, 0.2), r = pr * R(0.85, 1.15); G.plaza.push([c0[0] + Math.cos(a) * r, c0[1] + Math.sin(a) * r]); } }
    const wallR = (a) => Rt * (1 + 0.05 * Math.sin(5 * a + 1.3) + 0.03 * Math.sin(9 * a + 0.4));
    // the street pattern: radial (most towns), a planned grid (Roman, Greek and eastern cultures, some great capitals) or a linear street village
    const cbase = String((D.cultures[b[11]] || [])[2] || ''), btype = String(b[12] || '');
    const layout = ((/roman|greek|latin|chinese|japanese|korean|egypt/i.test(cbase) && people > 1500) || (b[5] && people > 25000 && rnd() < 0.35)) ? 'grid'
      : (!walls && (people < 1300 || (/River|Naval|Lake/.test(btype) && people < 3500))) ? 'linear' : 'radial';
    G.layout = layout; G.cbase = cbase;
    const rAng = rpts ? Math.atan2(rpts[rpts.length - 1][1] - rpts[0][1], rpts[rpts.length - 1][0] - rpts[0][0]) : null;
    const nMain = layout === 'grid' ? 4 : layout === 'linear' ? 2 : clamp(Math.round(3 + Rt / 75 + rnd()), 3, 7);
    const a0 = layout === 'radial' ? R(0, Math.PI * 2) : rAng != null ? rAng + (layout === 'grid' ? Math.PI / 4 : 0) + R(-0.15, 0.15) : R(0, Math.PI * 2);
    const addStreet = (pts, w, kind) => { if (pts.length > 1) G.streets.push({ pts, w, kind }); };
    const gateCheck = (pts) => { if (!walls) return; for (let k = 1; k < pts.length; k++) { const r0 = Math.hypot(...pts[k - 1]), r1 = Math.hypot(...pts[k]), ga = Math.atan2(pts[k][1], pts[k][0]); if (r0 < wallR(ga) && r1 >= wallR(ga)) { G.gates.push([pts[k][0], pts[k][1], Math.atan2(pts[k][1] - pts[k - 1][1], pts[k][0] - pts[k - 1][0])]); break; } } };
    const ray = (a, wob, maxR) => { let x = c0[0] + Math.cos(a) * pr, y = c0[1] + Math.sin(a) * pr; const pts = [[x, y]]; for (let s = 0; s < 400; s++) { a += R(-wob, wob); x += Math.cos(a) * 9; y += Math.sin(a) * 9; if (inSea(x, y)) break; pts.push([x, y]); if (Math.hypot(x, y) > maxR) break; } return pts; };
    if (layout === 'grid') {
      // a planned town: two avenues crossing at the forum, then a regular grid clipped to the town's circle
      const S = clamp(20 + Rt * 0.045, 20, 34), E = Rt * 1.04, ux = Math.cos(a0), uy = Math.sin(a0), vx = -uy, vy = ux;
      for (let k = 0; k < 4; k++) { const pts = ray(a0 + k * Math.PI / 2, 0, Rt * 1.55); addStreet(pts, 7.5, 'main'); gateCheck(pts); }
      const N = Math.ceil(E / S);
      for (const [dx, dy, ox, oy] of [[ux, uy, vx, vy], [vx, vy, ux, uy]]) for (let i = -N; i <= N; i++) {
        if (!i) continue; const off = i * S + R(-1.5, 1.5); if (Math.abs(off) >= E) continue;
        const L = Math.sqrt(E * E - off * off); let cur = [];
        for (let t = -L; t <= L; t += 8) { const x = c0[0] * 0.4 + ox * off + dx * t, y = c0[1] * 0.4 + oy * off + dy * t; if (inSea(x, y) || riverD(x, y) < G.rw / 2 + 2 || Math.hypot(x - c0[0], y - c0[1]) < pr + 3) { addStreet(cur, 4.2, 'lane'); cur = []; } else cur.push([x, y]); }
        addStreet(cur, Math.abs(i) % 3 === 0 ? 5.2 : 4.2, Math.abs(i) % 3 === 0 ? 'ring' : 'lane');
      }
      G.plaza = rectPts(c0[0], c0[1], a0, pr * 1.8, pr * 1.8);
    } else if (layout === 'linear') {
      // a street village: one high street, back lanes behind the plots, cross lanes down to the fields
      for (const a of [a0, a0 + Math.PI]) { const pts = ray(a, 0.05, Rt * 1.6); addStreet(pts, 7, 'main'); }
      const ux = Math.cos(a0), uy = Math.sin(a0), vx = -uy, vy = ux, Lb = Rt * 1.05;
      for (const sd of [1, -1]) { const off = sd * Rt * R(0.32, 0.4); let cur = []; for (let t = -Lb; t <= Lb; t += 8) { const w = Math.sin(t / Rt * 2 + sd) * Rt * 0.05, x = c0[0] + vx * (off + w) + ux * t, y = c0[1] + vy * (off + w) + uy * t; if (inSea(x, y) || riverD(x, y) < G.rw / 2 + 2) { addStreet(cur, 3.4, 'lane'); cur = []; } else cur.push([x, y]); } addStreet(cur, 3.4, 'lane'); }
      for (let t = -Rt; t <= Rt; t += R(38, 56)) { if (Math.abs(t) < pr + 6) continue; for (const sd of [1, -1]) { const pts = []; for (let r = 5; r < Rt * R(0.42, 0.55); r += 7) { const x = c0[0] + ux * t + vx * r * sd, y = c0[1] + uy * t + vy * r * sd; if (inSea(x, y) || riverD(x, y) < G.rw / 2 + 2) break; pts.push([x, y]); } addStreet(pts, 3, 'lane'); } }
    } else {
      for (let i = 0; i < nMain; i++) { const pts = ray(a0 + i / nMain * Math.PI * 2 + R(-0.25, 0.25), 0.08, Rt * 1.55); addStreet(pts, 7, 'main'); gateCheck(pts); }
      const rings = Rt > 105 ? [0.48, 0.8] : [0.6];
      for (const rk of rings) {
        let cur = []; const ph = R(0, 6);
        for (let i = 0; i <= 96; i++) { const a = i / 96 * Math.PI * 2, r = Rt * rk * (1 + 0.07 * Math.sin(3 * a + ph)); const x = c0[0] * 0.5 + Math.cos(a) * r, y = c0[1] * 0.5 + Math.sin(a) * r; if (inSea(x, y)) { addStreet(cur, 5, 'ring'); cur = []; } else cur.push([x, y]); }
        addStreet(cur, 5, 'ring');
      }
      const nLane = Math.max(1, Math.round(Rt / 55));
      for (let i = 0; i < nMain; i++) for (let k = 0; k < nLane; k++) {
        let a = a0 + (i + (k + 1) / (nLane + 1)) / nMain * Math.PI * 2 + R(-0.1, 0.1), r = Rt * R(0.15, 0.4), pts = [];
        const r1 = Rt * R(0.75, 1.15);
        while (r < r1) { const x = c0[0] * 0.5 + Math.cos(a) * r, y = c0[1] * 0.5 + Math.sin(a) * r; if (inSea(x, y)) break; pts.push([x, y]); r += 8; a += R(-0.03, 0.03); }
        addStreet(pts, 3.6, 'lane');
      }
      // back alleys in the slums outside the walls
      if (walls && (shanty || people > 8000)) for (let k = 0; k < 6 + Rt / 20; k++) { let a = R(0, Math.PI * 2), r = wallR(a) + 6, pts = []; const r1 = r + Rt * R(0.2, 0.4); while (r < r1) { const x = Math.cos(a) * r, y = Math.sin(a) * r; if (inSea(x, y) || riverD(x, y) < G.rw / 2 + 2) break; pts.push([x, y]); r += 7; a += R(-0.08, 0.08); } addStreet(pts, 3, 'lane'); }
    }
    // walls and towers, broken where the sea is
    if (walls) {
      let cur = [];
      for (let i = 0; i <= 64; i++) { const a = i / 64 * Math.PI * 2, r = wallR(a), x = Math.cos(a) * r, y = Math.sin(a) * r; if (inSea(x, y) || riverD(x, y) < G.rw / 2) { if (cur.length > 1) G.wall.push(cur); cur = []; } else { cur.push([x, y]); if (i % 4 === 0) G.towers.push([x, y]); } }
      if (cur.length > 1) G.wall.push(cur);
    }
    // the citadel, in a quiet sector
    let cit = null;
    if (citadel) {
      for (let tries = 0; tries < 20 && !cit; tries++) {
        const a = a0 + (Math.floor(R(0, nMain)) + 0.5) / nMain * Math.PI * 2, r = Rt * 0.66, x = Math.cos(a) * r, y = Math.sin(a) * r, rc = 16 + Rt * 0.08;
        if (inSea(x, y) || riverD(x, y) < G.rw + rc) continue;
        cit = { x, y, r: rc, poly: [] }; for (let i = 0; i < 7; i++) { const b2 = i / 7 * Math.PI * 2 + 0.3; cit.poly.push([x + Math.cos(b2) * rc, y + Math.sin(b2) * rc]); }
      }
      G.cit = cit;
    }
    // street index for quick distance checks
    const segs = []; for (const s of G.streets) for (let i = 1; i < s.pts.length; i++) segs.push([s.pts[i - 1][0], s.pts[i - 1][1], s.pts[i][0], s.pts[i][1], s.w]);
    const CS = 24, sgrid = new Map(), key = (i, j) => i + ',' + j;
    for (let k = 0; k < segs.length; k++) { const s = segs[k]; for (let i = Math.floor(Math.min(s[0], s[2]) / CS) - 1; i <= Math.floor(Math.max(s[0], s[2]) / CS) + 1; i++) for (let j = Math.floor(Math.min(s[1], s[3]) / CS) - 1; j <= Math.floor(Math.max(s[1], s[3]) / CS) + 1; j++) { const q = key(i, j); if (!sgrid.has(q)) sgrid.set(q, []); sgrid.get(q).push(k); } }
    const streetClear = (P) => { for (const p of P) { const q = sgrid.get(key(Math.floor(p[0] / CS), Math.floor(p[1] / CS))); if (q) for (const k of q) { const s = segs[k]; if (segDist(p[0], p[1], s[0], s[1], s[2], s[3]) < s[4] / 2 + 0.8) return false; } } return true; };
    const bgrid = new Map();
    const free = (P) => {
      const cx = (P[0][0] + P[2][0]) / 2, cy = (P[0][1] + P[2][1]) / 2, i0 = Math.floor(cx / CS), j0 = Math.floor(cy / CS);
      for (let i = i0 - 1; i <= i0 + 1; i++) for (let j = j0 - 1; j <= j0 + 1; j++) { const q = bgrid.get(key(i, j)); if (q) for (const k of q) if (satOverlap(P, G.bl[k].P)) return false; }
      return true;
    };
    const place = (P, kind, name) => { const cx = (P[0][0] + P[2][0]) / 2, cy = (P[0][1] + P[2][1]) / 2, q = key(Math.floor(cx / CS), Math.floor(cy / CS)); if (!bgrid.has(q)) bgrid.set(q, []); bgrid.get(q).push(G.bl.length); G.bl.push({ P, x: cx, y: cy, kind: kind || 'House', name: name || '' }); return G.bl.length - 1; };
    const okSpot = (P, allowOut) => P.every((p) => !inSea(p[0], p[1]) && riverD(p[0], p[1]) > G.rw / 2 + 2.5 && Math.hypot(p[0] - c0[0], p[1] - c0[1]) > pr + 2 && (!cit || Math.hypot(p[0] - cit.x, p[1] - cit.y) > cit.r + 3)) && streetClear(P) && free(P);
    // the keep, the temple and the town hall get their places first
    if (cit) { G.keep = place(rectPts(cit.x, cit.y, R(0, 3), 14 + Rt * 0.03, 18 + Rt * 0.04), 'Keep', 'The Keep'); }
    const nearSquare = (w, d, kind, name) => { for (let k = 0; k < 40; k++) { const a = R(0, Math.PI * 2), r = pr + d / 2 + 3, P = rectPts(c0[0] + Math.cos(a) * r, c0[1] + Math.sin(a) * r, a + Math.PI / 2, w, d); if (okSpot(P)) return place(P, kind, name); } return -1; };
    const deity = (() => { const c = T.nearest(b[2], b[3]), r = D.cells.r[c]; return r && D.religions[r] ? (D.religions[r][2] || religionName(r)) : ''; })();
    if (templeOn) nearSquare(16, 26, 'Temple', deity ? 'Temple of ' + deity.split(',')[0] : 'The Temple');
    if (people > 1500) nearSquare(16, 18, 'Town hall', 'Town Hall');
    // districts: docks on the shore, the market round the square, a temple ward, the rich uphill or by the keep, craftsmen by the water or the gate road, slums outside
    const big = people >= 1500, tB = G.bl.find((B) => B.kind === 'Temple');
    const away = (x, y) => Math.min(sN ? sD - (x * sN[0] + y * sN[1]) : 1e9, riverD(x, y));
    let aN = cit ? Math.atan2(cit.y, cit.x) : null;
    if (aN == null) { let best = -1; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, s = away(Math.cos(a) * Rt * 0.55, Math.sin(a) * Rt * 0.55) + R(0, 20); if (s > best) { best = s; aN = a; } } }
    let aC = aN + Math.PI; if (rpts) { let bd = 1e9; for (const p of rpts) { const d = Math.hypot(p[0], p[1]); if (d < Rt * 0.8 && d > Rt * 0.25 && Math.abs(Math.atan2(Math.sin(Math.atan2(p[1], p[0]) - aN), Math.cos(Math.atan2(p[1], p[0]) - aN))) > 1.4 && d < bd) { bd = d; aC = Math.atan2(p[1], p[0]); } } }
    const angD = (a, b2) => Math.abs(Math.atan2(Math.sin(a - b2), Math.cos(a - b2)));
    const distOf = (x, y) => {
      const r = Math.hypot(x, y), a = Math.atan2(y, x), inside = walls ? r < wallR(a) - 3 : r < Rt * 0.92;
      if (sN && sD - (x * sN[0] + y * sN[1]) < Math.max(26, Rt * 0.26)) return 'docks';
      if (Math.hypot(x - c0[0], y - c0[1]) < pr + Math.max(20, Rt * 0.17)) return 'market';
      if (!inside) return big && (shanty || walls || people > 6000) ? 'slums' : 'outskirts';
      if (!big) return 'residential';
      if (tB && Math.hypot(x - tB.x, y - tB.y) < 24 + Rt * 0.07) return 'temple';
      if (angD(a, aN) < 0.8 && r > Rt * 0.18) return 'noble';
      if (angD(a, aC) < 0.7 && r > Rt * 0.18) return 'craft';
      return 'residential';
    };
    const DSIZE = { noble: [1.5, 1.45, 0.62], slums: [0.72, 0.7, 1.25], craft: [1.1, 1.15, 1], docks: [1.35, 1.25, 0.9], market: [1, 1, 1], temple: [1.05, 1.05, 0.9], residential: [1, 1, 1], outskirts: [1, 0.9, 1] };
    // ordinary lots along every street
    for (const s of G.streets) {
      const out = s.kind === 'main' ? 1 : 0.8;
      for (let i = 1; i < s.pts.length; i++) {
        const [ax, ay] = s.pts[i - 1], [bx, by] = s.pts[i], L = Math.hypot(bx - ax, by - ay), a = Math.atan2(by - ay, bx - ax);
        for (let t = 0; t < L; t += R(7, 11)) {
          const px = ax + (bx - ax) * t / L, py = ay + (by - ay) * t / L, rr = Math.hypot(px, py), inside = walls ? rr < wallR(Math.atan2(py, px)) - 6 : rr < Rt * 0.95;
          let p = inside ? 0.96 : walls ? (shanty ? 0.55 : big && people > 8000 ? 0.4 : 0.2) * (1 - smooth(Rt, Rt * 1.5, rr)) : 1 - smooth(Rt * 0.7, Rt * 1.45, rr);
          for (const side of [1, -1]) {
            const nx = -Math.sin(a) * side, ny = Math.cos(a) * side, ds = DSIZE[distOf(px + nx * 8, py + ny * 8)] || DSIZE.residential;
            if (rnd() > Math.min(1, p * ds[2]) * out) continue;
            const w = R(5.5, 10.5) * ds[0], d = R(7, 13) * (inside ? 1 : 0.75) * ds[1], off = s.w / 2 + 1.2 + d / 2;
            const P = rectPts(px + nx * off, py + ny * off, a, w, d);
            if (walls && inside && P.some((q) => Math.hypot(q[0], q[1]) > wallR(Math.atan2(q[1], q[0])) - 4)) continue;
            if (okSpot(P)) place(P, !inside && shanty && rnd() < 0.08 ? 'Den' : 'House');
          }
        }
      }
    }
    // fields outside town
    if (farms) {
      for (let i = 0; i < nMain; i++) {
        const aa = a0 + (i + 0.15) / nMain * Math.PI * 2, ab = a0 + (i + 0.85) / nMain * Math.PI * 2, n = 3 + Math.floor(R(0, 3));
        for (let k = 0; k < n; k++) {
          const s0 = aa + (ab - aa) * k / n, s1 = aa + (ab - aa) * (k + 0.92) / n, r0 = Rt * R(1.18, 1.3), r1 = Rt * R(1.55, 1.8), poly = [];
          for (let u = 0; u <= 6; u++) { const a = s0 + (s1 - s0) * u / 6; poly.push([Math.cos(a) * r0, Math.sin(a) * r0]); }
          for (let u = 6; u >= 0; u--) { const a = s0 + (s1 - s0) * u / 6; poly.push([Math.cos(a) * r1, Math.sin(a) * r1]); }
          if (poly.some((p) => inSea(p[0], p[1]) || riverD(p[0], p[1]) < G.rw)) continue;
          G.fields.push({ poly, tone: k % 3 });
        }
      }
    }
    // piers along the shore
    if (sN) {
      const px = -sN[1], py = sN[0], n = 2 + Math.floor(people / 4000);
      for (let k = 0; k < Math.min(n, 7); k++) { const t = (k - (n - 1) / 2) * R(16, 22), L = R(16, 30), cx = sN[0] * (sD + L / 2 - 4) + px * t, cy = sN[1] * (sD + L / 2 - 4) + py * t; G.piers.push(rectPts(cx, cy, Math.atan2(sN[1], sN[0]) + Math.PI / 2, 4, L)); }
    }
    // named places: chosen among ordinary houses by where they stand
    const houses = () => G.bl.map((B, i) => [B, i]).filter(([B]) => B.kind === 'House');
    const byScore = (score) => houses().map(([B, i]) => [score(B), i]).filter((s) => s[0] > -1e8).sort((p, q) => q[0] - p[0]);
    const assign = (kind, name, score, n) => { const c = byScore(score).slice(0, Math.max(n * 4, 6)); for (let k = 0; k < n && c.length; k++) { const j = Math.floor(rnd() * c.length), i = c.splice(j, 1)[0][1]; G.bl[i].kind = kind; G.bl[i].name = typeof name === 'function' ? name() : name; } };
    const mainD = (B) => { let m = Infinity; for (const s of G.streets) if (s.kind === 'main') for (let i = 1; i < s.pts.length; i++) m = Math.min(m, segDist(B.x, B.y, s.pts[i - 1][0], s.pts[i - 1][1], s.pts[i][0], s.pts[i][1])); return m; };
    const gateD = (B) => (G.gates.length ? Math.min(...G.gates.map((g) => Math.hypot(B.x - g[0], B.y - g[1]))) : Math.abs(Math.hypot(B.x, B.y) - Rt));
    const sqD = (B) => Math.hypot(B.x - c0[0], B.y - c0[1]);
    const tavern = () => 'The ' + pickR(ADJ) + ' ' + pickR(NOUN), sur = () => pickR(SURN);
    for (const B of G.bl) B.d = distOf(B.x, B.y);
    const inD = (B, ...ks) => (ks.includes(B.d) ? 60 : 0);
    assign('Tavern', tavern, (B) => -mainD(B) * 2 - Math.min(gateD(B), sqD(B)), clamp(1 + Math.floor(people / 3000), 1, 6));
    assign('Inn', () => tavern() + ' Inn', (B) => -mainD(B) * 2 - gateD(B), clamp(Math.floor(people / 6000) + 1, 1, 4));
    assign('Smithy', () => sur() + '’s Forge', (B) => -gateD(B) - mainD(B) + inD(B, 'craft'), 1 + (people > 8000 ? 1 : 0));
    assign('Stables', () => sur() + '’s Stables', (B) => -gateD(B), 1);
    assign('Shop', () => sur() + '’s ' + pickR(['General Goods', 'Provisions', 'Outfitters', 'Curios', 'Tailor', 'Cobbler', 'Bakery', 'Chandlery']), (B) => -sqD(B) - mainD(B) + inD(B, 'market', 'craft') * 0.5, clamp(2 + Math.floor(people / 2500), 2, 8));
    assign('Healer', () => sur() + '’s Remedies', (B) => -sqD(B) * 0.5 - mainD(B), 1);
    if (people > 2500) assign('Alchemist', () => sur() + '’s Alchemy', (B) => -sqD(B) + R(0, 30) + inD(B, 'noble', 'market'), 1);
    if (people > 5000) assign('Guildhall', () => 'Hall of the ' + pickR(['Merchants', 'Masons', 'Weavers', 'Smiths', 'Scribes', 'Brewers']), (B) => -sqD(B) + inD(B, 'market', 'craft'), people > 15000 ? 2 : 1);
    if (walls || cit) assign('Barracks', 'Barracks', (B) => cit ? -Math.hypot(B.x - cit.x, B.y - cit.y) : -gateD(B), 1);
    if (rpts) assign('Mill', () => sur() + '’s Mill', (B) => -riverD(B.x, B.y), 1);
    if (sN) { const sd = (B) => -(sD - (B.x * sN[0] + B.y * sN[1])); assign('Harbormaster', 'Harbormaster', sd, 1); assign('Warehouse', () => sur() + ' & Sons Warehouse', sd, 2); assign('Docks', 'The Docks', sd, 1); }
    assign('Shrine', () => 'Shrine' + (deity ? ' of ' + deity.split(',')[0] : ''), (B) => R(0, 1) - (Math.hypot(B.x, B.y) > Rt ? 2 : 0), clamp(Math.floor(people / 5000) + 1, 1, 3));
    if (shanty) assign('Den', () => 'The ' + pickR(['Rat', 'Knife', 'Cellar', 'Gutter', 'Lantern']) + '’s ' + pickR(['Den', 'Hole', 'Nest']), (B) => Math.hypot(B.x, B.y) - Rt, 1);
    if (big) {
      const rich = houses().filter(([B]) => B.d === 'noble').map(([, i]) => i);
      for (let k = 0; k < Math.min(rich.length, 2 + Math.floor(people / 8000)); k++) { const i = rich.splice(Math.floor(rnd() * rich.length), 1)[0]; G.bl[i].kind = 'Manor'; G.bl[i].name = 'House ' + sur(); }
      if (people > 3000) assign('Tannery', () => sur() + '’s Tannery', (B) => (B.d === 'craft' ? 50 : 0) - riverD(B.x, B.y) * 0.3, 1);
    }
    // district names and label positions
    const DN = { noble: ['High Ward', 'Crown Hill', 'Lords’ Row', 'Gilded Ward', 'Silver Ward'], craft: ['Smiths’ Ward', 'Tanners’ Row', 'Weavers’ Quarter', 'Ironside', 'Kilnyard'], market: ['Market Ward'], temple: [deity ? deity.split(',')[0] + ' Ward' : 'Temple Ward'], docks: [port ? 'Harbour Ward' : 'Riverside', 'The Wharves', 'Saltside'], slums: ['The Warrens', 'Mudside', 'Rag Row', 'The Sink', 'Outer Ward'], residential: ['Old Ward', 'Lantern Ward', 'Elm Ward', 'Well Ward', 'Bell Ward'] };
    const acc = {}; for (const B of G.bl) { if (B.d === 'outskirts') continue; const q = acc[B.d] || (acc[B.d] = { x: 0, y: 0, n: 0 }); q.x += B.x; q.y += B.y; q.n++; }
    G.dist = Object.entries(acc).filter(([, q]) => q.n >= 6).map(([k, q]) => { const mx = q.x / q.n, my = q.y / q.n; let bx = mx, by = my, bd = Infinity; for (const B of G.bl) if (B.d === k) { const d = Math.hypot(B.x - mx, B.y - my); if (d < bd) { bd = d; bx = B.x; by = B.y; } } return { key: k, name: pickR(DN[k] || ['Ward']), x: bx, y: by, n: q.n }; });
    for (const g of G.gates) { let bi = -1, bd = 22; G.bl.forEach((B, i) => { const d = Math.hypot(B.x - g[0], B.y - g[1]); if (B.kind === 'House' && d < bd) { bd = d; bi = i; } }); if (bi >= 0) { G.bl[bi].kind = 'Gatehouse'; G.bl[bi].name = 'Gatehouse'; } }
    // trees: groves outside town, thicker in forest country; orchards behind the manors
    { const bio = D.cells.b[b[8]], tb = TREE_B[bio], dens = tb ? 0.4 + tb[0] : 0.25, conif = tb && tb[1] === 1, tr = rng('trees' + b[0]);
      const inPoly = (x, y, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
      const okT = (x, y) => { const r = Math.hypot(x, y); if (walls ? r < wallR(Math.atan2(y, x)) + 4 : r < Rt * 0.55) return false; if (G.fields.some((f) => inPoly(x, y, f.poly))) return false; return okSpot(rectPts(x, y, 0, 2.4, 2.4)); };
      G.trees = []; const nG = Math.round(14 + 30 * dens);
      for (let g = 0; g < nG; g++) { const a = tr() * Math.PI * 2, r = Rt * (0.9 + tr() * 1.6), gx = Math.cos(a) * r, gy = Math.sin(a) * r, gs = 10 + tr() * 28, n = Math.round(8 + tr() * 30 * dens);
        for (let k = 0; k < n; k++) { const x = gx + (tr() + tr() - 1) * gs, y = gy + (tr() + tr() - 1) * gs; if (Math.abs(x) > V || Math.abs(y) > V || !okT(x, y)) continue; G.trees.push([x, y, 2.2 + tr() * 1.8, conif || tr() < 0.15 ? 1 : 0]); } }
      for (let k = 0; k < 220 * dens; k++) { const a = tr() * Math.PI * 2, r = Rt * (0.7 + tr() * 2), x = Math.cos(a) * r, y = Math.sin(a) * r; if (Math.abs(x) < V && Math.abs(y) < V && okT(x, y)) G.trees.push([x, y, 2 + tr() * 1.5, conif ? 1 : 0]); }
      for (const B of G.bl) if (B.kind === 'Manor') for (let k = 0; k < 6; k++) { const x = B.x + (tr() - 0.5) * 22, y = B.y + (tr() - 0.5) * 22; if (okSpot(rectPts(x, y, 0, 2, 2))) G.trees.push([x, y, 1.8, 0]); }
    }
    G.c0 = c0; G.pr = pr;
    return G;
  }

  // ---- people: owners, staff and notables, named from the town's culture
  const TRAITS = ['gruff', 'cheerful', 'suspicious', 'pious', 'greedy', 'nervous', 'boastful', 'kind', 'sly', 'weary', 'curious', 'proud', 'superstitious', 'blunt', 'charming', 'forgetful', 'ambitious', 'cautious', 'loud', 'soft-spoken'];
  const WANTS = ['to pay off a debt to a local gang', 'news of a missing sibling', 'a rare herb from the wilds', 'revenge on a business rival', 'to leave town quietly', 'a good marriage for their child', 'guards for a shipment', 'proof of a noble claim', 'a stolen heirloom returned', 'a cure for a sick child', 'to expand the business', 'to be left alone', 'a map to an old ruin', 'someone to deliver a sealed letter'];
  const SECRETS = ['reports to agents of {enemy}', 'owes money to the thieves’ den', 'is secretly of noble blood', 'smuggles goods through the cellar', 'worships a forbidden power', 'deserted from the army years ago', 'knows where a treasure map is hidden', 'is not who they claim to be', 'poisoned a former partner', 'is in love with a rival', 'is being blackmailed', 'hides a fugitive upstairs'];
  const ROLES = { Manor: ['Noble', 'Steward', 'Heir', 'Servant'], Tannery: ['Tanner', 'Apprentice'], Tavern: ['Tavern keeper', 'Cook', 'Server', 'Regular'], Inn: ['Innkeeper', 'Stable hand', 'Server', 'Traveller'], Temple: ['High priest', 'Acolyte', 'Pilgrim'], Shrine: ['Shrine keeper'], 'Town hall': ['Mayor', 'Clerk', 'Tax collector'], Guildhall: ['Guildmaster', 'Journeyman'], Smithy: ['Smith', 'Apprentice'], Stables: ['Stablemaster', 'Groom'], Shop: ['Shopkeeper', 'Assistant'], Alchemist: ['Alchemist', 'Apprentice'], Healer: ['Healer', 'Herbalist'], Barracks: ['Captain of the guard', 'Sergeant', 'Guard'], Keep: ['Lord', 'Castellan', 'Steward', 'Court mage'], Gatehouse: ['Gate warden'], Mill: ['Miller'], Docks: ['Dock boss', 'Sailor'], Warehouse: ['Merchant'], Harbormaster: ['Harbormaster'], Den: ['Fence', 'Cutpurse'], Market: ['Market warden'], House: ['Resident', 'Resident'], Other: ['Resident'] };
  function townCulture(b) { const c = T.nearest(b[2], b[3]), cu = D.cultures[D.cells.c[c]]; return cu && D.names && D.names[cu[2]] ? D.names[cu[2]] : null; }
  function enemyOf(b) { const st = D.states[b[4]]; if (!st || !st[6]) return ''; const e = st[6].map((r, i) => [r, i]).filter(([r, i]) => i && (r === 'Enemy' || r === 'Rival')); return e.length ? stateName(e[0][1]) : ''; }
  function personAt(b, bi, k, kind, rnd) {
    const nb = townCulture(b), female = rnd() < 0.5;
    const list = nb ? (female ? nb[1] : nb[0]) : [], places = nb ? nb[2] : [];
    const first = list.length ? list[Math.floor(rnd() * list.length)] : pickOf(rnd, female ? ['Ada', 'Mira', 'Tess', 'Lina'] : ['Bram', 'Cole', 'Dov', 'Fenn']);
    const last = places.length && rnd() < 0.7 ? ' of ' + places[Math.floor(rnd() * places.length)] : ' ' + pickOf(rnd, SURN);
    const roles = ROLES[kind] || ROLES.Other, role = k < roles.length ? roles[k] : roles[roles.length - 1];
    const lordRole = kind === 'Keep' && k === 0 && b[5] ? 'Ruler of ' + stateName(b[4]) : role;
    return { id: b[0] + '-' + bi + '-' + k, bi, k, name: first + last, female, role: lordRole, trait: pickOf(rnd, TRAITS), want: pickOf(rnd, WANTS), secret: pickOf(rnd, SECRETS).replace('{enemy}', enemyOf(b) || 'a rival house'), age: 18 + Math.floor(rnd() * 52) };
  }
  const pickOf = (rnd, arr) => arr[Math.floor(rnd() * arr.length)];
  // buildings are identified by where they stand, not by their number in the plan, so saved data survives changes to the generator
  const bkey = (B) => Math.round(B.x) + '_' + Math.round(B.y);
  const ALIAS = new Map();                 // key of a building today -> key the data was saved under
  const ak = (k) => ALIAS.get(k) || k;
  function anchorTown() {
    if (!curG || !curTown) return; const burg = curTown[0], G = curG, here = new Set(G.bl.map(bkey));
    const keys = [...NPCS.keys(), ...INTS.keys(), ...[...PRIV.keys()].map((k) => k.replace(/^(npc|room)\./, ''))];
    for (const old of new Set(keys)) {
      let m = /^(\d+)-(-?\d+)_(-?\d+)-(\d+)$/.exec(old), mk = null;
      if (m) mk = (nk) => burg + '-' + nk + '-' + m[4];
      else if ((m = /^(\d+)_(-?\d+)_(-?\d+)_(-?\d+)$/.exec(old))) mk = (nk) => burg + '_' + nk + '_' + m[4];
      if (!m || +m[1] !== burg || here.has(m[2] + '_' + m[3])) continue;
      let best = null, bd = 8; for (const B of G.bl) { const d = Math.hypot(B.x - +m[2], B.y - +m[3]); if (d < bd) { bd = d; best = B; } }
      if (best) ALIAS.set(mk(bkey(best)), old);
    }
  }
  function peopleOf(G, b, bi) {
    const B = G.bl[bi]; if (!B) return [];
    const rnd = rng(String(b[9]) + ':npc:' + bkey(B)), roles = ROLES[B.kind] || ROLES.Other;
    const n = B.kind === 'House' ? 1 + Math.floor(rnd() * 3) : Math.min(roles.length, 1 + Math.floor(rnd() * roles.length) + (B.kind === 'Keep' || B.kind === 'Tavern' ? 1 : 0));
    const out = [];
    for (let k = 0; k < n; k++) {
      const p = personAt(b, bi, k, B.kind, rnd); p.id = b[0] + '-' + bkey(B) + '-' + k;
      p.secret = canWrite && SALT ? pickOf(rng(SALT + ':' + p.id), SECRETS).replace('{enemy}', enemyOf(b) || 'a rival house') : '';
      out.push(withEdits(p));
    }
    return out;
  }
  const NPCS = new Map();                 // edits by the DM: id -> {name, role, note}
  const withEdits = (p) => { const id = ak(p.id), e = NPCS.get(id), note = privGet('npc.' + id) || ''; return e || note ? { ...p, name: (e && e.name) || p.name, role: (e && e.role) || p.role, note } : p; };
  function saveNpc(p, patch) {
    if (!canWrite) return; const id = ak(p.id);
    if ('note' in patch) privSet('npc.' + id, String(patch.note || '').slice(0, 2000));
    const cur = NPCS.get(id) || {}; const v = { name: patch.name != null ? patch.name : cur.name, role: patch.role != null ? patch.role : cur.role }; NPCS.set(id, v);
    if (!db) { localSet('artheria-npcs', [...NPCS]); return; }
    writeDoc('npcs/' + id.replace(/[^\w-]/g, '_'), () => { const c = NPCS.get(id); return c ? { pid: id, name: String(c.name || '').slice(0, 60), role: String(c.role || '').slice(0, 60) } : null; });
  }
  let oldNotes = [];                        // notes saved in shared storage by earlier versions, moved to private storage once it is ready
  function migrateNotes() {
    if (!canWrite || !privReady) return;
    for (const [kind, id, note] of oldNotes) {
      const k = kind + '.' + id; if (!privGet(k)) privSet(k, note);
      if (kind === 'npc') { const c = NPCS.get(id); if (c && db) writeDoc('npcs/' + id.replace(/[^\w-]/g, '_'), () => ({ pid: id, name: String(c.name || '').slice(0, 60), role: String(c.role || '').slice(0, 60) })); }
      if (kind === 'site') { const S = SITES.get(id); if (S) saveSite(S); }
      if (kind === 'room' && db) { const [burg, x, y, lv] = id.split('_').map(Number); writeDoc('interiors/' + id, () => ({ burg, level: lv, x, y, F: (INTS.get(id) || {}).F || null })); }
    }
    oldNotes = [];
  }
  function startNpcs() {
    const apply = (rows) => { NPCS.clear(); for (const r of rows) if (r && typeof r.pid === 'string') { NPCS.set(r.pid, { name: r.name, role: r.role }); if (r.note) oldNotes.push(['npc', r.pid, String(r.note)]); } migrateNotes(); if (curTown && !townEl.hidden) { anchorTown(); townSide(); } };
    if (!db) { apply(localGet('artheria-npcs', []).map(([pid, v]) => ({ pid, ...v }))); return; }
    db.collection('npcs').onSnapshot((snap) => apply(snap.docs.filter((d) => d.exists).map((d) => d.data())), () => {});
  }

  // ---- quest hooks, drawn from what is near the town
  const DIR8 = ['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east'];
  function hooksFor(G, b) {
    const rnd = rng(String(b[9]) + ':hooks'), out = [];
    const notable = G.bl.map((B, i) => [B, i]).filter(([B]) => B.kind !== 'House' && B.kind !== 'Gatehouse');
    const giver = () => { if (!notable.length) return null; const [B, i] = notable[Math.floor(rnd() * notable.length)]; const p = peopleOf(G, b, i)[0]; return p ? { p, B } : null; };
    const who = (g) => g ? `${g.p.name} (${g.p.role.toLowerCase()} at ${g.B.name || g.B.kind})` : 'A stranger';
    const near = D.markers.map((m) => [m, Math.hypot(m[3] - b[2], m[4] - b[3]) * D.mi]).filter((x) => x[1] < 450).sort((p, q) => p[1] - q[1]).slice(0, 4);
    for (const [m, mi] of near) {
      const ang = Math.atan2(m[4] - b[3], m[3] - b[2]), dir = DIR8[((Math.round(ang / (Math.PI / 4)) % 8) + 8) % 8], g = giver(), gp = Math.round((40 + mi * 1.5) / 10) * 10;
      const what = /volcano|erupt/i.test(m[1] + m[2]) ? 'brave the fire-mountain and bring back proof of what stirs there' : /mine/i.test(m[1]) ? 'find out why the miners stopped sending ore' : /ruin|tomb|dungeon|cave|lair/i.test(m[1] + m[2]) ? 'clear it out and recover what was lost' : /spring|lake|water/i.test(m[1]) ? 'fetch water from it for a remedy' : 'scout it and report back';
      out.push(`${who(g)} offers ${gp} gp to anyone who will travel ${Math.round(mi / 5) * 5 || 5} miles ${dir} to ${m[2] || m[1]} and ${what}.`);
    }
    const C = D.cells, zs = new Set(); for (let c = 0; c < C.h.length; c++) if (C.z[c] >= 0 && Math.hypot(T.cx[c] - b[2], T.cy[c] - b[3]) * D.mi < 350) zs.add(C.z[c]);
    for (const z of zs) { const Z = D.zones[z]; if (!Z) continue; const g = giver(); out.push(/war|invasion|rebel/i.test(Z[1] + Z[0]) ? `Refugees from ${Z[0]} crowd the gates. ${who(g)} needs escorts to bring a family through safely.` : `${Z[0]} (${Z[1] || 'trouble'}) is close. ${who(g)} pays for news of how bad it really is.`); }
    const en = enemyOf(b); if (en) { const g = giver(); out.push(`${who(g)} is sure agents of ${en} are in town, and will pay to have them found before the next market day.`); }
    const yr = D.calendar ? D.calendar.year : 0; for (const e of D.events) if (e[0] === 'war' && (e[4].includes(b[4]) || e[5].includes(b[4])) && (e[3] == null || e[3] >= yr) && e[2] <= yr) { out.push(`The ${e[1]} drains the garrison. The captain of the guard is quietly hiring blades.`); break; }
    for (let k = 0; k < 2; k++) { const g = giver(); if (g) out.push(`${who(g)} wants ${g.p.want}, and is ${g.p.trait} enough to pay well for it.`); }
    return out.slice(0, 7);
  }
  const HOOKS = new Map();
  function saveHook(h) { if (!canWrite) return; HOOKS.set(h.id, h); if (!db) { localSet('artheria-hooks', [...HOOKS.values()]); return; } writeDoc('hooks/' + h.id, () => { const c = HOOKS.get(h.id); return c ? { burg: c.burg, text: c.text.slice(0, 600), status: c.status } : null; }); }
  function delHook(h) { HOOKS.delete(h.id); if (!db) { localSet('artheria-hooks', [...HOOKS.values()]); return; } writeDoc('hooks/' + h.id, () => null); }
  function startHooks() {
    const apply = (rows) => { HOOKS.clear(); for (const r of rows) if (r && Number.isInteger(r.burg) && typeof r.text === 'string') HOOKS.set(r.id, { id: r.id, burg: r.burg, text: r.text, status: r.status === 'done' ? 'done' : 'open' }); if (curTown && !townEl.hidden) townSide(); };
    if (!db) { apply(localGet('artheria-hooks', [])); return; }
    db.collection('hooks').onSnapshot((snap) => apply(snap.docs.filter((d) => d.exists).map((d) => ({ id: d.id, ...d.data() }))), () => {});
  }
  const hookId = (burg, text) => { let h = 0; for (let i = 0; i < text.length; i++) h = (Math.imul(h, 31) + text.charCodeAt(i)) | 0; return 'h' + burg + '_' + (h >>> 0).toString(36); };

  // ---- interiors: a floor plan for any building
  const FLOORS = {
    Tavern: [['Common room', 'Kitchen', 'Storeroom', 'Cellar stairs', 'Snug'], ['Landing', 'Keeper’s room', 'Guest room', 'Guest room']],
    Inn: [['Common room', 'Kitchen', 'Storeroom', 'Stairs', 'Office'], ['Landing', 'Guest room', 'Guest room', 'Guest room', 'Guest room', 'Guest room']],
    Temple: [['Nave', 'Sanctum', 'Vestry', 'Priest’s quarters']], Shrine: [['Shrine', 'Alcove']],
    Keep: [['Great hall', 'Armory', 'Barracks', 'Kitchen', 'Storeroom', 'Stairs'], ['Landing', 'Lord’s chambers', 'Solar', 'Chapel', 'Guest chamber']],
    Smithy: [['Forge', 'Workshop', 'Storeroom', 'Living quarters']], Shop: [['Shop floor', 'Workroom', 'Storeroom', 'Living quarters']], Alchemist: [['Shop floor', 'Laboratory', 'Storeroom', 'Living quarters']], Healer: [['Sickroom', 'Herb room', 'Living quarters']],
    'Town hall': [['Hall', 'Office', 'Archive', 'Meeting room']], Guildhall: [['Hall', 'Office', 'Archive', 'Meeting room']], Barracks: [['Mess', 'Bunk room', 'Armory', 'Captain’s office']],
    Stables: [['Stalls', 'Tack room', 'Feed store']], Mill: [['Mill floor', 'Grain store', 'Office']], Warehouse: [['Storage', 'Storage', 'Office']], Docks: [['Storage', 'Office']], Harbormaster: [['Office', 'Records', 'Living quarters']],
    Manor: [['Hall', 'Parlour', 'Kitchen', 'Pantry', 'Stairs'], ['Landing', 'Master bedroom', 'Bedroom', 'Study', 'Bedroom']], Tannery: [['Workshop', 'Vat room', 'Storeroom', 'Living quarters']],
    Den: [['Front room', 'Back room', 'Hidden cellar']], Gatehouse: [['Guard room', 'Winch room']], House: [['Main room', 'Bedroom', 'Kitchen']], Other: [['Main room', 'Back room']]
  };
  const CELLARS = { Tavern: ['Cellar', 'Storeroom', 'Stairs'], Inn: ['Cellar', 'Storeroom', 'Stairs'], Keep: ['Dungeon', 'Cell', 'Cell', 'Storeroom', 'Stairs'], Manor: ['Wine cellar', 'Storeroom', 'Stairs'], Temple: ['Crypt', 'Ossuary', 'Stairs'], Guildhall: ['Vault', 'Archive', 'Stairs'], 'Town hall': ['Vault', 'Cell', 'Stairs'], Barracks: ['Cell', 'Cell', 'Armory store'], Alchemist: ['Cellar', 'Stairs'], Warehouse: ['Storage', 'Storage'] };
  const UPPER = { Shop: ['Landing', 'Bedroom', 'Storeroom'], Smithy: ['Landing', 'Bedroom', 'Storeroom'], Alchemist: ['Landing', 'Bedroom', 'Study'], Healer: ['Landing', 'Bedroom', 'Sickroom'], Guildhall: ['Landing', 'Council chamber', 'Office', 'Office'], 'Town hall': ['Landing', 'Council chamber', 'Office', 'Office'], House: ['Landing', 'Bedroom', 'Bedroom'], Tannery: ['Landing', 'Bedroom', 'Drying loft'] };
  // every storey of a building: level -1 is the cellar, 0 the ground floor, 1 and up the upper floors
  function floorsOf(G, b, bi) {
    const B = G.bl[bi], base = FLOORS[B.kind] || FLOORS.Other, r = rng(String(b[9]) + ':floors:' + bkey(B)), out = [];
    const area = Math.abs((B.P[1][0] - B.P[0][0]) * (B.P[2][1] - B.P[1][1]) - (B.P[1][1] - B.P[0][1]) * (B.P[2][0] - B.P[1][0]));
    const people = townFacts(b).population;
    if (CELLARS[B.kind] && (B.kind !== 'Alchemist' || r() < 0.6)) out.push({ level: -1, label: /Crypt/.test(CELLARS[B.kind][0]) ? 'Crypt' : /Dungeon/.test(CELLARS[B.kind][0]) ? 'Dungeon' : 'Cellar', tpl: CELLARS[B.kind] });
    else if (B.kind === 'House' && r() < 0.25) out.push({ level: -1, label: 'Cellar', tpl: ['Cellar', 'Stairs'] });
    base.forEach((tpl, i) => out.push({ level: i, label: i ? 'Upstairs' : 'Ground floor', tpl }));
    const up = UPPER[B.kind];
    if (base.length === 1 && up && (B.kind !== 'House' || area > 75 || B.d === 'noble' || people > 8000) && (B.kind !== 'Shop' || r() < 0.7)) out.push({ level: 1, label: 'Upstairs', tpl: up });
    if (B.kind === 'Inn' && people > 5000) out.push({ level: 2, label: 'Second floor', tpl: base[1] });
    if (B.kind === 'Keep') out.push({ level: out[out.length - 1].level + 1, label: 'Tower top', tpl: ['Battlements', 'Watch room'] });
    return out;
  }
  function genInterior(G, b, bi, floor) {
    const B = G.bl[bi], rnd = rng(String(b[9]) + ':int:' + bkey(B) + ':' + floor);
    const FL = floorsOf(G, b, bi), fo = FL.find((f) => f.level === floor) || FL.find((f) => f.level === 0), tpl = fo.tpl;
    const e = (i) => Math.hypot(B.P[i][0] - B.P[(i + 1) % 4][0], B.P[i][1] - B.P[(i + 1) % 4][1]);
    let W = clamp(Math.max(e(0), e(1)) * 1.25, 9, 34), H = clamp(Math.min(e(0), e(1)) * 1.25, 7, 24);
    if (tpl.length > 4) { W = Math.max(W, 14); H = Math.max(H, 10); }
    const rooms = [{ x: 0, y: 0, w: W, h: H }], doors = [];
    while (rooms.length < tpl.length) {
      rooms.sort((p, q) => q.w * q.h - p.w * p.h); const r = rooms.shift();
      const vert = r.w > r.h * (0.8 + rnd() * 0.4), f = 0.38 + rnd() * 0.24;
      if (vert) { const w1 = Math.round(r.w * f * 2) / 2; rooms.push({ x: r.x, y: r.y, w: w1, h: r.h }, { x: r.x + w1, y: r.y, w: r.w - w1, h: r.h }); doors.push({ x: r.x + w1, y: r.y + r.h * (0.25 + rnd() * 0.5), v: true }); }
      else { const h1 = Math.round(r.h * f * 2) / 2; rooms.push({ x: r.x, y: r.y, w: r.w, h: h1 }, { x: r.x, y: r.y + h1, w: r.w, h: r.h - h1 }); doors.push({ x: r.x + r.w * (0.25 + rnd() * 0.5), y: r.y + h1, v: false }); }
    }
    rooms.sort((p, q) => q.w * q.h - p.w * p.h); rooms.forEach((r, i) => { r.name = tpl[i] || 'Room'; });
    const main = rooms[0]; if (floor === 0) doors.push({ x: main.x + main.w / 2, y: main.y + main.h, v: false, front: true });
    // furniture by what the room is for
    const F = [];
    for (const r of rooms) {
      const n = r.name, cx = r.x + r.w / 2, cy = r.y + r.h / 2, add = (t, x, y, w, h) => F.push({ t, x, y, w, h });
      if (/Common|Hall|Mess|Nave|Great/.test(n)) {
        if (/Common/.test(n)) add('counter', r.x + 0.6, r.y + 0.6, Math.min(r.w * 0.5, 6), 0.8);
        if (/Nave/.test(n)) { for (let y = r.y + 1.5; y < r.y + r.h - 1.5; y += 1.6) { add('bench', r.x + 1, y, r.w / 2 - 1.8, 0.5); add('bench', cx + 0.8, y, r.w / 2 - 1.8, 0.5); } }
        else for (let x = r.x + 1.6; x < r.x + r.w - 1.6; x += 3.2) for (let y = r.y + 2.4; y < r.y + r.h - 1.4; y += 3) add('table', x, y, 1.6, 1.1);
        if (/Common|Great/.test(n)) add('hearth', r.x + r.w - 1.4, cy - 1, 1, 2);
      } else if (/Kitchen/.test(n)) { add('hearth', r.x + 0.4, r.y + 0.4, 1.8, 1); add('counter', r.x + 0.4, r.y + r.h - 1.2, r.w - 0.8, 0.8); add('barrel', r.x + r.w - 1.2, r.y + 0.6, 0.8, 0.8); }
      else if (/Store|Storage|store|Grain|Feed|Cellar|Hidden/.test(n)) { for (let k = 0; k < Math.min(10, Math.floor(r.w * r.h / 4)); k++) add(rnd() < 0.5 ? 'barrel' : 'crate', r.x + 0.4 + rnd() * (r.w - 1.4), r.y + 0.4 + rnd() * (r.h - 1.4), 0.8, 0.8); if (/Cellar|Hidden/.test(n)) add('stairs', cx - 0.6, cy - 1, 1.2, 2); }
      else if (/Guest|Bunk|quarters|Bedroom|chambers|Keeper|Lord|chamber|Sickroom/.test(n) && !/Council/.test(n)) { const nb = /Bunk|Sickroom/.test(n) ? Math.max(2, Math.floor(r.w / 1.6)) : 1; for (let k = 0; k < nb; k++) add('bed', r.x + 0.4 + k * 1.6, r.y + 0.4, 1.1, 2); add('chest', r.x + r.w - 1.2, r.y + r.h - 1.0, 0.9, 0.6); }
      else if (/Crypt|Ossuary/.test(n)) { for (let x = r.x + 0.8; x < r.x + r.w - 1.8; x += 2.4) for (let y = r.y + 0.8; y < r.y + r.h - 2.4; y += 3) add('tomb', x, y, 1.2, 2.2); }
      else if (/Dungeon|Cell/.test(n)) { add('bars', r.x, r.y + r.h - 0.3, r.w, 0.25); add('bed', r.x + 0.4, r.y + 0.4, 0.9, 1.8); if (/Dungeon/.test(n)) add('table', cx - 1, cy - 0.5, 2, 1); }
      else if (/Vault/.test(n)) { for (let k = 0; k < 6; k++) add('chest', r.x + 0.5 + (k % 3) * 1.4, r.y + 0.5 + Math.floor(k / 3) * 1.2, 0.9, 0.6); }
      else if (/Vat/.test(n)) { for (let x = r.x + 0.6; x < r.x + r.w - 1.6; x += 2) add('vat', x, cy - 0.7, 1.4, 1.4); }
      else if (/cellar|Pantry|Drying/.test(n)) { for (let k = 0; k < Math.min(8, Math.floor(r.w * r.h / 5)); k++) add(rnd() < 0.6 ? 'barrel' : 'crate', r.x + 0.4 + rnd() * (r.w - 1.4), r.y + 0.4 + rnd() * (r.h - 1.4), 0.8, 0.8); add('shelf', r.x + 0.3, r.y + 0.3, Math.max(1, r.w - 0.6), 0.5); }
      else if (/bedroom/.test(n)) { add('bed', r.x + 0.4, r.y + 0.4, 1.6, 2.1); add('chest', r.x + r.w - 1.2, r.y + r.h - 1.0, 0.9, 0.6); add('rug', cx - 1, cy - 0.6, 2, 1.4); }
      else if (/Battlements/.test(n)) { for (let x = r.x; x < r.x + r.w; x += 1) add('merlon', x, r.y, 0.5, 0.4); }
      else if (/Parlour|Study|Council|Watch/.test(n)) { add('table', cx - (/Council/.test(n) ? 2 : 1), cy - 0.6, /Council/.test(n) ? 4 : 2, 1.2); add('shelf', r.x + 0.3, r.y + 0.3, Math.max(1, r.w - 0.6), 0.5); if (/Parlour/.test(n)) add('rug', cx - 1.5, cy - 1.2, 3, 2.4); }
      else if (/Forge/.test(n)) { add('forge', r.x + 0.5, r.y + 0.5, 2, 1.6); add('anvil', cx, cy, 1, 0.6); }
      else if (/Stalls/.test(n)) { for (let x = r.x; x < r.x + r.w - 2; x += 3) add('stall', x, r.y, 3, r.h * 0.45); }
      else if (/Sanctum|Chapel|Shrine|Alcove/.test(n)) add('altar', cx - 1, r.y + 0.6, 2, 0.9);
      else if (/Stairs|Landing/.test(n)) add('stairs', r.x + 0.5, r.y + 0.5, 1.2, Math.min(3, r.h - 1));
      else if (/Shop|Workroom|Workshop|Laboratory|Herb|Office|Archive|Records|Meeting|Armory|Tack|Solar|Mill|Winch|Guard|Front|Back|Vestry|Main/.test(n)) { add(/Shop/.test(n) ? 'counter' : 'table', cx - 1, cy - 0.5, 2, 1); add('shelf', r.x + 0.3, r.y + 0.3, Math.max(1, r.w - 0.6), 0.5); }
    }
    return { W, H, rooms, doors, F, tpl };
  }

  // ---- drawing the plan
  const SVGNS = 'http://www.w3.org/2000/svg';
  const sv = (tag, a, p) => { const n = document.createElementNS(SVGNS, tag); for (const k in a) n.setAttribute(k, a[k]); if (p) p.appendChild(n); return n; };
  const pd = (P, close) => P.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('') + (close ? 'Z' : '');
  let curTown = null, curG = null, tsel = -1;
  const tv = { x: 0, y: 0, w: 1, h: 1 };
  function setVB() { tsvg.setAttribute('viewBox', `${tv.x.toFixed(1)} ${tv.y.toFixed(1)} ${tv.w.toFixed(1)} ${tv.h.toFixed(1)}`); }
  const TOWNOPT = { districts: true };
  const roofOf = (c) => /roman|italian|greek|latin|castillian|portug|arab|berber|turk|persian|egypt|hebrew/i.test(c) ? '#e5b896' : /tagalog|hawaii|iroquo|maya|inuit|swahili|yoruba|nahua|polynes|maori|quechua|bantu/i.test(c) ? '#dccb92' : /german|english|norse|scot|celt|slav|finn|dutch|french|nordic|swed|danish|ruthen|gael|welsh/i.test(c) ? '#d8cfbd' : /chinese|japan|korea|thai|viet|khmer|mongol/i.test(c) ? '#cdbfa4' : '#e6d3ab';
  const shade = (hx, f) => '#' + [1, 3, 5].map((i) => clamp(Math.round(parseInt(hx.slice(i, i + 2), 16) * f), 0, 255).toString(16).padStart(2, '0')).join('');
  function drawTown() {
    const G = curG; tsvg.textContent = '';
    const defs = sv('defs', {}, tsvg);
    const pat = sv('pattern', { id: 'fieldp', width: 6, height: 6, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(35)' }, defs);
    sv('rect', { width: 6, height: 6, fill: '#dcd6a8' }, pat); sv('line', { x1: 0, y1: 0, x2: 0, y2: 6, stroke: '#c7bf88', 'stroke-width': 2.2 }, pat);
    sv('rect', { x: -G.V, y: -G.V, width: G.V * 2, height: G.V * 2, fill: '#ece3cc' }, tsvg);
    for (const fl of G.fields) sv('path', { d: pd(fl.poly, true), fill: fl.tone ? 'url(#fieldp)' : '#d7d3a2', stroke: '#bdb487', 'stroke-width': 0.6 }, tsvg);
    if (G.sea) { sv('path', { d: pd(G.sea, true), fill: '#9fbcc2' }, tsvg); sv('path', { d: pd(G.shore), fill: 'none', stroke: '#6f8f96', 'stroke-width': 1.2 }, tsvg); }
    for (const p of G.piers) sv('path', { d: pd(p, true), fill: '#b79e78', stroke: '#6b5a45', 'stroke-width': 0.6 }, tsvg);
    if (G.river) { sv('path', { d: pd(G.river), fill: 'none', stroke: '#6f8f96', 'stroke-width': G.rw + 2.4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, tsvg); sv('path', { d: pd(G.river), fill: 'none', stroke: '#9fbcc2', 'stroke-width': G.rw, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, tsvg); }
    const sg = sv('g', {}, tsvg);
    for (const s of G.streets) sv('path', { d: pd(s.pts), fill: 'none', stroke: '#b9a986', 'stroke-width': s.w + 1.6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, sg);
    for (const s of G.streets) sv('path', { d: pd(s.pts), fill: 'none', stroke: '#f4ecd8', 'stroke-width': s.w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, sg);
    if (G.river) for (const s of G.streets) for (let i = 1; i < s.pts.length; i++) { const m = [(s.pts[i - 1][0] + s.pts[i][0]) / 2, (s.pts[i - 1][1] + s.pts[i][1]) / 2]; let rd = Infinity; for (let k = 1; k < G.river.length; k++) rd = Math.min(rd, segDist(m[0], m[1], G.river[k - 1][0], G.river[k - 1][1], G.river[k][0], G.river[k][1])); if (rd < G.rw / 2 + 1) sv('path', { d: pd([s.pts[i - 1], s.pts[i]]), stroke: '#8a7458', 'stroke-width': s.w + 3, 'stroke-linecap': 'butt' }, sg), sv('path', { d: pd([s.pts[i - 1], s.pts[i]]), stroke: '#d8c7a3', 'stroke-width': s.w, 'stroke-linecap': 'butt' }, sg); }
    sv('path', { d: pd(G.plaza, true), fill: '#efe4c8', stroke: '#b9a986', 'stroke-width': 1 }, tsvg);
    const rr = rng('stalls' + curTown[0]); for (let k = 0; k < Math.round(G.pr / 3); k++) { const a = rr() * 6.28, r = rr() * G.pr * 0.6; sv('rect', { x: (G.c0[0] + Math.cos(a) * r - 1.5).toFixed(1), y: (G.c0[1] + Math.sin(a) * r - 1.5).toFixed(1), width: 3, height: 3, fill: '#d9a35b', stroke: '#6b5a45', 'stroke-width': 0.3 }, tsvg); }
    if (G.cit) sv('path', { d: pd(G.cit.poly, true), fill: '#e2d6b8', stroke: '#4a3a2a', 'stroke-width': 3.2, 'stroke-linejoin': 'round' }, tsvg);
    const roof = roofOf(G.cbase), houseCol = { noble: shade(roof, 1.07), slums: shade(roof, 0.86), docks: shade(roof, 0.93), craft: shade(roof, 0.96), outskirts: shade(roof, 0.98) };
    if (TOWNOPT.districts) { const gd = sv('g', {}, tsvg); G.bl.forEach((B) => { if (B.d === 'noble' && (B.kind === 'House' || B.kind === 'Manor')) { const c = [B.x, B.y], P = B.P.map((p) => [c[0] + (p[0] - c[0]) * 1.55, c[1] + (p[1] - c[1]) * 1.55]); sv('path', { d: pd(P, true), fill: '#d2d5a6', stroke: '#b8bb88', 'stroke-width': 0.4 }, gd); } }); }
    if (G.trees) { const tg = sv('g', {}, tsvg); for (const [x, y, r, k] of G.trees.slice().sort((p, q) => p[1] - q[1])) { if (k) sv('path', { d: `M${x.toFixed(1)} ${(y - r * 1.4).toFixed(1)}L${(x + r * 0.8).toFixed(1)} ${(y + r * 0.6).toFixed(1)}L${(x - r * 0.8).toFixed(1)} ${(y + r * 0.6).toFixed(1)}Z`, fill: '#5d7f45', stroke: '#3e5a2e', 'stroke-width': 0.5 }, tg); else sv('circle', { cx: x.toFixed(1), cy: y.toFixed(1), r: r.toFixed(1), fill: '#7d9a55', stroke: '#4f6a35', 'stroke-width': 0.5 }, tg); } }
    const bg = sv('g', { class: 'tb' }, tsvg);
    G.bl.forEach((B, i) => { const sp = B.kind !== 'House'; sv('path', { d: pd(B.P, true), 'data-i': i, fill: SITE_COL[B.kind] || (TOWNOPT.districts && houseCol[B.d]) || roof, stroke: '#5b4a36', 'stroke-width': sp ? 0.8 : 0.5, class: sp ? 'sp' : '' }, bg); });
    for (const w of G.wall) sv('path', { d: pd(w), fill: 'none', stroke: '#4a3a2a', 'stroke-width': 4, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, tsvg);
    for (const t of G.towers) sv('circle', { cx: t[0].toFixed(1), cy: t[1].toFixed(1), r: 4.2, fill: '#6b5a45', stroke: '#2b2118', 'stroke-width': 0.8 }, tsvg);
    for (const g of G.gates) sv('path', { d: pd(rectPts(g[0], g[1], g[2] + Math.PI / 2, 12, 7), true), fill: '#6b5a45', stroke: '#2b2118', 'stroke-width': 0.8 }, tsvg);
    const ig = sv('g', { class: 'ticons' }, tsvg);
    G.bl.forEach((B) => { if (B.kind === 'House' || B.kind === 'Gatehouse') return; const t = sv('text', { x: B.x.toFixed(1), y: B.y.toFixed(1) }, ig); t.textContent = SITE_ICON[B.kind] || '✦'; });
    if (TOWNOPT.districts && G.dist) { const dg = sv('g', { class: 'tdist' }, tsvg), fs = clamp(G.Rt * 0.075, 7, 22); const put = []; for (const q of G.dist) { let y = q.y; for (let k = 0; k < 6 && put.some((p) => Math.abs(p[0] - q.x) < fs * 6 && Math.abs(p[1] - y) < fs * 1.3); k++) y += fs * 1.4; put.push([q.x, y]); const t = sv('text', { x: q.x.toFixed(1), y: y.toFixed(1), 'font-size': fs.toFixed(1) }, dg); t.textContent = q.name; } }
    const pg = sv('g', { class: 'tpins' }, tsvg);
    for (const S of sitesFor(curTown[0])) { const B = G.bl[S.bi]; const x = B ? B.x : S.x, y = B ? B.y : S.y; const g = sv('g', { transform: `translate(${x.toFixed(1)} ${y.toFixed(1)})` }, pg); sv('path', { d: 'M0 0L-5 -10A6 6 0 1 1 5 -10Z', fill: '#a8322a', stroke: '#fff6e0', 'stroke-width': 1 }, g); const t = sv('text', { x: 0, y: -18 }, g); t.textContent = S.name; }
    if (tsel >= 0 && G.bl[tsel]) sv('path', { d: pd(G.bl[tsel].P, true), fill: 'none', stroke: '#a8322a', 'stroke-width': 2, class: 'tsel' }, tsvg);
    // north arrow and scale
    const k = tv.w / 900, na = sv('g', { class: 'tnorth', transform: `translate(${(tv.x + tv.w - 40 * k).toFixed(1)} ${(tv.y + 50 * k).toFixed(1)}) scale(${k.toFixed(3)})` }, tsvg);
    sv('path', { d: 'M0 -22L7 8L0 3L-7 8Z', fill: '#a8322a', stroke: '#2b2118', 'stroke-width': 1 }, na); const nt = sv('text', { x: 0, y: 24 }, na); nt.textContent = 'N';
  }
  function personRow(p, parent) {
    const r = el('div', 'npc', null, parent);
    const top = el('div', 'npct', null, r);
    el('b', '', p.name, top); el('span', '', ' · ' + p.role + ', ' + p.age + ', ' + p.trait, top);
    el('div', 'npcl', 'Wants ' + p.want + '.', r);
    if (canWrite && p.secret) el('div', 'npcl dm', 'Secret: ' + p.secret + '.', r);
    if (p.note) el('div', 'npcl', p.note, r);
    if (canWrite) {
      const ed = el('button', 'npce', 'Edit', top); ed.type = 'button';
      ed.onclick = () => {
        ed.remove(); const box = el('div', 'npcedit', null, r);
        const n1 = el('input', 'tin', null, box); n1.value = p.name; n1.maxLength = 60; n1.setAttribute('aria-label', 'Name');
        const n2 = el('input', 'tin small2', null, box); n2.value = p.role; n2.maxLength = 60; n2.setAttribute('aria-label', 'Role');
        const n3 = el('textarea', 'tnote', null, box); n3.value = p.note || ''; n3.placeholder = 'DM notes'; n3.maxLength = 2000;
        const sv2 = el('button', 'pill on', 'Save', box); sv2.type = 'button'; sv2.onclick = () => { saveNpc(p, { name: n1.value.trim(), role: n2.value.trim(), note: n3.value }); townSide(); };
      };
    }
    return r;
  }
  function townSide() {
    const G = curG, b = curTown; tside.textContent = '';
    const F = townFacts(b);
    const h = el('div', 'tsh', null, tside); el('h3', '', F.name, h);
    el('div', 'sub', [F.capital ? 'Capital' : '', F.type && F.type !== 'Generic' ? F.type : '', 'pop. ' + T.fmt(F.population), F.state].filter(Boolean).join(' · '), h);
    const acts = el('div', 'acts', null, h);
    const a = el('a', 'pill', 'Watabou city map ↗', acts); a.href = F.townMap; a.target = '_blank'; a.rel = 'noopener'; a.title = 'Opens the same town in Watabou’s Medieval Fantasy City Generator';
    // the selected building
    const selBox = el('div', 'tselbox', null, tside);
    if (tsel >= 0 && G.bl[tsel]) {
      const B = G.bl[tsel], S = sitesFor(b[0]).find((s) => s.bi === tsel);
      el('div', 'eyebrow', 'Selected', selBox);
      el('div', 'tbname', (SITE_ICON[B.kind] || '') + ' ' + (S ? S.name : B.name || B.kind), selBox);
      el('div', 'sub', B.kind + (S ? ' · game location' : ''), selBox);
      const row1 = el('div', 'acts', null, selBox);
      const ib = el('button', 'pill', 'Interior →', row1); ib.type = 'button'; ib.onclick = () => openInterior(tsel, 0);
      if (S) {
        if (canWrite) {
          const nmI = el('input', 'tin', null, selBox); nmI.value = S.name; nmI.maxLength = 60; nmI.setAttribute('aria-label', 'Name'); nmI.onchange = () => { S.name = nmI.value.trim() || 'Unnamed'; saveSite(S); drawTown(); townSide(); };
          const kd = el('button', 'pill', S.kind, row1); kd.type = 'button'; kd.title = 'Change type'; kd.onclick = () => { S.kind = SITE_KINDS[(SITE_KINDS.indexOf(S.kind) + 1) % SITE_KINDS.length]; saveSite(S); townSide(); };
          const nt = el('textarea', 'tnote', null, selBox); nt.value = S.note || ''; nt.maxLength = 2000; nt.placeholder = 'DM notes (only you can read these): owner, hooks, secrets…'; nt.value = privGet('site.' + S.id) || ''; nt.onchange = () => privSet('site.' + S.id, nt.value.slice(0, 2000));
          const del = el('button', 'pill', 'Remove game location', selBox); del.type = 'button'; del.onclick = () => { delSite(S); drawTown(); townSide(); };
        }
      } else if (canWrite) {
        const add = el('button', 'pill on', '+ Game location', row1); add.type = 'button';
        add.onclick = () => { const S2 = { id: 'b' + b[0] + '_' + bkey(B), burg: b[0], bi: tsel, x: +B.x.toFixed(1), y: +B.y.toFixed(1), name: B.name || (B.kind === 'House' ? 'House' : B.kind), kind: SITE_KINDS.includes(B.kind) ? B.kind : 'Other', note: '' }; saveSite(S2); drawTown(); townSide(); };
      }
      el('div', 'eyebrow tsec', 'People here', selBox);
      for (const p of peopleOf(G, b, tsel)) personRow(p, selBox);
    } else el('p', 'small', 'Click any building to see who is there' + (canWrite ? ', open its interior, or make it a game location.' : ' and open its interior.'), selBox);
    // layout and districts
    el('div', 'eyebrow tsec', 'Layout · ' + ({ grid: 'planned grid', linear: 'street village', radial: 'organic, radial' })[G.layout] + (G.cbase ? ' · ' + G.cbase + ' style' : ''), tside);
    if (G.dist && G.dist.length) { const dl = el('div', 'tlist', null, tside); for (const q of G.dist.slice().sort((p, r) => r.n - p.n)) { const r = el('button', 'trow', null, dl); r.type = 'button'; el('b', '', q.name, r); el('span', '', ' · ' + ({ noble: 'nobles and manors', craft: 'workshops', market: 'market', temple: 'temple ward', docks: 'docks and warehouses', slums: 'slums', residential: 'homes' })[q.key] + ' · ' + q.n + ' buildings', r); r.onclick = () => { const w = Math.min(tv.w, curG.Rt * 1.1); tv.h = tv.h * w / tv.w; tv.w = w; tv.x = q.x - tv.w / 2; tv.y = q.y - tv.h / 2; setVB(); drawTown(); }; } }
    // quest hooks
    el('div', 'eyebrow tsec', 'Quest hooks', tside);
    const hl = el('div', 'tlist', null, tside);
    const saved = [...HOOKS.values()].filter((x) => x.burg === b[0]);
    for (const H of saved) {
      const r = el('div', 'hook saved' + (H.status === 'done' ? ' done' : ''), null, hl); el('span', '', H.text, r);
      if (canWrite) { const st = el('button', 'npce', H.status === 'done' ? 'Reopen' : 'Done', r); st.type = 'button'; st.onclick = () => { H.status = H.status === 'done' ? 'open' : 'done'; saveHook(H); townSide(); }; const dx = el('button', 'npce', '×', r); dx.type = 'button'; dx.onclick = () => { delHook(H); townSide(); }; }
    }
    for (const t of hooksFor(G, b)) {
      const id = hookId(b[0], t); if (HOOKS.has(id)) continue;
      const r = el('div', 'hook', null, hl); el('span', '', t, r);
      if (canWrite) { const s2 = el('button', 'npce', 'Keep', r); s2.type = 'button'; s2.title = 'Save this hook for your campaign'; s2.onclick = () => { saveHook({ id, burg: b[0], text: t, status: 'open' }); townSide(); }; }
    }
    // people of the town
    el('div', 'eyebrow tsec', 'People of ' + F.name, tside);
    const pl = el('div', 'tlist', null, tside);
    G.bl.forEach((B, i) => { if (B.kind === 'House' || B.kind === 'Gatehouse') return; const p = peopleOf(G, b, i)[0]; if (!p) return; const r = el('button', 'trow', null, pl); r.type = 'button'; el('b', '', p.name, r); el('span', '', ' · ' + p.role + ' · ' + (B.name || B.kind), r); r.onclick = () => focusB(i); });
    // saved game locations here
    const mine = sitesFor(b[0]);
    el('div', 'eyebrow tsec', 'Game locations (' + mine.length + ')', tside);
    const ml = el('div', 'tlist', null, tside);
    for (const S of mine) { const r = el('button', 'trow', (SITE_ICON[S.kind] || '✦') + ' ' + S.name, ml); r.type = 'button'; r.onclick = () => focusB(S.bi); }
    if (!mine.length) el('p', 'small', 'None yet.', ml);
    el('div', 'eyebrow tsec', 'Notable places', tside);
    const nl = el('div', 'tlist', null, tside);
    G.bl.forEach((B, i) => { if (B.kind === 'House') return; const r = el('button', 'trow', (SITE_ICON[B.kind] || '') + ' ' + (B.name || B.kind), nl); r.type = 'button'; r.title = B.kind; r.onclick = () => focusB(i); });
  }

  // ---- the interior view
  const tinner = $('#tinner'), isvg = $('#isvg');
  let curInt = null;
  // saved interiors: moved furniture and room notes, one document per storey
  const INTS = new Map();
  const intId = (burg, B, lv) => ak(burg + '_' + bkey(B) + '_' + lv);
  function startInteriors() {
    const okF = (f) => f && typeof f.t === 'string' && [f.x, f.y, f.w, f.h].every(Number.isFinite);
    const apply = (rows) => { INTS.clear(); for (const r of rows) if (r && Number.isInteger(r.burg)) { INTS.set(r.id, { F: Array.isArray(r.F) ? r.F.filter(okF).slice(0, 300) : null }); if (r.notes && typeof r.notes === 'object' && Object.values(r.notes).some(Boolean)) oldNotes.push(['room', r.id, r.notes]); } migrateNotes(); if (curTown && !townEl.hidden) anchorTown(); if (curInt && !tinner.hidden && !intDrag) { curInt.I = withSaved(curInt.I0); drawInterior(); intSide(); } };
    if (!db) { apply(localGet('artheria-interiors', [])); return; }
    db.collection('interiors').onSnapshot((snap) => apply(snap.docs.filter((d) => d.exists).map((d) => ({ id: d.id, ...d.data() }))), () => {});
  }
  function withSaved(I0) { const s = INTS.get(curInt.id), F = (s && s.F ? s.F : I0.F).map((f) => ({ ...f })); return Object.assign({}, I0, { F: canWrite ? F : F.filter((f) => f.t !== 'trap'), notes: { ...(privGet('room.' + curInt.id) || {}) } }); }
  let intT = 0;
  function saveInterior(now) {
    if (!canWrite || !curInt) return; const c = curInt, id = c.id;
    INTS.set(id, { F: c.I.F.map((f) => ({ ...f })) });
    clearTimeout(intT); intT = setTimeout(() => {
      if (!db) { localSet('artheria-interiors', [...INTS.entries()].map(([k, v]) => { const [burg, , , lv] = k.split('_'); return { id: k, burg: +burg, level: +lv, ...v }; })); return; }
      writeDoc('interiors/' + id, () => { const v = INTS.get(id); if (!v) return null; return { burg: c.burg, bi: c.bi, level: c.floor, x: +c.bx.toFixed(1), y: +c.by.toFixed(1), F: v.F.map((f) => ({ t: f.t, x: +f.x.toFixed(2), y: +f.y.toFixed(2), w: +f.w.toFixed(2), h: +f.h.toFixed(2) })) }; });
    }, now ? 0 : 450);
  }
  function resetInterior() { if (!curInt) return; INTS.delete(curInt.id); curInt.I = withSaved(curInt.I0); curInt.sel = -1; if (!db) localSet('artheria-interiors', [...INTS.entries()].map(([k, v]) => { const [burg, , , lv] = k.split('_'); return { id: k, burg: +burg, level: +lv, ...v }; })); else writeDoc('interiors/' + curInt.id, () => null); drawInterior(); intSide(); }
  let intEdit = false, intDrag = null;
  function openInterior(bi, floor) {
    const B = curG.bl[bi]; if (!B) return;
    const FL = floorsOf(curG, curTown, bi); if (!FL.some((f) => f.level === floor)) floor = 0;
    const I0 = genInterior(curG, curTown, bi, floor);
    curInt = { bi, floor, burg: curTown[0], bx: B.x, by: B.y, id: intId(curTown[0], B, floor), I0, sel: -1 }; curInt.I = withSaved(I0);
    tinner.hidden = false;
    $('#iname').textContent = (SITE_ICON[B.kind] || '') + ' ' + (B.name || B.kind);
    const fl = $('#ifloors'); fl.textContent = '';
    if (FL.length > 1) for (const f of FL) { const x = el('button', f.level === floor ? 'on' : '', f.label, fl); x.type = 'button'; x.onclick = () => openInterior(bi, f.level); }
    drawInterior(); intSide();
  }
  const FURN = [['table', 'Table', 1.6, 1.1], ['bench', 'Bench', 2.4, 0.5], ['bed', 'Bed', 1.1, 2], ['chest', 'Chest', 0.9, 0.6], ['barrel', 'Barrel', 0.8, 0.8], ['crate', 'Crate', 0.8, 0.8], ['shelf', 'Shelf', 2, 0.5], ['counter', 'Counter', 3, 0.8], ['hearth', 'Hearth', 1.4, 1], ['altar', 'Altar', 2, 0.9], ['stairs', 'Stairs', 1.2, 2.4], ['rug', 'Rug', 2, 1.4], ['statue', 'Statue', 0.9, 0.9], ['tomb', 'Tomb', 1.2, 2.2], ['trap', 'Trapdoor', 1, 1]];
  function intSide() {
    const side = $('#iside'), c = curInt; if (!c) return; side.textContent = '';
    if (canWrite) {
      const row = el('div', 'acts', null, side);
      const eb = el('button', 'pill' + (intEdit ? ' on' : ''), intEdit ? 'Done editing' : 'Edit furniture', row); eb.type = 'button'; eb.onclick = () => { intEdit = !intEdit; c.sel = -1; isvg.classList.toggle('editing', intEdit); drawInterior(); intSide(); };
      if (INTS.has(c.id)) { const rb = el('button', 'pill', 'Reset', row); rb.type = 'button'; rb.title = 'Back to the generated furniture (your notes stay)'; rb.onclick = resetInterior; }
      if (intEdit) {
        el('p', 'small', 'Drag to move. Click a piece to select it, then rotate or remove it. Add pieces below.', side);
        if (c.sel >= 0 && c.I.F[c.sel]) { const r2 = el('div', 'acts', null, side); const ro = el('button', 'pill', 'Rotate', r2); ro.type = 'button'; ro.onclick = () => { const f = c.I.F[c.sel], cx = f.x + f.w / 2, cy = f.y + f.h / 2; [f.w, f.h] = [f.h, f.w]; f.x = cx - f.w / 2; f.y = cy - f.h / 2; saveInterior(); drawInterior(); }; const dl = el('button', 'pill', 'Remove', r2); dl.type = 'button'; dl.onclick = () => { c.I.F.splice(c.sel, 1); c.sel = -1; saveInterior(); drawInterior(); intSide(); }; }
        const pal = el('div', 'ipal', null, side);
        for (const [t, n, w, h] of FURN) { const b2 = el('button', '', '+ ' + n, pal); b2.type = 'button'; b2.onclick = () => { c.I.F.push({ t, x: c.I.W / 2 - w / 2, y: c.I.H / 2 - h / 2, w, h }); c.sel = c.I.F.length - 1; saveInterior(); drawInterior(); intSide(); }; }
      }
    }
    el('div', 'eyebrow tsec', 'Rooms', side);
    c.I.rooms.forEach((r, k) => {
      const box = el('div', 'iroomr', null, side); el('b', '', r.name + ' · ' + Math.round(r.w * 3.28) + '×' + Math.round(r.h * 3.28) + ' ft', box);
      const v = c.I.notes[k] || '';
      if (canWrite) { const ta = el('textarea', '', null, box); ta.value = v; ta.maxLength = 1500; ta.placeholder = 'Notes: what is here, traps, clues…'; ta.placeholder = 'DM notes (only you can read these): what is here, traps, clues…'; ta.oninput = () => { c.I.notes[k] = ta.value; clearTimeout(c.nt); c.nt = setTimeout(() => privSet('room.' + c.id, { ...c.I.notes }), 450); }; }
    });
  }
  // dragging furniture
  {
    const toS = (e) => { const m = isvg.getScreenCTM(); if (!m) return [0, 0]; const p = isvg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; const q = p.matrixTransform(m.inverse()); return [q.x, q.y]; };
    isvg.addEventListener('pointerdown', (e) => { if (!intEdit || !curInt) return; const g = e.target.closest && e.target.closest('[data-f]'); if (!g) { curInt.sel = -1; drawInterior(); intSide(); return; } const k = +g.dataset.f, f = curInt.I.F[k]; intDrag = { k, s: toS(e), x: f.x, y: f.y, g, moved: false }; isvg.setPointerCapture(e.pointerId); e.preventDefault(); });
    isvg.addEventListener('pointermove', (e) => { if (!intDrag) return; const p = toS(e), dx = p[0] - intDrag.s[0], dy = p[1] - intDrag.s[1]; if (Math.abs(dx) + Math.abs(dy) > 0.05) intDrag.moved = true; intDrag.g.setAttribute('transform', `translate(${dx.toFixed(2)} ${dy.toFixed(2)})`); intDrag.dx = dx; intDrag.dy = dy; });
    const end = () => { if (!intDrag) return; const d = intDrag; intDrag = null; const f = curInt.I.F[d.k]; if (d.moved) { const sn = (v) => Math.round(v * 4) / 4; f.x = clamp(sn(d.x + (d.dx || 0)), -0.5, curInt.I.W - f.w + 0.5); f.y = clamp(sn(d.y + (d.dy || 0)), -0.5, curInt.I.H - f.h + 0.5); saveInterior(); } curInt.sel = d.k; drawInterior(); intSide(); };
    isvg.addEventListener('pointerup', end); isvg.addEventListener('pointercancel', end);
    addEventListener('keydown', (e) => { if (!intEdit || !curInt || curInt.sel < 0 || tinner.hidden || /INPUT|TEXTAREA/.test(document.activeElement.tagName)) return; if (e.key === 'Delete' || e.key === 'Backspace') { curInt.I.F.splice(curInt.sel, 1); curInt.sel = -1; saveInterior(); drawInterior(); intSide(); e.preventDefault(); } });
  }
  $('#iclose').addEventListener('click', () => { tinner.hidden = true; curInt = null; intEdit = false; isvg.classList.remove('editing'); });
  function drawInterior() {
    const { I, bi, floor } = curInt, P = peopleOf(curG, curTown, bi), rnd = rng('place' + bkey(curG.bl[bi]) + ':' + floor);
    isvg.textContent = ''; isvg.setAttribute('viewBox', `-1.5 -1.5 ${Math.max(I.W + 3, 17)} ${I.H + 3.5}`);
    const defs = sv('defs', {}, isvg), pat = sv('pattern', { id: 'plank', width: 1, height: 0.25, patternUnits: 'userSpaceOnUse' }, defs);
    sv('rect', { width: 1, height: 0.25, fill: '#e7d3ac' }, pat); sv('line', { x1: 0, y1: 0.24, x2: 1, y2: 0.24, stroke: '#d6bf93', 'stroke-width': 0.02 }, pat);
    sv('rect', { x: 0, y: 0, width: I.W, height: I.H, fill: 'url(#plank)' }, isvg);
    for (const r of I.rooms) if (/Store|Cellar|Hidden|Stalls|Forge|Feed|Grain|Storage/.test(r.name)) sv('rect', { x: r.x, y: r.y, width: r.w, height: r.h, fill: '#d9ccb2' }, isvg);
    const FC = { tomb: '#bdb6a6', merlon: '#8a7c6a', table: '#b68a5a', bench: '#a77d50', counter: '#8f6a43', hearth: '#7a5a48', barrel: '#a0744a', crate: '#b99a6a', bed: '#cfc2a8', chest: '#8f6a43', forge: '#6d5a52', anvil: '#4f4a48', stall: 'none', altar: '#e3d6f0', stairs: '#c9b48c', shelf: '#9a7a52' };
    const order = I.F.map((f, k) => k).sort((p, q) => (I.F[q].t === 'rug') - (I.F[p].t === 'rug'));
    for (const k of order) {
      const f = I.F[k], fg = sv('g', { 'data-f': k, class: 'ff' + (curInt.sel === k ? ' sel' : '') }, isvg);
      if (f.t === 'rug') { sv('rect', { x: f.x, y: f.y, width: f.w, height: f.h, rx: 0.15, fill: '#b5634b', 'fill-opacity': 0.55, stroke: '#7a3a2a', 'stroke-width': 0.05 }, fg); continue; }
      if (f.t === 'vat' || f.t === 'statue') { sv('circle', { cx: f.x + f.w / 2, cy: f.y + f.h / 2, r: Math.min(f.w, f.h) / 2, fill: f.t === 'vat' ? '#8a7a5a' : '#cfcac0', stroke: '#4a3a2a', 'stroke-width': 0.06 }, fg); if (f.t === 'vat') sv('circle', { cx: f.x + f.w / 2, cy: f.y + f.h / 2, r: Math.min(f.w, f.h) / 2 - 0.15, fill: '#6f8a5a' }, fg); continue; }
      if (f.t === 'bars') { sv('line', { x1: f.x, y1: f.y + f.h / 2, x2: f.x + f.w, y2: f.y + f.h / 2, stroke: '#2b2118', 'stroke-width': 0.12, 'stroke-dasharray': '0.12 0.22' }, fg); continue; }
      if (f.t === 'trap') { sv('rect', { x: f.x, y: f.y, width: f.w, height: f.h, fill: 'none', stroke: '#4a3a2a', 'stroke-width': 0.06, 'stroke-dasharray': '0.2 0.12' }, fg); continue; }
      if (f.t === 'barrel') sv('circle', { cx: f.x + 0.4, cy: f.y + 0.4, r: 0.38, fill: FC.barrel, stroke: '#4a3a2a', 'stroke-width': 0.05 }, fg);
      else if (f.t === 'table') { sv('rect', { x: f.x, y: f.y, width: f.w, height: f.h, rx: 0.1, fill: FC.table, stroke: '#4a3a2a', 'stroke-width': 0.05 }, fg); for (const [dx, dy] of [[-0.35, 0.3], [f.w + 0.05, 0.3], [-0.35, f.h - 0.6], [f.w + 0.05, f.h - 0.6]]) sv('rect', { x: f.x + dx, y: f.y + dy, width: 0.3, height: 0.3, fill: '#8f6a43' }, fg); }
      else if (f.t === 'stall') sv('rect', { x: f.x, y: f.y, width: f.w, height: f.h, fill: 'none', stroke: '#6b5a45', 'stroke-width': 0.08 }, fg);
      else if (f.t === 'stairs') { sv('rect', { x: f.x, y: f.y, width: f.w, height: f.h, fill: FC.stairs, stroke: '#4a3a2a', 'stroke-width': 0.05 }, fg); for (let y = f.y + 0.3; y < f.y + f.h; y += 0.3) sv('line', { x1: f.x, y1: y, x2: f.x + f.w, y2: y, stroke: '#4a3a2a', 'stroke-width': 0.03 }, fg); }
      else if (f.t === 'bed') { sv('rect', { x: f.x, y: f.y, width: f.w, height: f.h, rx: 0.1, fill: FC.bed, stroke: '#4a3a2a', 'stroke-width': 0.05 }, fg); sv('rect', { x: f.x + 0.15, y: f.y + 0.1, width: f.w - 0.3, height: 0.4, fill: '#fff' }, fg); }
      else if (f.t === 'hearth' || f.t === 'forge') { sv('rect', { x: f.x, y: f.y, width: f.w, height: f.h, fill: FC[f.t], stroke: '#2b2118', 'stroke-width': 0.06 }, fg); sv('circle', { cx: f.x + f.w / 2, cy: f.y + f.h / 2, r: Math.min(f.w, f.h) * 0.28, fill: '#e2763a' }, fg); }
      else sv('rect', { x: f.x, y: f.y, width: f.w, height: f.h, fill: FC[f.t] || '#b68a5a', stroke: '#4a3a2a', 'stroke-width': 0.05 }, fg);
    }
    for (const r of I.rooms) sv('rect', { x: r.x, y: r.y, width: r.w, height: r.h, fill: 'none', stroke: '#3b2e22', 'stroke-width': 0.22 }, isvg);
    sv('rect', { x: 0, y: 0, width: I.W, height: I.H, fill: 'none', stroke: '#2b2118', 'stroke-width': 0.4 }, isvg);
    for (const d of I.doors) { const w = d.v ? 0.5 : 1.0, h = d.v ? 1.0 : 0.6; sv('rect', { x: d.x - w / 2, y: d.y - h / 2, width: w, height: h, fill: '#e7d3ac' }, isvg); sv('path', { d: d.v ? `M${d.x} ${d.y - 0.5}A1 1 0 0 1 ${d.x + 0.9} ${d.y + 0.4}` : `M${d.x - 0.5} ${d.y}A1 1 0 0 0 ${d.x + 0.4} ${d.y - 0.9}`, fill: 'none', stroke: '#6b5a45', 'stroke-width': 0.04 }, isvg); }
    for (const r of I.rooms) { const t = sv('text', { x: r.x + r.w / 2, y: r.y + r.h - 0.35, class: 'iroom' }, isvg); t.textContent = r.name; }
    // where the people are
    const roomFor = (p, k) => { const want = /keeper|Innkeeper|Lord|Ruler|Mayor|Guildmaster|priest|Smith|Shopkeeper|Alchemist|Healer|Captain|Miller|Merchant|Harbormaster|Fence|warden|Dock/i.test(p.role) ? 0 : /Cook/.test(p.role) ? I.rooms.findIndex((r) => /Kitchen/.test(r.name)) : -1; return I.rooms[want >= 0 ? want : Math.floor(rnd() * I.rooms.length)] || I.rooms[0]; };
    const pg = sv('g', { class: 'ipeople' }, isvg);
    if (floor === 0 || (floor > 0 && P.length > 2)) P.forEach((p, k) => { const r = roomFor(p, k), x = r.x + 0.8 + rnd() * Math.max(0.2, r.w - 1.6), y = r.y + 0.8 + rnd() * Math.max(0.2, r.h - 1.8); const g = sv('g', { transform: `translate(${x.toFixed(2)} ${y.toFixed(2)})` }, pg); sv('circle', { r: 0.42, fill: k ? '#3d7a6a' : '#a8322a', stroke: '#fff6e0', 'stroke-width': 0.08 }, g); const t = sv('text', { y: 0.02 }, g); t.textContent = p.name[0]; const tt = sv('title', {}, g); tt.textContent = p.name + ' — ' + p.role; });
    // scale bar: 5 m
    const sb = sv('g', { transform: `translate(0 ${I.H + 0.9})` }, isvg); sv('rect', { width: 5, height: 0.15, fill: '#2b2118' }, sb); const st = sv('text', { x: 5.3, y: 0.15, class: 'iscale' }, sb); st.textContent = '5 m (about 15 ft, 3 squares)';
  }
  function focusB(i) { const B = curG.bl[i]; if (!B) return; tsel = i; const w = Math.min(tv.w, curG.Rt * 1.2); tv.h = tv.h * w / tv.w; tv.w = w; tv.x = B.x - tv.w / 2; tv.y = B.y - tv.h / 2; setVB(); drawTown(); townSide(); }
  function fitTown() { const r = tsvg.getBoundingClientRect(), V = curG.Rt * 1.7, asp = Math.max(0.3, r.width / Math.max(1, r.height)); tv.w = asp >= 1 ? V * 2 * asp : V * 2; tv.h = asp >= 1 ? V * 2 : V * 2 / asp; tv.x = -tv.w / 2; tv.y = -tv.h / 2; setVB(); }
  function openTown(b) {
    curTown = b; curG = genTown(b); tsel = -1; anchorTown();
    for (const S of sitesFor(b[0])) { const B = curG.bl[S.bi]; if (B && Math.hypot(B.x - S.x, B.y - S.y) < 4) continue; let bi = -1, bd = Infinity; curG.bl.forEach((Q, i) => { const d = Math.hypot(Q.x - S.x, Q.y - S.y); if (d < bd) { bd = d; bi = i; } }); S.bi = bi; }
    townEl.hidden = false; card.hidden = true; tipOff();
    requestAnimationFrame(() => { fitTown(); drawTown(); townSide(); });
  }
  $('#tclose').addEventListener('click', () => { townEl.hidden = true; curTown = null; });
  addEventListener('keydown', (e) => { if (e.key !== 'Escape' || townEl.hidden) return; if (!tinner.hidden) { tinner.hidden = true; curInt = null; } else townEl.hidden = true; });
  // pan and zoom the plan
  {
    const pts = new Map(); let moved = 0, pinch = 0;
    const toW = (cx, cy) => { const r = tsvg.getBoundingClientRect(); return [tv.x + (cx - r.left) / r.width * tv.w, tv.y + (cy - r.top) / r.height * tv.h]; };
    const zoomAt = (f, cx, cy) => { const [wx, wy] = toW(cx, cy), nw = clamp(tv.w * f, 40, curG.V * 2.4); const k = nw / tv.w; tv.x = wx - (wx - tv.x) * k; tv.y = wy - (wy - tv.y) * k; tv.w = nw; tv.h *= k; setVB(); drawTown(); };
    tsvg.addEventListener('wheel', (e) => { e.preventDefault(); zoomAt(Math.exp(clamp(e.deltaY, -100, 100) * 0.0025), e.clientX, e.clientY); }, { passive: false });
    tsvg.addEventListener('pointerdown', (e) => { tsvg.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; });
    tsvg.addEventListener('pointermove', (e) => {
      if (!pts.has(e.pointerId)) { const t = e.target.closest && e.target.closest('[data-i]'); if (t) { const B = curG.bl[+t.dataset.i], S = sitesFor(curTown[0]).find((s) => s.bi === +t.dataset.i); ttip.textContent = (S ? S.name + ' · ' : '') + (B.name || B.kind) + (B.name ? ' · ' + B.kind : ''); ttip.style.transform = `translate(${e.clientX + 14}px,${e.clientY + 14}px)`; ttip.classList.add('on'); } else ttip.classList.remove('on'); return; }
      const p = pts.get(e.pointerId), dx = e.clientX - p[0], dy = e.clientY - p[1]; pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size === 2) { const [a, c] = [...pts.values()], d = Math.hypot(a[0] - c[0], a[1] - c[1]); if (pinch) zoomAt(pinch / d, (a[0] + c[0]) / 2, (a[1] + c[1]) / 2); pinch = d; moved += 10; return; }
      moved += Math.abs(dx) + Math.abs(dy); const r = tsvg.getBoundingClientRect(); tv.x -= dx / r.width * tv.w; tv.y -= dy / r.height * tv.h; setVB(); ttip.classList.remove('on');
    });
    const up = (e) => { const was = pts.has(e.pointerId); pts.delete(e.pointerId); if (pts.size < 2) pinch = 0; if (was && moved < 5 && e.type === 'pointerup') { const t = document.elementFromPoint(e.clientX, e.clientY), hit = t && t.closest && t.closest('[data-i]'); tsel = hit ? +hit.dataset.i : -1; drawTown(); townSide(); } if (moved >= 5) drawTown(); };
    tsvg.addEventListener('pointerup', up); tsvg.addEventListener('pointercancel', up); tsvg.addEventListener('pointerleave', () => ttip.classList.remove('on'));
    $('#tfit').addEventListener('click', () => { fitTown(); drawTown(); });
    $('#tdistb').addEventListener('click', () => { TOWNOPT.districts = !TOWNOPT.districts; $('#tdistb').classList.toggle('on', TOWNOPT.districts); $('#tdistb').setAttribute('aria-pressed', String(TOWNOPT.districts)); drawTown(); });
    new ResizeObserver(() => { if (curG) { const r = tsvg.getBoundingClientRect(); tv.h = tv.w * r.height / Math.max(1, r.width); setVB(); drawTown(); } }).observe(tsvg);
  }

  // ---- saved game locations inside towns
  const SITES = new Map();
  const sitesFor = (burg) => [...SITES.values()].filter((s) => s.burg === burg).sort((p, q) => p.name.localeCompare(q.name));
  function saveSite(S) {
    if (!canWrite) return; SITES.set(S.id, S);
    if (!db) { localSet('artheria-sites', [...SITES.values()]); return; }
    writeDoc('sites/' + S.id, () => { const c = SITES.get(S.id); return c ? { burg: c.burg, bi: c.bi, x: c.x, y: c.y, name: c.name, kind: c.kind } : null; });
  }
  function delSite(S) { SITES.delete(S.id); if (!db) { localSet('artheria-sites', [...SITES.values()]); return; } writeDoc('sites/' + S.id, () => null); }
  function startSites() {
    const apply = (list) => { SITES.clear(); for (const v of list) if (v && Number.isInteger(v.burg) && Number.isFinite(+v.x)) { if (v.note) oldNotes.push(['site', v.id, String(v.note).slice(0, 2000)]); SITES.set(v.id, { id: v.id, burg: v.burg, bi: Number.isInteger(v.bi) ? v.bi : -1, x: +v.x, y: +v.y, name: String(v.name || 'Unnamed').slice(0, 60), kind: SITE_KINDS.includes(v.kind) ? v.kind : 'Other', note: '' }); } migrateNotes(); if (curTown && !townEl.hidden) { drawTown(); townSide(); } };
    if (!db) { apply(localGet('artheria-sites', [])); return; }
    db.collection('sites').onSnapshot((snap) => apply(snap.docs.filter((d) => d.exists).map((d) => ({ id: d.id, ...d.data() }))), () => {});
  }

