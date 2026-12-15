  // ---------------------------------------------------------------- factions: rulers, armies and relations by year
  const TITLES = [[/Empire/, 'Emperor', 'Empress'], [/Kingdom|Realm/, 'King', 'Queen'], [/Grand Duchy/, 'Grand Duke', 'Grand Duchess'], [/Duchy/, 'Duke', 'Duchess'], [/Principality/, 'Prince', 'Princess'], [/Exarchate/, 'Exarch', 'Exarch'], [/Patriarchate/, 'Patriarch', 'Matriarch'], [/Theocracy|Diocese|Bishopric/, 'High Priest', 'High Priestess'], [/Shamanate/, 'High Shaman', 'High Shaman'],
    [/Caliphate/, 'Caliph', 'Caliph'], [/Sultanate/, 'Sultan', 'Sultana'], [/Khanate|Horde/, 'Khan', 'Khatun'], [/Junta/, 'General', 'General'], [/Republic/, 'First Consul', 'First Consul'], [/Confederation|Union|League/, 'High Chancellor', 'High Chancellor'], [/Tribe/, 'Chieftain', 'Chieftain'], [/Marches|County/, 'Count', 'Countess']];
  const EPI = ['the Bold', 'the Wise', 'the Young', 'the Pious', 'the Stern', 'the Fair', 'the Elder', 'Ironhand', 'the Just', 'the Lame', 'the Unready', 'the Great', 'the Builder', 'the Quiet', 'Oathkeeper', 'the Red'];
  const NUMS = ['', ' II', ' III', ' IV', ' V', ' VI', ' VII'];
  const nameBase = (cul) => D.names[(D.cultures[cul] || [])[2]] || Object.values(D.names)[0] || [[], [], []];
  function courtOf(i) {
    const st = D.states[i]; if (!st || !i) return [];
    const r = rng('court:' + i + ':' + st[0]), pk = (a) => a[Math.floor(r() * a.length)], nb = nameBase(st[9]);
    const person = (fem) => { const L = nb[fem ? 1 : 0].length ? nb[fem ? 1 : 0] : nb[0].length ? nb[0] : ['Aren', 'Mira']; return pk(L); };
    const form = st[11] || st[4] || '', T2 = TITLES.find((t) => t[0].test(form)) || [null, 'Ruler', 'Ruler'];
    const fem = r() < 0.4, ruler = person(fem), house = nb[2].length ? pk(nb[2]) : stateName(i);
    const hereditary = !/Republic|Junta|Confederation|Union|Theocracy|Patriarchate|Exarchate|Shamanate|Tribe/.test(form);
    const out = [{ role: T2[fem ? 2 : 1], name: ruler + (hereditary ? NUMS[Math.floor(r() * 4)] : '') + ' ' + pk(EPI), note: hereditary ? 'of House ' + house : 'chosen by ' + (/Theocracy|Patriarchate|Exarchate|Shamanate/.test(form) ? 'the clergy' : /Junta/.test(form) ? 'the officers' : /Tribe/.test(form) ? 'the elders' : 'the council') }];
    if (hereditary) { const hf = r() < 0.5; out.push({ role: 'Heir', name: person(hf), note: (hf ? 'daughter' : 'son') + ' of the ' + T2[fem ? 2 : 1].toLowerCase() }); }
    const mf = r() < 0.3; out.push({ role: 'Marshal', name: person(mf), note: 'commands the armies' });
    const sf = r() < 0.5; out.push({ role: pk(['Spymaster', 'Chancellor', 'Treasurer', 'Court mage']), name: person(sf), note: pk(['loyal, for now', 'ambitious', 'in debt to a rival state', 'secretly devout', 'the real power behind the throne', 'well liked by the people']) });
    return out;
  }
  // relations of one state at a year: wars active that year override today's relations
  function relAt(i, y) {
    const rel = ((D.states[i] && D.states[i][6]) || []).slice();
    if (!histOn || y === CAL.year) return rel;
    for (let j = 1; j < rel.length; j++) if (rel[j] === 'Enemy' && D.events.some((e) => e[0] !== 'vassalage' && activeAt(e, CAL.year) && !activeAt(e, y) && ((e[4].includes(i) && e[5].includes(j)) || (e[5].includes(i) && e[4].includes(j))))) rel[j] = 'Rival';
    for (const e of D.events) {
      if (!activeAt(e, y)) continue;
      const A = e[4], Bs = e[5], inA = A.includes(i), inB = Bs.includes(i); if (!inA && !inB) continue;
      if (e[0] === 'vassalage') { for (const j of inA ? Bs : A) rel[j] = inA ? 'Vassal' : 'Suzerain'; continue; }
      for (const j of inA ? Bs : A) rel[j] = 'Enemy'; for (const j of inA ? A : Bs) if (j !== i) rel[j] = 'Ally';
    }
    return rel;
  }
  // state statistics
  const cellArea = MAPW * MAPH * D.mi * D.mi / D.cells.h.length;
  const ST = D.states.map(() => ({ cells: 0, prov: new Set(), burgs: 0 }));
  for (let c = 0; c < D.cells.h.length; c++) { const s = D.cells.s[c]; if (D.cells.h[c] >= 20 && ST[s]) { ST[s].cells++; if (D.cells.p[c]) ST[s].prov.add(D.cells.p[c]); } }
  for (const b of D.burgs) if (ST[b[4]]) ST[b[4]].burgs++;
  const ARMY = new Map(); for (const m of D.military || []) { if (!ARMY.has(m[0])) ARMY.set(m[0], []); ARMY.get(m[0]).push(m); }
  const facSelEl = $('#facsel'), facBox = $('#facbox');
  let facSel = dipSel;
  for (const i of D.states.map((s, i) => i).filter((i) => i).sort((p, q) => stateName(p).localeCompare(stateName(q)))) { const o = document.createElement('option'); o.value = i; o.textContent = stateName(i) + (D.states[i][11] ? ' · ' + D.states[i][11] : ''); facSelEl.appendChild(o); }
  facSelEl.value = facSel;
  facSelEl.addEventListener('change', () => selectFaction(+facSelEl.value, true));
  function selectFaction(i, fly) {
    facSel = i; facSelEl.value = i; paintFaction();
    if (mode === 'diplomacy') { dipSel = i; repaintBase(); paintLegend(); }
    if (fly) { const cap = D.states[i] && burgById.get(D.states[i][3]); if (cap) flyTo(cap[2], cap[3]); }
  }
  function paintFaction() {
    const i = facSel, st = D.states[i]; facBox.textContent = ''; if (!st) return;
    const S = ST[i], cap = burgById.get(st[3]), pop = Math.round((st[7] + st[8]) * 1000);
    el('div', 'fname', st[2] || stateName(i), facBox);
    el('div', 'small', [st[11] || st[4], cap ? 'capital ' + burgName(cap[0]) : '', cultureName(st[9])].filter(Boolean).join(' · '), facBox);
    const g = el('div', 'fstats', null, facBox);
    for (const [k, v] of [['Population', T.fmt(pop)], ['Area', T.fmt(Math.round(S.cells * cellArea / 100) * 100) + ' mi²'], ['Provinces', S.prov.size], ['Towns', S.burgs], ['Urban', Math.round(st[7] / Math.max(0.001, st[7] + st[8]) * 100) + '%'], ['Army', T.fmt((ARMY.get(i) || []).reduce((a, m) => a + m[4], 0))]]) { const d = el('div', '', null, g); el('span', '', k, d); el('b', '', String(v), d); }
    el('div', 'eyebrow tsec', 'Court', facBox);
    for (const p of courtOf(i)) { const d = el('div', 'frow', null, facBox); el('b', '', p.name, d); el('span', '', ' · ' + p.role + ', ' + p.note, d); }
    const rel = relAt(i, histYear), wars = D.events.filter((e) => activeAt(e, histYear) && (e[4].includes(i) || e[5].includes(i)));
    el('div', 'eyebrow tsec', 'Relations' + (histOn ? ' in ' + yearTxt(histYear) : ' now'), facBox);
    const groups = {}; rel.forEach((v, j) => { if (j && j !== i && v && v !== 'x') (groups[v] = groups[v] || []).push(j); });
    for (const r of REL_ORDER) { if (!groups[r]) continue; const d = el('div', 'lg lgwide', null, facBox); const c = el('i', '', null, d); c.style.background = REL_COL[r]; const t = el('span', '', r + ': ' + groups[r].map(stateName).join(', '), d); t.title = t.textContent; }
    if (wars.length) { el('div', 'eyebrow tsec', 'At war', facBox); for (const e of wars) el('div', 'frow', (e[0] === 'vassalage' ? '♛ ' : '⚔ ') + e[1] + ' (' + (e[2] != null ? e[2] : '?') + '–' + (e[3] != null ? e[3] : 'now') + ')', facBox); }
    const reg = (ARMY.get(i) || []).slice().sort((p, q) => q[4] - p[4]);
    el('div', 'eyebrow tsec', 'Forces (' + reg.length + ')', facBox);
    const rl = el('div', 'tlist', null, facBox);
    for (const m of reg) {
      const r = el('button', 'trow', null, rl); r.type = 'button'; el('b', '', (m[6] ? '⚓ ' : '⚔ ') + m[1], r);
      el('span', '', ' · ' + T.fmt(m[4]) + ' · ' + Object.entries(m[5]).filter(([, n]) => n > 0).sort((p, q) => q[1] - p[1]).map(([u, n]) => T.fmt(n) + ' ' + u).join(', '), r);
      r.title = m[7] || ''; r.onclick = () => { flyTo(m[2], m[3]); if (!LAYERS.armies) $('#toggles [data-layer="armies"]').click(); };
    }
    if (!reg.length) el('p', 'small', 'No standing forces on the map.', rl);
  }
  // regiments on the map
  for (const m of D.military || []) { const e2 = document.createElement('div'); e2.className = 'lbl army' + (m[6] ? ' navy' : ''); e2.textContent = (m[6] ? '⚓ ' : '⚔ ') + (m[4] >= 1000 ? (m[4] / 1000).toFixed(1) + 'k' : m[4]); e2.style.display = 'none'; e2.title = m[1]; labelsEl.appendChild(e2); labels.push({ el: e2, x: m[2], y: m[3], tier: m[4] > 6000 ? 0 : 1, kind: 'army', id: m[0], shown: false }); }
  paintFaction();
  paintEvents = ((f) => function () { f(); paintFaction(); if (mode === 'diplomacy') paintLegend(); })(paintEvents);

