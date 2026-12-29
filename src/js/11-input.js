  // ---------------------------------------------------------------- input: drag to move, wheel / pinch to zoom (and roll into a globe)
  const ptrs = new Map(); let dragMoved = 0, lastPinch = 0, lastTwist = 0, placing = false;
  const upp = () => 2 * view.d * Math.tan(FOV / 2) / vh;
  function clampView() {
    const t = tOf(view.dT);
    if (t < 0.5) { const m = 0.35; view.lonT = clamp(view.lonT, box.x - m, box.y + m); view.latT = clamp(view.latT, box.w - m, box.z + m); }
    view.latT = clamp(view.latT, -1.35, 1.35);
  }
  function panBy(dx, dy) {
    const t = uniforms.uT.value, u = upp() / R, tl = view.tilt * (1 - t), c = Math.cos(view.yaw), s = Math.sin(view.yaw);
    const ddy = dy / Math.max(0.35, Math.cos(tl)), wx = -dx * c + ddy * s, wy = dx * s + ddy * c;      // screen drag -> map directions, turned by the heading
    view.lonT += wx * u / Math.max(0.3, Math.cos(view.lat) * t + (1 - t)); view.latT += wy * u; clampView();
    view.lon = view.lonT; view.lat = view.latT; dirty = true;
  }
  function zoomBy(f, sx, sy) {
    const before = view.dT, after = clamp(before * f, dMin(), dMax());
    if (sx != null && tOf(after) < 0.02 && tOf(view.d) < 0.02) {
      const m = pick(sx, sy);
      if (m) { const ll = T.lonlat(m[0], m[1]), k = 1 - after / before; view.lonT += (ll[0] - view.lonT) * k; view.latT += (ll[1] - view.latT) * k; }
    }
    if (tOf(after) > 0.02) { const c = T.lonlat(MAPW / 2, MAPH / 2), k = smooth(0.02, 1, tOf(after)); view.lonT = lerp(view.lonT, c[0], k * 0.15); view.latT = lerp(view.latT, c[1], k * 0.15); }
    view.dT = after; clampView(); dirty = true;
  }
  const onWheel = (e) => {
    e.preventDefault();
    const dy = e.deltaMode === 1 ? e.deltaY * 30 : e.deltaY, r = canvas.getBoundingClientRect();
    zoomBy(Math.exp(clamp(dy, -120, 120) * (e.ctrlKey ? 0.01 : 0.0016)), e.clientX - r.left, e.clientY - r.top);
  };
  canvas.addEventListener('wheel', onWheel, { passive: false }); labelsEl.addEventListener('wheel', onWheel, { passive: false });
  let pinDown = null;
  function grabFromPin(e, act) { if (e.pointerType === 'mouse' && e.button !== 0) return; e.preventDefault(); stopSpin(); canvas.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]); dragMoved = 0; interacting = 1; pinDown = act; tipOff(); }
  canvas.addEventListener('pointerdown', (e) => { if (e.button === 0 && !e.shiftKey) stopSpin(); canvas.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]); dragMoved = 0; interacting = 1; canvas.classList.add('dragging'); tipOff(); });
  canvas.addEventListener('pointermove', (e) => {
    if (!ptrs.has(e.pointerId)) { hover(e); return; }
    const p = ptrs.get(e.pointerId), dx = e.clientX - p[0], dy = e.clientY - p[1];
    ptrs.set(e.pointerId, [e.clientX, e.clientY]);
    if (ptrs.size === 2) {
      const [a, b] = [...ptrs.values()], dist = Math.hypot(a[0] - b[0], a[1] - b[1]), ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
      if (lastPinch) { zoomBy(lastPinch / dist); let da = ang - lastTwist; da = Math.atan2(Math.sin(da), Math.cos(da)); view.yawT -= da; view.yaw = view.yawT; }
      lastPinch = dist; lastTwist = ang; dragMoved += 10; stopSpin(); return;
    }
    dragMoved += Math.abs(dx) + Math.abs(dy);
    if (e.shiftKey || e.altKey || e.buttons === 2) { view.yawT += dx * 0.006; view.yaw = view.yawT; view.tilt = clamp(view.tilt + dy * 0.005, 0, 1.25); tiltEl.value = Math.round(view.tilt * 180 / Math.PI); $('#tilt-o').textContent = tiltEl.value + '\u00b0'; stopSpin(); dirty = true; return; }
    panBy(dx, dy);
  });
  const endPtr = (e) => {
    const was = ptrs.has(e.pointerId); ptrs.delete(e.pointerId); if (ptrs.size < 2) lastPinch = 0;
    if (!ptrs.size) { interacting = 0; canvas.classList.remove('dragging'); detailSoon(); }
    if (pinDown && !ptrs.size) { const f = pinDown; pinDown = null; if (was && dragMoved < 5 && e.type === 'pointerup') f(); return; }
    if (was && dragMoved < 5 && e.type === 'pointerup') { const r = canvas.getBoundingClientRect(); if (placing) placeAt(e.clientX - r.left, e.clientY - r.top); else if (GAME) gameTap(e.clientX - r.left, e.clientY - r.top); else selectAt(e.clientX - r.left, e.clientY - r.top); }
  };
  canvas.addEventListener('pointerup', endPtr); canvas.addEventListener('pointercancel', endPtr);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('keydown', (e) => {
    const s = 60;
    if (e.key === '+' || e.key === '=') zoomBy(1 / 1.5); else if (e.key === '-' || e.key === '_') zoomBy(1.5);
    else if (e.key === 'ArrowLeft') panBy(s, 0); else if (e.key === 'ArrowRight') panBy(-s, 0); else if (e.key === 'ArrowUp') panBy(0, s); else if (e.key === 'ArrowDown') panBy(0, -s);
    else if (e.key === 'q' || e.key === 'Q') rotateBy(Math.PI / 8); else if (e.key === 'e' || e.key === 'E') rotateBy(-Math.PI / 8); else if (e.key === 'n' || e.key === 'N') northUp();
    else if (e.key === 'Escape' && placing) setPlacing(false);
  });
  $('#b-in').addEventListener('click', () => zoomBy(1 / 1.6)); $('#b-out').addEventListener('click', () => zoomBy(1.6));
  $('#b-flat').addEventListener('click', () => { northUp(); const c = T.lonlat(MAPW / 2, MAPH / 2); view.lonT = c[0]; view.latT = c[1]; view.dT = dFit; dirty = true; });
  $('#b-globe').addEventListener('click', () => { const c = T.lonlat(MAPW / 2, MAPH / 2); view.lonT = c[0]; view.latT = c[1]; view.dT = Math.max(dFit * 3.6, R * 3.0); dirty = true; });
  // ---- rotation: heading buttons, compass, slider and a slow spin
  const headingEl = $('#heading'), spinBtn = $('#b-spin');
  const DIRS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  let lastHd = -1;
  function syncHeading() {
    const deg = ((Math.round(view.yaw * 180 / Math.PI) % 360) + 360) % 360; if (deg === lastHd) return; lastHd = deg;
    if (document.activeElement !== headingEl) headingEl.value = deg;
    $('#heading-o').textContent = deg + '\u00b0 ' + DIRS[Math.round(deg / 45) % 8];
  }
  function rotateBy(a) { stopSpin(); view.yawT += a; dirty = true; }
  function northUp() { stopSpin(); view.yawT = Math.round(view.yaw / (2 * Math.PI)) * 2 * Math.PI; dirty = true; }
  function stopSpin() { if (!spin) return; spin = false; spinBtn.setAttribute('aria-pressed', 'false'); }
  $('#b-ccw').addEventListener('click', () => rotateBy(Math.PI / 4)); $('#b-cw').addEventListener('click', () => rotateBy(-Math.PI / 4));
  $('#b-north').addEventListener('click', northUp);
  spinBtn.addEventListener('click', () => { spin = !spin; spinBtn.setAttribute('aria-pressed', String(spin)); dirty = true; });
  headingEl.addEventListener('input', () => { stopSpin(); const a = +headingEl.value * Math.PI / 180; view.yawT = view.yaw = a; lastHd = -1; syncHeading(); dirty = true; });
  // ---- compass rose: points to true north on screen, foreshortened by the tilt, and turns the view when dragged
  const rose = $('#rose'), roseG = $('#rose-g'), roseL = $('#rose-l'), NS = 'http://www.w3.org/2000/svg';
  const mk = (tag, a, p) => { const n = document.createElementNS(NS, tag); for (const k in a) n.setAttribute(k, a[k]); p.appendChild(n); return n; };
  mk('circle', { class: 'ring', r: 44 }, roseG); mk('circle', { class: 'ring', r: 30, style: 'fill:none' }, roseG);
  for (let i = 0; i < 32; i++) { const a = i * Math.PI / 16, r0 = i % 4 ? 40 : 36; mk('line', { class: 'tick', x1: Math.sin(a) * r0, y1: -Math.cos(a) * r0, x2: Math.sin(a) * 44, y2: -Math.cos(a) * 44 }, roseG); }
  const star = (len, w, a, c1, c2) => { for (const s of [1, -1]) mk('path', { class: 'pt', d: `M0 0L${(Math.sin(a) * len).toFixed(2)} ${(-Math.cos(a) * len).toFixed(2)}L${(Math.sin(a + s * w) * len * 0.28).toFixed(2)} ${(-Math.cos(a + s * w) * len * 0.28).toFixed(2)}Z`, fill: s > 0 ? c1 : c2 }, roseG); };
  for (let i = 0; i < 4; i++) star(30, 0.5, Math.PI / 4 + i * Math.PI / 2, '#d9c9a8', '#a3916e');
  for (let i = 0; i < 4; i++) star(42, 0.38, i * Math.PI / 2, i === 0 ? '#c2453a' : '#efe3c6', i === 0 ? '#7a2a20' : '#8a7858');
  mk('circle', { r: 3, fill: '#2b2118' }, roseG);
  const roseTxt = ['N', 'E', 'S', 'W'].map((t, i) => { const e = mk('text', { class: i ? '' : 'n' }, roseL); e.textContent = t; return e; });
  const ra = new THREE.Vector3(), rb = new THREE.Vector3();
  function updateRose() {
    // where north is on screen at the middle of the view: flat, tilted, turned, or on the globe
    morphCPU(view.lon, view.lat, 0, ra); morphCPU(view.lon, view.lat + 0.002, 0, rb);
    ra.project(cam); rb.project(cam);
    const dx = (rb.x - ra.x) * vw, dy = -(rb.y - ra.y) * vh; if (Math.hypot(dx, dy) < 1e-9) return;
    const ang = Math.atan2(dx, -dy);
    const sq = Math.cos(view.tilt * (1 - uniforms.uT.value)) * 0.55 + 0.45;      // the rose lies on the ground, so it foreshortens with the tilt
    roseG.setAttribute('transform', `scale(1 ${sq.toFixed(3)}) rotate(${(ang * 180 / Math.PI).toFixed(2)})`);
    roseTxt.forEach((e, i) => { const a = ang + i * Math.PI / 2; e.setAttribute('x', (Math.sin(a) * 53).toFixed(1)); e.setAttribute('y', (-Math.cos(a) * 53 * sq).toFixed(1)); });
    const z = view.d / dFit; $('#zoomlvl').textContent = z <= 1.12 ? (1 / z).toFixed(1) + '×' : 'globe';
  }
  {
    let down = null, moved = 0;
    const angAt = (e) => { const r = rose.getBoundingClientRect(); return Math.atan2(e.clientX - (r.left + r.width / 2), -(e.clientY - (r.top + r.height / 2))); };
    rose.addEventListener('pointerdown', (e) => { rose.setPointerCapture(e.pointerId); down = angAt(e); moved = 0; rose.classList.add('dragging'); stopSpin(); });
    rose.addEventListener('pointermove', (e) => { if (down == null) return; const a = angAt(e); let d = a - down; d = Math.atan2(Math.sin(d), Math.cos(d)); down = a; moved += Math.abs(d); view.yawT -= d; view.yaw = view.yawT; dirty = true; });
    rose.addEventListener('pointerup', () => { if (down != null && moved < 0.05) northUp(); down = null; rose.classList.remove('dragging'); });
    rose.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); northUp(); } });
  }
  setTimeout(() => { $('#hint').style.opacity = '0'; }, 9000);

