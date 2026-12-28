  // ---------------------------------------------------------------- hover: what is at a point of the map
  const tip = $('#tip');
  function infoAt(x, y) {
    const c = T.nearest(x, y); if (c < 0) return '';
    const C = D.cells, h = T.elev(x, y), land = h >= 20, hx = hexAt(x, y);
    const lines = [`<b>Hex ${hx.ref}</b> · ${land ? esc(D.biomes[C.b[c]] ? D.biomes[C.b[c]][0] : '') + ' · ' + esc(T.fmtFt(h)) : 'Sea'}`];
    if (LOOK.weather) { const W = weatherAt(x, y); lines.push(W.icon + ' ' + esc(W.kind) + ' · ' + W.tempF + '°F · ' + esc(W.wind)); }
    if (land) {
      if (C.s[c]) lines.push('State: ' + esc(stateName(C.s[c])) + (D.states[C.s[c]] && D.states[C.s[c]][2] && !NAMES.has('state-' + C.s[c]) ? ' <i>(' + esc(D.states[C.s[c]][2]) + ')</i>' : ''));
      if (C.p[c]) lines.push('Province: ' + esc(provinceName(C.p[c])));
      if (C.c[c]) lines.push('Culture: ' + esc(cultureName(C.c[c])));
      if (C.r[c]) lines.push('Religion: ' + esc(religionName(C.r[c])) + (D.religions[C.r[c]] && D.religions[C.r[c]][2] ? ' · ' + esc(D.religions[C.r[c]][2]) : ''));
    }
    if (C.z[c] >= 0 && D.zones[C.z[c]]) { const z = D.zones[C.z[c]]; lines.push('<b>' + esc(z[0]) + '</b>' + (z[1] ? ' (' + esc(z[1]) + ')' : '') + (z[2] ? '<br><i>' + esc(z[2].slice(0, 180)) + (z[2].length > 180 ? '…' : '') + '</i>' : '')); }
    const near = Math.max(6, 14 * view.d / dFit);
    let bt = null, bd = near * near; for (const b of D.burgs) { const d = (b[2] - x) ** 2 + (b[3] - y) ** 2; if (d < bd) { bd = d; bt = b; } }
    if (bt) lines.push('Town: <b>' + esc(burgName(bt[0])) + '</b>' + (bt[5] ? ' · capital' : '') + (bt[7] ? ' · port' : '') + ' · pop. ' + esc(T.fmt(Math.round(bt[6] * 1000))));
    let mk = null, md = near * near; for (const m of D.markers) { const d = (m[3] - x) ** 2 + (m[4] - y) ** 2; if (d < md) { md = d; mk = m; } }
    if (LAYERS.armies) { let ar = null, ad = near * near; for (const m of D.military || []) { const d = (m[2] - x) ** 2 + (m[3] - y) ** 2; if (d < ad) { ad = d; ar = m; } } if (ar) lines.push((ar[6] ? '⚓' : '⚔') + ' <b>' + esc(ar[1]) + '</b> · ' + esc(stateName(ar[0])) + ' · ' + esc(T.fmt(ar[4])) + '<br><i>' + esc(Object.entries(ar[5]).filter(([, n]) => n > 0).map(([u, n]) => T.fmt(n) + ' ' + u).join(', ')) + '</i>'); }
    if (mk) lines.push(esc(glyph(mk[0])) + ' <b>' + esc(mk[2]) + '</b>' + (mk[5] ? '<br><i>' + esc(mk[5].slice(0, 200)) + (mk[5].length > 200 ? '…' : '') + '</i>' : ''));
    return lines.join('<br>');
  }
  const tipOff = () => tip.classList.remove('on');
  let hoverQ = null;
  function hover(e) {
    if (GAME || e.pointerType === 'touch') return;
    hoverQ = [e.offsetX, e.offsetY];
    requestAnimationFrame(() => {
      if (!hoverQ) return; const [x, y] = hoverQ; hoverQ = null;
      const m = pick(x, y); if (!m) { tipOff(); return; }
      tip.innerHTML = infoAt(m[0], m[1]); tip.classList.add('on');
      tip.style.transform = `translate(${Math.min(x + 16, vw - tip.offsetWidth - 8)}px,${y + 18 + tip.offsetHeight > vh - 8 ? Math.max(8, y - 14 - tip.offsetHeight) : y + 18}px)`;
    });
  }
  canvas.addEventListener('pointerleave', tipOff);

