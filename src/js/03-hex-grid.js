  // ---------------------------------------------------------------- hex grid: flat-topped, 100 miles across
  const HEX_MI = 100, HR = HEX_MI / D.mi / Math.sqrt(3), HW = 1.5 * HR, HH = Math.sqrt(3) * HR;
  const HCOLS = Math.floor(MAPW / HW) + 1, HROWS = Math.floor(MAPH / HH) + 1;
  function hexAt(x, y) {
    const q = (2 / 3 * x) / HR, r = (-1 / 3 * x + Math.sqrt(3) / 3 * y) / HR, cz = -q - r;
    let rx = Math.round(q), ry = Math.round(r), rz = Math.round(cz);
    const dx = Math.abs(rx - q), dy = Math.abs(ry - r), dz = Math.abs(rz - cz);
    if (dx > dy && dx > dz) rx = -ry - rz; else if (dy > dz) ry = -rx - rz;
    const col = rx, row = ry + (rx - (rx & 1)) / 2;
    return { col, row, ref: String(col).padStart(2, '0') + String(row).padStart(2, '0') };
  }
  {
    const pe = $('#planet'), show = (k) => { const c = baseCirc * k; $('#planet-o').textContent = (c / EARTH_CIRC).toFixed(1) + '× Earth'; $('#planet-n').textContent = 'Circumference ' + T.fmt(Math.round(c / 100) * 100) + ' mi. Apply to see it.'; };
    pe.value = planetK; pe.disabled = !canWrite;
    const save = async (k) => { const v = { k }; try { if (db) await db.doc('world/planet').set(v); else localStorage.setItem('artheria-planet', JSON.stringify(v)); location.reload(); } catch (e) { $('#planet-n').textContent = 'Could not save the planet size.'; } };
    if (canWrite) { $('#planet-apply').hidden = $('#planet-reset').hidden = false; $('#planet-apply').onclick = () => save(+pe.value); $('#planet-reset').onclick = () => save(1); }
    pe.addEventListener('input', () => show(+pe.value));
  }
  $('#s-hex').innerHTML = HEX_MI + '<span>mi</span>';
  $('#s-grid').innerHTML = HCOLS + '<span>&times;</span>' + HROWS;
  $('#s-top').innerHTML = esc(T.fmt(Math.round(T.feet(T.TOP) / 100) * 100)) + '<span>ft</span>';
  const circ = baseCirc * planetK, rMi = circ / (2 * Math.PI), cover = (MAPW * D.mi) * (MAPH * D.mi) / (4 * Math.PI * rMi * rMi);
  $('#planet-o').textContent = (circ / EARTH_CIRC).toFixed(1) + '× Earth';
  $('#planet-n').textContent = 'Circumference ' + T.fmt(Math.round(circ / 100) * 100) + ' mi. This map covers ' + (cover * 100 < 1 ? (cover * 100).toFixed(2) : (cover * 100).toFixed(1)) + '% of the surface. Surface gravity stays Earth-like only if the planet is less dense (about ' + (5.51 / (circ / EARTH_CIRC)).toFixed(1) + ' g/cm³); escape velocity about ' + (11.2 * Math.sqrt(circ / EARTH_CIRC)).toFixed(0) + ' km/s.';
  $('#meta').textContent = 'True scale, ' + Math.abs(D.geo.latN).toFixed(0) + '°' + (D.geo.latN >= 0 ? 'N' : 'S') + ' to ' + Math.abs(D.geo.latS).toFixed(0) + '°' + (D.geo.latS >= 0 ? 'N' : 'S') + ', ' + T.fmt(Math.round(MAPW * D.mi / 10) * 10) + ' miles across. The rest of the world is unexplored. ' + worldFrom[0].toUpperCase() + worldFrom.slice(1) + '.';

