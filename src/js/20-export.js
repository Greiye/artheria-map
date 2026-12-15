  // ---------------------------------------------------------------- export: locations as game data
  const dl = cl ? within(cl.use('downloads'), 3000) : Promise.resolve(null);
  $('#export').addEventListener('click', async () => {
    const out = { world: NAMES.get('world') || 'Artheria', aka: 'Eteria', source: 'Azgaar Fantasy Map Generator', hexMiles: HEX_MI, exportedAt: new Date().toISOString(), locations: [] };
    for (const L of LOCS.values()) {
      const [x, y] = T.fromAz(L.ax, L.ay), ll = T.lonlat(x, y), c = T.nearest(x, y), C = D.cells;
      const item = { id: L.id, name: locName(L), kind: L.kind, hex: hexAt(x, y).ref, lat: +(ll[1] * 180 / Math.PI).toFixed(3), lon: +(ll[0] * 180 / Math.PI).toFixed(3), azgaar: { x: +L.ax.toFixed(2), y: +L.ay.toFixed(2) },
        biome: D.biomes[C.b[c]] ? D.biomes[C.b[c]][0] : '', state: C.s[c] ? stateName(C.s[c]) : '', province: C.p[c] ? provinceName(C.p[c]) : '', culture: C.c[c] ? cultureName(C.c[c]) : '', religion: C.r[c] ? religionName(C.r[c]) : '', elevationFt: Math.round(T.feet(T.elev(x, y)) / 10) * 10 };
      if (L.burg != null && burgById.has(L.burg)) { item.town = townFacts(burgById.get(L.burg)); item.town.sites = sitesFor(L.burg).map(({ id, name, kind, x, y, note }) => ({ id, name, kind, x, y, note })); }
      out.locations.push(item);
    }
    out.townSites = {}; for (const S of SITES.values()) { const nmB = burgName(S.burg) || String(S.burg); (out.townSites[nmB] = out.townSites[nmB] || []).push({ id: S.id, name: S.name, kind: S.kind, x: S.x, y: S.y, note: privGet('site.' + S.id) || '' }); }
    out.towns = {};
    for (const bid of new Set([...[...SITES.values()].map((x) => x.burg), ...[...HOOKS.values()].map((x) => x.burg)])) {
      const b = burgById.get(bid); if (!b) continue; const G = genTown(b), nmB = burgName(bid);
      out.towns[nmB] = { facts: townFacts(b), sites: sitesFor(bid).map((S) => ({ name: S.name, kind: S.kind, note: privGet('site.' + S.id) || '', people: S.bi >= 0 ? peopleOf(G, b, S.bi).map(({ name, role, age, trait, want, secret, note }) => ({ name, role, age, trait, want, secret, note: note || '' })) : [] })), hooks: [...HOOKS.values()].filter((h) => h.burg === bid).map((h) => ({ text: h.text, status: h.status })) };
    }
    out.interiors = [...new Set([...INTS.keys(), ...[...PRIV.keys()].filter((k) => k.startsWith('room.')).map((k) => k.slice(5))])].map((k) => { const [bu, x, y, lv] = k.split('_').map(Number), b = burgById.get(bu); let nm = ''; if (b) { let bd = 8; for (const B of genTown(b).bl) { const d = Math.hypot(B.x - x, B.y - y); if (d < bd) { bd = d; nm = B.name || B.kind; } } } return { town: b ? burgName(bu) : String(bu), building: nm, level: lv, roomNotes: privGet('room.' + k) || {}, furniture: (INTS.get(k) || {}).F || null }; });
    out.factions = D.states.map((st, i) => i && st ? { name: stateName(i), fullName: st[2], form: st[11] || st[4], capital: burgById.has(st[3]) ? burgName(st[3]) : '', population: Math.round((st[7] + st[8]) * 1000), court: courtOf(i), forces: (ARMY.get(i) || []).map((m) => ({ name: m[1], total: m[4], units: m[5], naval: !!m[6], note: m[7] })), relations: Object.fromEntries((st[6] || []).map((r, j) => [j && j !== i ? stateName(j) : '', r]).filter(([k, r]) => k && r && r !== 'x')) } : null).filter(Boolean);
    out.history = { year: CAL.year, era: CAL.era, events: D.events.map((e) => ({ type: e[0], name: e[1], start: e[2], end: e[3], sideA: e[4].map(stateName), sideB: e[5].map(stateName) })) };
    const data = JSON.stringify(out, null, 2), filename = (out.world.replace(/[^\w-]+/g, '-') || 'world') + '-locations.json';
    const d = await dl;
    if (d) { try { await d.save({ filename, data }); return; } catch (e) { if (e && e.code === 'not_granted') { note('Downloads are turned off for this page.'); return; } } }
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' })); a.download = filename; document.body.appendChild(a); a.click(); a.remove();
  });

