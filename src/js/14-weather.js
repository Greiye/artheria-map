  // ---------------------------------------------------------------- weather: fronts that drift over Azgaar's climate
  // Computed on the CPU into a small texture each in-world hour, so what you see and what the hover card says agree.
  const WX = 384, WY = Math.max(64, Math.round(384 * MAPH / MAPW));
  const wxTemp = new Float32Array(WX * WY), wxPrec = new Float32Array(WX * WY), wxBiome = new Uint8Array(WX * WY), wxLat = new Float32Array(WY);
  for (let j = 0; j < WY; j++) { wxLat[j] = T.lonlat(0, (j + 0.5) / WY * MAPH)[1]; for (let i = 0; i < WX; i++) { const c = T.nearest((i + 0.5) / WX * MAPW, (j + 0.5) / WY * MAPH), k = j * WX + i; wxTemp[k] = D.cells.tp ? D.cells.tp[c] : 15; wxPrec[k] = D.cells.pr ? D.cells.pr[c] : 20; wxBiome[k] = D.cells.b[c]; } }
  const wxData = new Uint8Array(WX * WY * 4), wxTex = new THREE.DataTexture(wxData, WX, WY, THREE.RGBAFormat, THREE.UnsignedByteType);
  wxTex.magFilter = wxTex.minFilter = THREE.LinearFilter;
  const vnJ = (() => { const hs = (x, y) => { let h = (x * 374761393 + y * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
    const vn = (x, y) => { const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy); const a = hs(ix, iy), b = hs(ix + 1, iy), c = hs(ix, iy + 1), d = hs(ix + 1, iy + 1); return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy; };
    return (x, y, o) => { let s = 0, a = 0.5, f = 1, n = 0; for (let i = 0; i < o; i++) { s += a * vn(x * f, y * f); n += a; a *= 0.5; f *= 2.03; } return s / n; }; })();
  const WMONTHS = ['Deepwinter', 'Thawing', 'Rainfall', 'Greening', 'Blossom', 'Highsun', 'Midsummer', 'Harvest', 'Leaffall', 'Mistmonth', 'Frostfall', 'Longnight'];
  let wDay = 150;                          // day of the year, 0..359; the hour comes from the Time slider
  const wTime = () => wDay + tod / 24;
  const seasonOff = (lat) => { const A = 1.5 + 14 * Math.abs(lat * 180 / Math.PI) / 60; return A * Math.cos(2 * Math.PI * (wDay + tod / 24 - 196) / 360) * (lat >= 0 ? 1 : -1); };
  // weather at one sample: {cloud, wet, temp °C, fog, dust, wind [x,y] mph}
  function wxSample(i, j, t, needWind) {
    const k = j * WX + i, u = i / WX * 7.5, v = j / WY * 3.7, p = clamp(wxPrec[k] / 90, 0, 1);
    const s = vnJ(u + t * 0.16, v - t * 0.03, 4) * 0.85 + vnJ(u * 3.1 - t * 0.5, v * 3.1, 2) * 0.15;
    const hour = tod, temp = wxTemp[k] + seasonOff(wxLat[j]) + 4 * Math.sin(2 * Math.PI * (hour - 9) / 24) - 4 * clamp((s - 0.5) * 2, 0, 1);
    const wet = smooth(0.62 - 0.22 * p, 0.86 - 0.18 * p, s), cloud = smooth(0.42 - 0.12 * p, 0.66, s);
    const fog = (hour > 3 && hour < 10 ? 1 : 0) * smooth(0.45, 0.8, p) * (1 - cloud) * smooth(0.3, 0.5, vnJ(u * 4 + 9, v * 4, 2));
    const dust = (wxBiome[k] === 1 || wxBiome[k] === 2) ? smooth(0.66, 0.85, vnJ(u * 2 + t * 0.4, v * 2 + 5, 3)) * (1 - wet) : 0;
    let wind = null;
    if (needWind) { const gx = vnJ(u + 0.02 + t * 0.16, v - t * 0.03, 3) - vnJ(u - 0.02 + t * 0.16, v - t * 0.03, 3), gy = vnJ(u + t * 0.16, v + 0.02 - t * 0.03, 3) - vnJ(u + t * 0.16, v - 0.02 - t * 0.03, 3); wind = [-8 + gy * 900, 2 - gx * 900]; }   // easterlies, bent around the lows
    return { cloud, wet, temp, fog, dust, wind, storm: wet > 0.72 && temp > 16 };
  }
  function updateWeather() {
    const t = wTime();
    for (let j = 0; j < WY; j++) for (let i = 0; i < WX; i++) {
      const w = wxSample(i, j, t), o = (j * WX + i) * 4;
      wxData[o] = Math.round(w.cloud * 255); wxData[o + 1] = Math.round(w.wet * 255); wxData[o + 2] = Math.round(clamp((w.temp + 30) / 75, 0, 1) * 255);
      wxData[o + 3] = Math.round((w.dust > w.fog ? 0.5 + w.dust * 0.5 : w.fog * 0.5) * 255);
    }
    wxTex.needsUpdate = true; dirty = true;
    sunDecl = 23.4 * Math.sin(2 * Math.PI * (wDay - 80) / 360) * Math.PI / 180; uniforms.uSunLL.value.y = sunDecl;
    paintForecast();
  }
  const fF = (c) => Math.round(c * 9 / 5 + 32);
  const DIR16 = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  function weatherAt(x, y) {
    const i = clamp(Math.floor(x / MAPW * WX), 0, WX - 1), j = clamp(Math.floor(y / MAPH * WY), 0, WY - 1), w = wxSample(i, j, wTime(), true);
    const land = T.elev(x, y) >= 20;
    let kind = 'Clear', icon = '☀️';
    if (w.dust > 0.4 && land) { kind = 'Dust storm'; icon = '🌪'; }
    else if (w.wet > 0.25) { if (w.temp < 1) { kind = w.wet > 0.7 ? 'Blizzard' : 'Snow'; icon = '❄️'; } else if (w.storm) { kind = 'Thunderstorm'; icon = '⛈'; } else { kind = w.wet > 0.6 ? 'Heavy rain' : 'Rain'; icon = '🌧'; } }
    else if (w.fog > 0.35 && land) { kind = 'Fog'; icon = '🌫'; }
    else if (w.cloud > 0.6) { kind = 'Overcast'; icon = '☁️'; }
    else if (w.cloud > 0.3) { kind = 'Partly cloudy'; icon = '⛅'; }
    else if (tod < 6 || tod > 19.5) icon = '🌙';
    const sp = Math.round(Math.hypot(w.wind[0], w.wind[1]) * (1 + w.wet)), from = DIR16[Math.round(((Math.atan2(-w.wind[0], w.wind[1]) * 180 / Math.PI) + 360) % 360 / 22.5) % 16];
    return { kind, icon, tempF: fF(w.temp), wind: sp + ' mph from ' + from, w };
  }
  const wdayEl = $('#wday');
  const CALW = D.calendar || {};
  let wYear = CALW.year || 0, camp = null;           // camp: the campaign date you set, which every viewer starts on
  const dateTxt = () => { const m = Math.floor(wDay / 30); return 'Day ' + ((wDay % 30) + 1) + ' of ' + WMONTHS[m] + ', ' + wYear + (CALW.short ? ' ' + CALW.short : ''); };
  function setDay(d) { d = Math.round(d); wYear += Math.floor(d / 360); wDay = ((d % 360) + 360) % 360; if (document.activeElement !== wdayEl) wdayEl.value = wDay; $('#wday-o').textContent = ((wDay % 30) + 1) + '/' + (Math.floor(wDay / 30) + 1); $('#wdate').textContent = dateTxt(); updateWeather(); }
  wdayEl.addEventListener('input', () => setDay(+wdayEl.value));
  let wPlay = false, wLast = 0;
  $('#wplay').addEventListener('click', () => { wPlay = !wPlay; $('#wplay').setAttribute('aria-pressed', String(wPlay)); $('#wplay').textContent = wPlay ? 'Pause' : 'Play'; dirty = true; });
  function weatherTick(dt) {                 // while playing: one in-world day every 8 seconds
    if (!wPlay) return;
    tod += dt * 3; if (tod >= 24) { tod -= 24; setDay(wDay + 1); }
    setTod(); if (performance.now() - wLast > 250) { wLast = performance.now(); updateWeather(); }
  }
  function paintForecast() {
    const box2 = $('#forecast'); if (!box2) return; box2.textContent = '';
    for (const b of D.burgs.filter((x) => x[5]).slice(0, 18)) {
      const W = weatherAt(b[2], b[3]), r = document.createElement('button'); r.type = 'button'; r.className = 'fc';
      const a = document.createElement('span'); a.textContent = W.icon; const n = document.createElement('b'); n.textContent = burgName(b[0]); const t = document.createElement('span'); t.textContent = W.kind + ', ' + W.tempF + '°F';
      r.append(a, n, t); r.title = W.wind; r.onclick = () => flyTo(b[2], b[3]); box2.appendChild(r);
    }
  }
  let wxT = 0; const wxSoon = () => { clearTimeout(wxT); wxT = setTimeout(updateWeather, 90); };
  todEl.addEventListener('input', wxSoon);
  // ---- travel day: the weather where the view is centred, and what the road throws at you
  const ENC = {
    0: ['a merchant cog in distress', 'sea serpent wake', 'pirate sails on the horizon', 'a storm-tossed castaway'],
    1: ['a dust devil hiding a mephit', 'a dying caravan guard', 'giant scorpions', 'a mirage oasis (real, guarded)', 'nomad raiders'],
    2: ['frost-bitten pilgrims', 'a yeti stalking the party', 'a cairn with a cursed relic', 'ice-locked ruins'],
    3: ['a lion pride', 'herders in a feud', 'gnoll hunting party', 'a burnt-out waystation'],
    4: ['a wandering tinker', 'bandits at a ford', 'a stampede', 'a lost child from a farmstead', 'patrol checking papers'],
    5: ['monsoon flash flood', 'tiger at the river', 'a shrine with a living idol', 'smugglers on a jungle path'],
    6: ['woodcutters spooked by a fey circle', 'owlbear tracks', 'a hunting party of a local lord', 'outlaws in green'],
    7: ['a giant constrictor', 'a lost expedition', 'carnivorous plants', 'yuan-ti scouts'],
    8: ['moss-covered standing stones', 'a dryad who wants a favour', 'a flooded bridge', 'elk spirits'],
    9: ['a wolf pack', 'trappers with a captured beast', 'a werewolf hunter', 'snowed-in lodge'],
    10: ['mammoth herd', 'frozen corpse with a map', 'winter wolves', 'whiteout'],
    11: ['crevasse field', 'ice troll', 'an aurora that whispers', 'frost giant cairn'],
    12: ['will-o\u2019-wisps', 'a bog hag\u2019s hut', 'lizardfolk toll', 'a sinking ruin']
  };
  function rollTravel() {
    const ctr = pick(vw / 2, vh / 2); if (!ctr) return;
    const W = weatherAt(ctr[0], ctr[1]), cell = T.nearest(ctr[0], ctr[1]), b = D.cells.b[cell];
    const d20 = () => 1 + Math.floor(Math.random() * 20);
    const bad = /storm|Blizzard|Heavy|Dust/.test(W.kind), r = d20();
    const pace = bad ? 'half pace (bad weather)' : W.kind === 'Fog' ? 'normal pace, disadvantage on Perception' : 'normal pace';
    const war = (D.events || []).some((e) => e[0] && /war/i.test(e[0]) && (e[3] == null) && [...(e[4] || []), ...(e[5] || [])].includes(D.cells.s[cell]));
    let enc = 'No encounter (d20 = ' + r + ').';
    if (r >= (bad ? 15 : 17)) { const L = ENC[b] || ENC[4]; enc = 'Encounter (d20 = ' + r + '): ' + (war && Math.random() < 0.4 ? 'an army patrol \u2014 this land is at war' : L[Math.floor(Math.random() * L.length)]) + '.'; }
    const o = $('#wroll-o'); o.textContent = '';
    const a = document.createElement('b'); a.textContent = W.icon + ' ' + W.kind + ', ' + W.tempF + '\u00b0F, wind ' + W.wind; o.append(a, document.createElement('br'), document.createTextNode((D.biomes[b] ? D.biomes[b][0] : '') + ' \u00b7 ' + pace), document.createElement('br'), document.createTextNode(enc));
    if (W.w.temp < -5) o.append(document.createElement('br'), document.createTextNode('Extreme cold: DC 10 Con save each hour without cold-weather gear.'));
    if (W.w.temp > 38) o.append(document.createElement('br'), document.createTextNode('Extreme heat: DC 5 Con save each hour without water (DC +1 per hour).'));
  }
  $('#wroll').addEventListener('click', rollTravel);
  // the campaign date: you set it, everyone opens the map on it
  const campTxt = () => camp ? 'Campaign date: day ' + ((camp.day % 30) + 1) + ' of ' + WMONTHS[Math.floor(camp.day / 30)] + ', ' + camp.year + (CALW.short ? ' ' + CALW.short : '') + ', ' + String(Math.floor(camp.hour)).padStart(2, '0') + ':' + String(Math.round((camp.hour % 1) * 60)).padStart(2, '0') : 'No campaign date set yet.';
  function goCampaign() { if (!camp) return; wYear = camp.year; tod = camp.hour; setTod(); setDay(camp.day); }
  function paintCamp() { $('#wcamp').textContent = campTxt(); }
  $('#wtoday').addEventListener('click', goCampaign);
  if (canWrite) {
    $('#wset').hidden = false; $('#wnext').hidden = false;
    const saveCamp = () => { camp = { day: wDay, year: wYear, hour: tod }; paintCamp(); if (!db) { localSet('artheria-campaign', camp); return; } writeDoc('world/campaign', () => ({ ...camp })); };
    $('#wset').addEventListener('click', saveCamp);
    $('#wnext').addEventListener('click', () => { if (camp) goCampaign(); setDay(wDay + 1); saveCamp(); });
  }
  function startCampaign() {
    const apply = (v, first) => { if (v && Number.isFinite(v.day) && Number.isFinite(v.year)) { const was = camp; camp = { day: clamp(Math.round(v.day), 0, 359), year: Math.round(v.year), hour: Number.isFinite(v.hour) ? clamp(v.hour, 0, 24) : 12 }; if (first || !was) goCampaign(); } paintCamp(); };
    if (!db) { apply(localGet('artheria-campaign', null), true); return; }
    let first = true; db.doc('world/campaign').onSnapshot((s) => { apply(s.exists ? s.data() : null, first); if (!s.metadata.fromCache) first = false; }, () => paintCamp());
  }
  setDay(wDay);
  uniforms.uWx.value = wxTex;

  const legend = $('#legend');
  function paintLegend() {
    legend.textContent = '';
    const row = (rgb, text, key) => {
      const d = document.createElement('div'); d.className = 'lg'; const c = document.createElement('i'); c.style.background = 'rgb(' + rgb + ')'; d.appendChild(c);
      if (key && canWrite) { const inp = document.createElement('input'); inp.value = text; inp.maxLength = 40; inp.spellcheck = false; inp.dataset.key = key; inp.setAttribute('aria-label', 'Name'); inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') inp.blur(); }); inp.addEventListener('change', () => saveName(key, inp.value.trim())); d.appendChild(inp); }
      else { const t = document.createElement('span'); t.textContent = text; t.title = text; d.appendChild(t); }
      legend.appendChild(d);
    };
    if (mode === 'elevation') { for (let i = 1; i <= 12; i++) row(elevRGB(i), T.fmtFt(20 + (i - 1) * 6.5) + '+'); }
    else if (mode === 'diplomacy') {
      const st = D.states[dipSel], rel = relAt(dipSel, histYear), h = document.createElement('p'); h.className = 'note'; h.textContent = 'Relations of ' + stateName(dipSel) + (st && st[4] ? ' (' + (st[11] || st[4]) + ')' : '') + '. Click any state on the map to see its view.'; legend.appendChild(h);
      for (const r of REL_ORDER) { const who = rel.map((v, i) => [v, i]).filter(([v, i]) => i && (r === 'x' ? i === dipSel : v === r && i !== dipSel)).map(([, i]) => stateName(i)); if (!who.length) continue; const d = document.createElement('div'); d.className = 'lg lgwide'; const c = document.createElement('i'); c.style.background = REL_COL[r]; d.appendChild(c); const t = document.createElement('span'); t.textContent = (r === 'x' ? 'Selected' : r) + ': ' + who.join(', '); t.title = t.textContent; d.appendChild(t); legend.appendChild(d); }
    }
    else if (mode === 'provinces') { const d = document.createElement('p'); d.className = 'note'; d.textContent = (D.provinces.length - 1) + ' provinces. Hover the map to read one.'; legend.appendChild(d); }
    else {
      const M = MODES[mode], used = new Set(); for (let k = 0; k < D.cells.h.length; k++) if (D.cells.h[k] >= 20) used.add(D.cells[M.key][k]);
      M.list().forEach((e, i) => { if (!used.has(i) || (M.borders && i === 0)) return; row(mute(hex2rgb(e[1]), M.mute), M.names ? nm(M.names, i, e[0]) : e[0], M.names ? M.names + '-' + i : null); });
    }
  }

