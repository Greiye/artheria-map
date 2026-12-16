  // ---------------------------------------------------------------- factions and history
  const REL_COL = { x: '#e3c46f', Ally: '#7fb77e', Friendly: '#b6d79b', Neutral: '#d9d2bf', Suspicion: '#ead27a', Rival: '#e7a35f', Enemy: '#d46a5a', Unknown: '#c9c3b4', Vassal: '#8fb4d9', Suzerain: '#b39ad1' };
  const REL_ORDER = ['x', 'Suzerain', 'Vassal', 'Ally', 'Friendly', 'Neutral', 'Unknown', 'Suspicion', 'Rival', 'Enemy'];
  let dipSel = (() => { let best = 1, n = -1; D.states.forEach((s, i) => { if (i && s[7] + s[8] > n) { n = s[7] + s[8]; best = i; } }); return best; })();
  function dipFills() {
    const k = 'diplomacy:' + dipSel + ':' + (histOn ? histYear : 'now'); if (fillCache[k]) return fillCache[k];
    const rel = relAt(dipSel, histYear), by = new Map();
    for (let c = 0; c < D.cells.s.length; c++) {
      if (D.cells.h[c] < 20) continue; const s2 = D.cells.s[c];
      const rgb = s2 === 0 ? [228, 218, 192] : mute(hex2rgb(REL_COL[s2 === dipSel ? 'x' : rel[s2]] || REL_COL.Unknown), 0.15), key = 'rgb(' + rgb + ')';
      if (!by.has(key)) by.set(key, new Path2D()); by.get(key).addPath(cellPath[c]);
    }
    return (fillCache[k] = [...by]);
  }
  // each state's outline, for marking who is at war
  const outlineCache = new Map();
  function stateOutline(i) {
    if (outlineCache.has(i)) return outlineCache.get(i);
    const p = new Path2D(), S = D.cells.s, H = D.cells.h;
    for (const [a, b, c1, c2] of edges) { const in1 = S[c1] === i && H[c1] >= 20, in2 = S[c2] === i && H[c2] >= 20; if (in1 !== in2) { p.moveTo(V[a][0], V[a][1]); p.lineTo(V[b][0], V[b][1]); } }
    outlineCache.set(i, p); return p;
  }
  const CAL = D.calendar || { year: 0, era: '', short: '' };
  const yearEl = $('#year'), evList = $('#events');
  const evYears = D.events.map((e) => e[2]).filter((v) => v != null);
  const yMin = evYears.length ? Math.min(...evYears) : CAL.year, yMax = Math.max(CAL.year, ...D.events.map((e) => e[3] || 0));
  yearEl.min = yMin; yearEl.max = yMax; yearEl.value = CAL.year;
  let histYear = CAL.year, histOn = false, histFocus = -1;
  const activeAt = (e, y) => e[2] != null && e[2] <= y && (e[3] == null || e[3] >= y);
  const yearTxt = (y) => y + (CAL.short ? ' ' + CAL.short : '');
  $('#hyear').textContent = 'Now: ' + yearTxt(CAL.year) + (CAL.era ? ', ' + CAL.era : '');
  function warOverlay(cx, s) {
    if (!histOn) return;
    const list = histFocus >= 0 ? [D.events[histFocus]] : D.events.filter((e) => activeAt(e, histYear));
    for (const e of list) {
      const vas = e[0] === 'vassalage';
      cx.setLineDash(vas ? [6 / s, 4 / s] : []);
      cx.lineWidth = Math.max(1.2, 3.2 / s);
      cx.strokeStyle = vas ? 'rgba(120,80,170,.85)' : 'rgba(176,40,32,.9)'; for (const i of e[4]) cx.stroke(stateOutline(i));
      cx.strokeStyle = vas ? 'rgba(120,80,170,.55)' : 'rgba(40,80,160,.9)'; for (const i of e[5]) cx.stroke(stateOutline(i));
    }
    cx.setLineDash([]);
  }
  function paintEvents() {
    evList.textContent = '';
    const sorted = D.events.map((e, i) => [e, i]).sort((p, q) => (p[0][2] || 0) - (q[0][2] || 0));
    for (const [e, i] of sorted) {
      const on = activeAt(e, histYear), r = el('button', 'evrow' + (on ? ' on' : '') + (i === histFocus ? ' focus' : ''), null, evList); r.type = 'button';
      el('b', '', (e[0] === 'vassalage' ? '♛ ' : '⚔ ') + e[1], r);
      el('span', '', ' ' + (e[2] != null ? e[2] : '?') + '–' + (e[3] != null ? e[3] : 'now'), r);
      el('div', 'evs', e[4].map(stateName).join(', ') + (e[0] === 'vassalage' ? ' over ' : ' vs ') + e[5].map(stateName).join(', '), r);
      r.onclick = () => { histOn = true; histFocus = histFocus === i ? -1 : i; if (e[2] != null) { histYear = clamp(e[2], yMin, yMax); yearEl.value = histYear; } $('#year-o').textContent = yearTxt(histYear); paintEvents(); repaintBase(); if (histFocus === i) { const caps = [...e[4], ...e[5]].map((s2) => D.states[s2] && burgById.get(D.states[s2][3])).filter(Boolean); if (caps.length) { const x = caps.reduce((a, b) => a + b[2], 0) / caps.length, y = caps.reduce((a, b) => a + b[3], 0) / caps.length; const ll = T.lonlat(x, y); view.lonT = ll[0]; view.latT = ll[1]; view.dT = Math.min(Math.max(view.dT, dFit * 0.5), dFit); dirty = true; } } };
    }
  }
  yearEl.addEventListener('input', () => { histOn = true; histFocus = -1; histYear = +yearEl.value; $('#year-o').textContent = yearTxt(histYear); paintEvents(); repaintBase(); });
  $('#histclear').addEventListener('click', () => { histOn = false; histFocus = -1; histYear = CAL.year; yearEl.value = CAL.year; $('#year-o').textContent = yearTxt(CAL.year); paintEvents(); repaintBase(); });
  $('#year-o').textContent = yearTxt(CAL.year);
  paintEvents();
