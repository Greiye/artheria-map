  // ---------------------------------------------------------------- travel
  // Cheapest path over Azgaar's cells, in days: roads 24 mi a day (D&D normal pace), trails 18,
  // open country 16 slowed by biome and mountains, ships 30 (48 on sea lanes), half a day to board.
  const routeEdge = new Map();
  for (const r of D.routes) { const sp = r[0] === 'roads' ? 24 : r[0] === 'searoutes' ? 48 : 18; for (let i = 1; i < r[1].length; i++) { const a = r[1][i - 1][2], b = r[1][i][2]; if (a === b) continue; const k = a < b ? a + ',' + b : b + ',' + a; routeEdge.set(k, Math.max(routeEdge.get(k) || 0, sp)); } }
  const BIOME_PACE = [1, 0.7, 0.7, 1, 1, 0.75, 0.75, 0.5, 0.6, 0.7, 0.7, 0.35, 0.45];
  function plan(ax, ay, bx, by) {
    const C = D.cells, s = T.nearest(ax, ay), g = T.nearest(bx, by), n = C.h.length;
    const dist = new Float64Array(n).fill(Infinity), prev = new Int32Array(n).fill(-1), how = new Uint8Array(n);
    const heap = [[0, s]]; dist[s] = 0;
    const push = (e) => { heap.push(e); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const t = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (;;) { const a = 2 * i + 1, b = a + 1; let m = i; if (a < heap.length && heap[a][0] < heap[m][0]) m = a; if (b < heap.length && heap[b][0] < heap[m][0]) m = b; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return t; };
    const hg = (k) => Math.hypot(T.cx[k] - T.cx[g], T.cy[k] - T.cy[g]) * D.mi / 48;
    while (heap.length) {
      const [f, u] = pop(); if (u === g) break; if (f - hg(u) > dist[u] + 1e-9) continue;
      for (const v of C.n[u]) {
        if (v == null || v >= n) continue;
        const mi = Math.hypot(T.cx[u] - T.cx[v], T.cy[u] - T.cy[v]) * D.mi, key = u < v ? u + ',' + v : v + ',' + u, re = routeEdge.get(key), wu = C.h[u] < 20, wv = C.h[v] < 20;
        let pace, md;
        if (re) { pace = re; md = re === 48 ? 2 : 0; } else if (wu || wv) { pace = 30; md = 2; } else { pace = 16 * (BIOME_PACE[C.b[v]] || 0.7) * (C.h[v] > 62 ? 0.6 : 1); md = 1; }
        const nd = dist[u] + mi / pace + (wu !== wv ? 0.5 : 0);
        if (nd < dist[v]) { dist[v] = nd; prev[v] = u; how[v] = md; push([nd + hg(v), v]); }
      }
    }
    if (!Number.isFinite(dist[g])) return null;
    const cells = []; for (let k = g; k >= 0; k = prev[k]) cells.unshift(k);
    const miles = [0, 0, 0];
    for (let i = 1; i < cells.length; i++) miles[how[cells[i]]] += Math.hypot(T.cx[cells[i]] - T.cx[cells[i - 1]], T.cy[cells[i]] - T.cy[cells[i - 1]]) * D.mi;
    return { days: dist[g], miles, pts: [[ax, ay], ...cells.slice(1, -1).map((k) => [T.cx[k], T.cy[k]]), [bx, by]] };
  }
  const tripEl = $('#trip');
  const days = (d) => (d < 1 ? Math.max(1, Math.round(d * 24)) + ' hours' : (Math.round(d * 2) / 2) + ' days');
  function setRoute(pts) { RT = pts; repaintBase(); }
  function pickTrip(id) {
    if (!trip.from || trip.to) { trip.from = id; trip.to = null; } else if (id !== trip.from) trip.to = id;
    for (const L of LOCS.values()) upsertPin(L);
    const A = LOCS.get(trip.from), B = trip.to && LOCS.get(trip.to);
    if (!B) { tripEl.textContent = 'From ' + locName(A) + ': pick where to with ⇢'; setRoute([]); return; }
    const a = T.fromAz(A.ax, A.ay), b = T.fromAz(B.ax, B.ay), r = plan(a[0], a[1], b[0], b[1]);
    if (!r) { tripEl.textContent = 'No way found from ' + locName(A) + ' to ' + locName(B) + '.'; setRoute([]); return; }
    const mi = (v) => T.fmt(Math.round(v / 10) * 10);
    const parts = [['road', r.miles[0]], ['country', r.miles[1]], ['sea', r.miles[2]]].filter((p) => p[1] > 5).map((p) => mi(p[1]) + ' mi ' + p[0]);
    tripEl.textContent = locName(A) + ' → ' + locName(B) + ': ' + days(r.days) + ' · ' + mi(r.miles[0] + r.miles[1] + r.miles[2]) + ' mi (' + parts.join(', ') + ')';
    setRoute(r.pts);
  }
  const jBtn = $('#journey'); if (!D.journeys.length) jBtn.hidden = true;
  let jIdx = -1;
  jBtn.addEventListener('click', () => {
    jIdx = (jIdx + 1) % D.journeys.length; const J = D.journeys[jIdx];
    trip.from = trip.to = null; for (const L of LOCS.values()) upsertPin(L);
    const pts = []; for (const sg of J[2]) for (const p of sg[2]) pts.push(p);
    let len = 0; for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    tripEl.textContent = J[0] + (J[1] ? ' (' + J[1] + ')' : '') + ': ' + J[2].length + ' legs, ' + T.fmt(Math.round(len * D.mi / 10) * 10) + ' mi. ' + J[2].map((s) => s[0]).join(' → ');
    setRoute(pts);
  });
  $('#cleartrip').addEventListener('click', () => { trip.from = trip.to = null; for (const L of LOCS.values()) upsertPin(L); tripEl.textContent = 'Use ⇢ on two locations to plan a trip.'; setRoute([]); });

