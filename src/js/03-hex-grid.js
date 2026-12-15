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
  $('#s-hex').innerHTML = HEX_MI + '<span>mi</span>';
  $('#s-grid').innerHTML = HCOLS + '<span>&times;</span>' + HROWS;
  $('#s-top').innerHTML = esc(T.fmt(Math.round(T.feet(T.TOP) / 100) * 100)) + '<span>ft</span>';
  $('#meta').textContent = 'True scale, ' + Math.abs(D.geo.latN).toFixed(0) + '°' + (D.geo.latN >= 0 ? 'N' : 'S') + ' to ' + Math.abs(D.geo.latS).toFixed(0) + '°' + (D.geo.latS >= 0 ? 'N' : 'S') + ', ' + T.fmt(Math.round(MAPW * D.mi / 10) * 10) + ' miles across. The rest of the world is unexplored. ' + worldFrom[0].toUpperCase() + worldFrom.slice(1) + '.';

