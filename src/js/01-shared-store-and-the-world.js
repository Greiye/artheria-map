  // ---------------------------------------------------------------- shared store and the world
  const within = (p, ms) => Promise.race([Promise.resolve(p).catch(() => null), new Promise((r) => setTimeout(() => r(null), ms))]);
  const cl = window.claude && typeof window.claude.use === 'function' ? window.claude : null;
  const db = cl ? await within(cl.use('db'), 4000) : null;
  const who = cl ? await within(cl.use('user'), 2500) : null;
  let canWrite = !GAME;
  if (db && who) { const ce = await within(who.canEdit(), 2500); if (ce === false) canWrite = false; }
  const assets = cl && canWrite ? await within(cl.use('assets'), 2500) : null;
  let worldDoc = null, D = null, worldFrom = 'built-in map';
  if (db) { const ws = await within(db.doc('world/main').get(), 4000); if (ws && ws.exists) worldDoc = ws.data(); }
  if (worldDoc && typeof worldDoc.asset === 'string' && /^[0-9a-f]{32}$/.test(worldDoc.asset)) {
    try { const r = await fetch('/_blob/' + worldDoc.asset); if (r.ok) { D = await r.json(); worldFrom = 'imported map'; } } catch (e) {}
  }
  if (!D && !db && !GAME) { try { const s = localStorage.getItem('artheria-world'); if (s) { D = JSON.parse(s); worldFrom = 'imported map (this browser)'; } } catch (e) {} }
  if (!D || D.v !== 2) { D = await World.builtIn(); worldFrom = 'built-in map'; }
  // planet size: Azgaar's map coordinates imply one planet; k scales its radius, so the same map covers fewer degrees of a bigger world
  const EARTH_CIRC = 24901, BASE_GEO = { ...D.geo };
  const baseCirc = 360 * D.H * D.mi / Math.max(1e-6, BASE_GEO.latN - BASE_GEO.latS);
  let planetK = 1;
  try {
    let pv = null;
    if (db) { const ps = await within(db.doc('world/planet').get(), 3000); if (ps && ps.exists) pv = ps.data(); }
    else if (!GAME) { const s = localStorage.getItem('artheria-planet'); if (s) pv = JSON.parse(s); }
    if (pv && Number.isFinite(pv.k)) planetK = Math.min(8, Math.max(0.5, pv.k));
  } catch (e) {}
  if (planetK !== 1) {
    const lc = (BASE_GEO.latN + BASE_GEO.latS) / 2, hl = (BASE_GEO.latN - BASE_GEO.latS) / 2 / planetK, oc = (BASE_GEO.lonW + BASE_GEO.lonE) / 2, hw = (BASE_GEO.lonE - BASE_GEO.lonW) / 2 / planetK;
    const lcc = Math.min(89 - hl, Math.max(-89 + hl, lc));
    D.geo = { lonW: oc - hw, lonE: oc + hw, latN: lcc + hl, latS: lcc - hl };
  }
  const T = World.build(D);
  const MAPW = T.MAPW, MAPH = T.MAPH;

