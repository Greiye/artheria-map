  // ---------------------------------------------------------------- shared store and the world
  const within = (p, ms) => Promise.race([Promise.resolve(p).catch(() => null), new Promise((r) => setTimeout(() => r(null), ms))]);
  const cl = window.claude && typeof window.claude.use === 'function' ? window.claude : null;
  const db = cl ? await within(cl.use('db'), 4000) : null;
  const who = cl ? await within(cl.use('user'), 2500) : null;
  let canWrite = true;
  if (db && who) { const ce = await within(who.canEdit(), 2500); if (ce === false) canWrite = false; }
  const assets = cl && canWrite ? await within(cl.use('assets'), 2500) : null;
  let worldDoc = null, D = null, worldFrom = 'built-in map';
  if (db) { const ws = await within(db.doc('world/main').get(), 4000); if (ws && ws.exists) worldDoc = ws.data(); }
  if (worldDoc && typeof worldDoc.asset === 'string' && /^[0-9a-f]{32}$/.test(worldDoc.asset)) {
    try { const r = await fetch('/_blob/' + worldDoc.asset); if (r.ok) { D = await r.json(); worldFrom = 'imported map'; } } catch (e) {}
  }
  if (!D && !db) { try { const s = localStorage.getItem('artheria-world'); if (s) { D = JSON.parse(s); worldFrom = 'imported map (this browser)'; } } catch (e) {} }
  if (!D || D.v !== 2) { D = await World.builtIn(); worldFrom = 'built-in map'; }
  const T = World.build(D);
  const MAPW = T.MAPW, MAPH = T.MAPH;

