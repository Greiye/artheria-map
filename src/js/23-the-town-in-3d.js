  // ---------------------------------------------------------------- the town in 3D: the same plan, extruded and roofed
  // plan units are metres; plan x -> world x, plan y -> world z, height is world y. North (plan -y) is -z.
  const t3c = $('#t3d'), t3lab = $('#t3lab');
  let R3 = null;                                   // renderer, scene, camera and the town's meshes, made on first use
  const cam3 = { x: 0, z: 0, d: 300, yaw: 0, pitch: 0.95, dT: 300 };
  const HEIGHT = { House: [4.5, 3], Manor: [8, 2], Tavern: [7, 2], Inn: [9, 2], Shop: [6, 2], Smithy: [5, 1.5], Tannery: [5, 1], Temple: [12, 3], Shrine: [5, 1], Keep: [17, 4], Barracks: [7, 1], Guildhall: [10, 2], 'Town hall': [11, 2], Warehouse: [6.5, 1.5], Mill: [7, 2], Stables: [4.5, 1], Healer: [6, 1], Alchemist: [7, 2], Den: [4.5, 1.5], Gatehouse: [9, 1], Harbormaster: [7, 1] };
  const col3 = (h) => new THREE.Color(h);
  function ribbon(pts, w, y, arr) {               // a flat strip along a polyline, as triangles
    for (let i = 1; i < pts.length; i++) {
      const [ax, az] = pts[i - 1], [bx, bz] = pts[i], dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz) || 1, nx = -dz / L * w / 2, nz = dx / L * w / 2, ex = dx / L * w / 2, ez = dz / L * w / 2;
      const p = [[ax - nx - ex, az - nz - ez], [ax + nx - ex, az + nz - ez], [bx + nx + ex, bz + nz + ez], [bx - nx + ex, bz - nz + ez]];
      arr.push(p[0][0], y, p[0][1], p[2][0], y, p[2][1], p[1][0], y, p[1][1], p[0][0], y, p[0][1], p[3][0], y, p[3][1], p[2][0], y, p[2][1]);
    }
  }
  function flat(poly, y, arr) {                     // a flat polygon (triangulated by three), as triangles
    if (!poly || poly.length < 3) return;
    const sh = new THREE.Shape(poly.map((p) => new THREE.Vector2(p[0], p[1]))), g = new THREE.ShapeGeometry(sh), P = g.attributes.position.array, I = g.index ? g.index.array : null;
    const v = (k) => [P[k * 3], P[k * 3 + 1]];
    const n = I ? I.length : P.length / 3; for (let t = 0; t < n; t += 3) { const a = v(I ? I[t] : t), b = v(I ? I[t + 1] : t + 1), c = v(I ? I[t + 2] : t + 2); arr.push(a[0], y, a[1], c[0], y, c[1], b[0], y, b[1]); }
    g.dispose();
  }
  const meshOf = (arr, color, h) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide })); m.userData.h = h; m.receiveShadow = true; return m; };
  function init3() {
    if (R3) return R3;
    const renderer = new THREE.WebGLRenderer({ canvas: t3c, antialias: true });
    renderer.setClearColor(0xe7e1d4); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xe7e1d4, 600, 2600);
    const camera = new THREE.PerspectiveCamera(40, 1, 1, 6000);
    scene.add(new THREE.HemisphereLight(0xfff6e2, 0x7a6e58, 0.62));
    const sun = new THREE.DirectionalLight(0xfff1d6, 0.6); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0008; scene.add(sun); scene.add(sun.target);
    const group = new THREE.Group(); scene.add(group);
    const hiMat = new THREE.MeshBasicMaterial({ color: 0xa8322a, transparent: true, opacity: 0.35, depthTest: false }), hi = new THREE.Mesh(new THREE.BufferGeometry(), hiMat); hi.renderOrder = 5; hi.visible = false; scene.add(hi);
    const ray = new THREE.Raycaster();
    R3 = { renderer, scene, camera, sun, group, hi, ray, bTri: null, dirty: true, key: '' };
    new ResizeObserver(() => { R3.dirty = true; }).observe(t3c);
    return R3;
  }
  function build3(G) {
    const R = init3(), key = curTown[0] + ':' + TOWNOPT.districts;
    if (R.key === key) return; R.key = key;
    for (const c of [...R.group.children]) { R.group.remove(c); c.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach((m) => m.dispose()); }); }
    const V = G.V, add = (m) => { R.group.add(m); return m; };
    // ground, fields, water, streets, plaza
    const gr = []; flat([[-V * 3, -V * 3], [V * 3, -V * 3], [V * 3, V * 3], [-V * 3, V * 3]], 0, gr); add(meshOf(gr, 0xcdc49c, 'ground'));
    for (const f of G.fields) { const a = []; flat(f.poly, 0.06, a); add(meshOf(a, f.tone ? 0xc4bc7c : 0xb7b476, 'field')); }
    if (G.sea) { const a = []; flat(G.sea, 0.12, a); add(meshOf(a, 0x8fb2ba, 'sea')).material.color.offsetHSL(0, 0, 0); }
    if (G.river) { const a = [], b = []; ribbon(G.river, G.rw + 2.4, 0.1, b); ribbon(G.river, G.rw, 0.14, a); add(meshOf(b, 0x7f9a8c, 'bank')); add(meshOf(a, 0x8fb2ba, 'river')); }
    const st = { main: [], ring: [], lane: [] };
    for (const s of G.streets) ribbon(s.pts, s.w, 0.18 + (s.kind === 'main' ? 0.04 : s.kind === 'ring' ? 0.02 : 0), st[s.kind] || st.lane);
    add(meshOf(st.main, 0xeee3c8, 'main')); add(meshOf(st.ring, 0xebe0c4, 'ring')); add(meshOf(st.lane, 0xe6dabd, 'lane'));
    { const a = []; flat(G.plaza, 0.26, a); add(meshOf(a, 0xf0e6cc, 'plaza')); }
    for (const p of G.piers) { const a = []; flat(p, 0.5, a); add(meshOf(a, 0xa98f68, 'pier')); }
    // buildings: walls and a gabled roof, all in one mesh; each triangle remembers its building for picking
    const pos = [], colr = [], tri = [], roofC = roofOf(G.cbase), dc = { noble: 1.07, slums: 0.86, docks: 0.93, craft: 0.96, outskirts: 0.98 };
    const r = rng('h3' + curTown[0]);
    const pushT = (a, b, c, color, i) => { pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); for (let k = 0; k < 3; k++) colr.push(color.r, color.g, color.b); tri.push(i); };
    const quad = (a, b, c, d, color, i) => { pushT(a, b, c, color, i); pushT(a, c, d, color, i); };
    G.bl.forEach((B, i) => {
      const P = B.P, hh = HEIGHT[B.kind] || [5, 2], h = hh[0] + r() * hh[1] + (B.d === 'noble' ? 2 : 0);
      const wallC = col3(B.d === 'slums' ? '#c9b894' : B.kind === 'House' ? '#eadfc6' : '#e6d6b4').multiplyScalar(0.92 + r() * 0.1);
      const rc = col3(SITE_COL[B.kind] && B.kind !== 'House' ? SITE_COL[B.kind] : (TOWNOPT.districts && dc[B.d] ? shade(roofC, dc[B.d]) : roofC)).multiplyScalar(0.78);
      for (let k = 0; k < P.length; k++) { const a = P[k], b = P[(k + 1) % P.length]; quad([a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], h, b[1]], [a[0], h, a[1]], wallC, i); }
      if (P.length !== 4) return;
      const L01 = Math.hypot(P[1][0] - P[0][0], P[1][1] - P[0][1]), L12 = Math.hypot(P[2][0] - P[1][0], P[2][1] - P[1][1]);
      const Q = L01 >= L12 ? P : [P[1], P[2], P[3], P[0]];          // Q0-Q1 is a long side; the ridge runs along it
      const short = Math.min(L01, L12), flatRoof = B.kind === 'Keep' || B.kind === 'Barracks' || B.kind === 'Gatehouse';
      if (flatRoof) { quad([Q[0][0], h, Q[0][1]], [Q[1][0], h, Q[1][1]], [Q[2][0], h, Q[2][1]], [Q[3][0], h, Q[3][1]], col3('#8f8371'), i); }
      else {
        const rh = short * (B.kind === 'Temple' ? 0.55 : 0.42), m1 = [(Q[0][0] + Q[3][0]) / 2, h + rh, (Q[0][1] + Q[3][1]) / 2], m2 = [(Q[1][0] + Q[2][0]) / 2, h + rh, (Q[1][1] + Q[2][1]) / 2];
        const q = Q.map((p) => [p[0], h, p[1]]);
        quad(q[0], q[1], m2, m1, rc, i); quad(q[2], q[3], m1, m2, rc.clone().multiplyScalar(0.86), i); pushT(q[3], q[0], m1, wallC, i); pushT(q[1], q[2], m2, wallC, i);
      }
      if (B.kind === 'Temple') {                                  // a spire over the ridge
        const cx = B.x, cz = B.y, s = short * 0.28, top = h + short * 0.55 + 14, base = h + short * 0.3, c4 = [[cx - s, cz - s], [cx + s, cz - s], [cx + s, cz + s], [cx - s, cz + s]];
        for (let k = 0; k < 4; k++) { const a = c4[k], b = c4[(k + 1) % 4]; quad([a[0], base, a[1]], [b[0], base, b[1]], [b[0], base + 6, b[1]], [a[0], base + 6, a[1]], wallC, i); pushT([a[0], base + 6, a[1]], [b[0], base + 6, b[1]], [cx, top, cz], rc, i); }
      }
      if (B.kind === 'Keep') { for (let k = 0; k < 4; k++) { const a = Q[k], b = Q[(k + 1) % 4]; for (let t = 0.1; t < 0.95; t += 0.2) { const x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t, s = 0.7; quad([x - s, h, z - s], [x + s, h, z - s], [x + s, h + 1.4, z - s], [x - s, h + 1.4, z - s], col3('#8f8371'), i); quad([x - s, h, z + s], [x + s, h, z + s], [x + s, h + 1.4, z + s], [x - s, h + 1.4, z + s], col3('#8f8371'), i); } } }
    });
    const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); bg.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3)); bg.computeVertexNormals();
    const bm = new THREE.Mesh(bg, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); bm.castShadow = bm.receiveShadow = true; bm.userData.h = 'building'; add(bm); R.bTri = tri; R.bMesh = bm;
    // walls, towers, gates, citadel
    const stone = 0x8f8371, wallSeg = (pts, hgt, th, h) => { const a = []; for (let k = 1; k < pts.length; k++) { const [ax, az] = pts[k - 1], [bx, bz] = pts[k], dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz) || 1, nx = -dz / L * th / 2, nz = dx / L * th / 2; const c = [[ax + nx, az + nz], [bx + nx, bz + nz], [bx - nx, bz - nz], [ax - nx, az - nz]]; for (let s = 0; s < 4; s++) { const p = c[s], q = c[(s + 1) % 4]; a.push(p[0], 0, p[1], q[0], 0, q[1], q[0], hgt, q[1], p[0], 0, p[1], q[0], hgt, q[1], p[0], hgt, p[1]); } a.push(c[0][0], hgt, c[0][1], c[1][0], hgt, c[1][1], c[2][0], hgt, c[2][1], c[0][0], hgt, c[0][1], c[2][0], hgt, c[2][1], c[3][0], hgt, c[3][1]); } const m = meshOf(a, stone, h); m.castShadow = true; return m; };
    for (const w of G.wall) add(wallSeg(w, 7, 3.2, 'wall'));
    if (G.cit) add(wallSeg([...G.cit.poly, G.cit.poly[0]], 9, 3.2, 'citadel'));
    const towG = new THREE.CylinderGeometry(4.2, 4.6, 11, 10); towG.translate(0, 5.5, 0); const capG = new THREE.ConeGeometry(5, 5, 10); capG.translate(0, 13.5, 0);
    const tm = new THREE.MeshLambertMaterial({ color: 0x857867 }), cm = new THREE.MeshLambertMaterial({ color: 0x7a3b2c });
    for (const t of G.towers) { const a = new THREE.Mesh(towG, tm), b = new THREE.Mesh(capG, cm); a.position.set(t[0], 0, t[1]); b.position.set(t[0], 0, t[1]); a.userData.h = b.userData.h = 'tower'; a.castShadow = b.castShadow = true; add(a); add(b); }
    for (const g of G.gates) { const m = new THREE.Mesh(new THREE.BoxGeometry(7, 10, 12), tm); m.position.set(g[0], 5, g[1]); m.rotation.y = -g[2]; m.userData.h = 'gate'; m.castShadow = true; add(m); }
    // market stalls
    { const rr = rng('stalls' + curTown[0]), a = []; for (let k = 0; k < Math.round(G.pr / 3); k++) { const an = rr() * 6.28, rd = rr() * G.pr * 0.6, x = G.c0[0] + Math.cos(an) * rd, z = G.c0[1] + Math.sin(an) * rd; a.push(x); a.push(z); }
      const sg = new THREE.BoxGeometry(3, 2.2, 3); sg.translate(0, 1.1, 0); const sm = new THREE.MeshLambertMaterial({ color: 0xd9a35b }); for (let k = 0; k < a.length; k += 2) { const m = new THREE.Mesh(sg, sm); m.position.set(a[k], 0.2, a[k + 1]); m.userData.h = 'stall'; add(m); } }
    // trees, instanced
    if (G.trees && G.trees.length) {
      const cone = new THREE.ConeGeometry(1, 2.6, 7); cone.translate(0, 2.0, 0); const ball = new THREE.IcosahedronGeometry(1, 1); ball.translate(0, 1.9, 0);
      const cs = G.trees.filter((t) => t[3]), bs = G.trees.filter((t) => !t[3]), M = new THREE.Matrix4();
      for (const [list, geo, colr2] of [[cs, cone, 0x4f7240], [bs, ball, 0x6f8f48]]) { if (!list.length) continue; const im = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color: colr2 }), list.length); list.forEach((t, k) => { const s = t[2] * 1.15; M.makeScale(s, s * (1 + (k % 3) * 0.12), s); M.setPosition(t[0], 0, t[1]); im.setMatrixAt(k, M); }); im.castShadow = true; im.userData.h = 'trees'; add(im); }
    }
    // the sun box covers the town
    const S = G.V * 1.1; Object.assign(R.sun.shadow.camera, { left: -S, right: S, top: S, bottom: -S, near: 1, far: 4000 }); R.sun.shadow.camera.updateProjectionMatrix();
    R.dirty = true;
  }
  function fit3() { const G = curG; cam3.x = G.c0[0] * 0.5; cam3.z = G.c0[1] * 0.5; cam3.dT = cam3.d = G.Rt * 2.6; cam3.yaw = 0; cam3.pitch = 0.95; if (R3) R3.dirty = true; }
  function place3() {
    const R = R3, r = t3c.getBoundingClientRect(), w = Math.max(1, r.width), h = Math.max(1, r.height);
    R.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, QL[qLevel].dpr)); R.renderer.setSize(w, h, false); R.renderer.shadowMap.enabled = qLevel !== 'low';
    R.camera.aspect = w / h; R.camera.updateProjectionMatrix();
    const cp = Math.cos(cam3.pitch), sp = Math.sin(cam3.pitch);
    R.camera.position.set(cam3.x + Math.sin(cam3.yaw) * cp * cam3.d, sp * cam3.d, cam3.z + Math.cos(cam3.yaw) * cp * cam3.d); R.camera.lookAt(cam3.x, 0, cam3.z);
    const sa = (+$('#sun').value) * Math.PI / 180; R.sun.position.set(cam3.x + Math.cos(sa) * 900, 1100, cam3.z - Math.sin(sa) * 900); R.sun.target.position.set(cam3.x, 0, cam3.z);
  }
  function labels3() {
    t3lab.textContent = ''; if (!curG) return; const R = R3, r = t3c.getBoundingClientRect(), v = new THREE.Vector3();
    const put = (x, y, z, text, cls) => { v.set(x, y, z).project(R.camera); if (v.z > 1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05) return; const e = document.createElement('div'); e.className = cls; e.textContent = text; e.style.transform = `translate(${((v.x + 1) / 2 * r.width).toFixed(0)}px,${((1 - v.y) / 2 * r.height).toFixed(0)}px) translate(-50%,-100%)`; t3lab.appendChild(e); };
    if (TOWNOPT.districts && curG.dist) for (const q of curG.dist) put(q.x, 26, q.y, q.name, 't3d');
    for (const S of sitesFor(curTown[0])) { const B = curG.bl[S.bi]; if (B) put(B.x, (HEIGHT[B.kind] || [6])[0] + 8, B.y, '\u{1F4CD} ' + S.name, 't3p'); }
    if (tsel >= 0 && curG.bl[tsel]) { const B = curG.bl[tsel]; put(B.x, (HEIGHT[B.kind] || [6])[0] + 6, B.y, B.name || B.kind, 't3s'); }
  }
  function highlight3(i) {
    const R = R3, B = curG && curG.bl[i]; if (!B) { R.hi.visible = false; return; }
    const h = (HEIGHT[B.kind] || [6, 2])[0] + 4, a = []; const P = B.P.map((p) => [B.x + (p[0] - B.x) * 1.08, B.y + (p[1] - B.y) * 1.08]);
    for (let k = 0; k < P.length; k++) { const p = P[k], q = P[(k + 1) % P.length]; a.push(p[0], 0, p[1], q[0], 0, q[1], q[0], h, q[1], p[0], 0, p[1], q[0], h, q[1], p[0], h, p[1]); }
    R.hi.geometry.dispose(); R.hi.geometry = new THREE.BufferGeometry(); R.hi.geometry.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); R.hi.visible = true;
  }
  let hov3 = -1;
  function frame3() {
    if (townEl.hidden || !TOWNOPT.mode3d || !R3) return;
    const e = cam3.dT - cam3.d; if (Math.abs(e) > 0.01) { cam3.d += e * 0.25; R3.dirty = true; }
    if (R3.dirty) { R3.dirty = false; place3(); highlight3(tsel >= 0 ? tsel : hov3); R3.renderer.render(R3.scene, R3.camera); labels3(); }
    requestAnimationFrame(frame3);
  }
  function show3(on) {
    TOWNOPT.mode3d = on; t3c.hidden = t3lab.hidden = !on; $('#t3btn').textContent = on ? '2D plan' : '3D';
    if (on && curG) { build3(curG); R3.dirty = true; requestAnimationFrame(frame3); }
  }
  // what is under the pointer
  function pick3(cx, cy) {
    const R = R3, r = t3c.getBoundingClientRect(), m = new THREE.Vector2((cx - r.left) / r.width * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    R.ray.setFromCamera(m, R.camera); const hit = R.ray.intersectObjects(R.group.children, false)[0]; if (!hit) return null;
    const h = hit.object.userData.h, p = hit.point;
    return { h, bi: h === 'building' ? R.bTri[hit.faceIndex] : -1, x: p.x, y: p.z };
  }
  {
    const pts = new Map(); let moved = 0, pinch = 0, btn = 0;
    t3c.addEventListener('contextmenu', (e) => e.preventDefault());
    t3c.addEventListener('wheel', (e) => { e.preventDefault(); cam3.dT = clamp(cam3.dT * Math.exp(clamp(e.deltaY, -100, 100) * 0.002), 25, curG.V * 4); R3.dirty = true; requestAnimationFrame(frame3); }, { passive: false });
    t3c.addEventListener('pointerdown', (e) => { t3c.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; btn = e.button === 2 || e.shiftKey ? 2 : 0; ttip.classList.remove('on'); });
    t3c.addEventListener('pointermove', (e) => {
      if (!pts.has(e.pointerId)) { if (e.pointerType !== 'touch') hover3(e); return; }
      const p = pts.get(e.pointerId), dx = e.clientX - p[0], dy = e.clientY - p[1]; pts.set(e.pointerId, [e.clientX, e.clientY]); moved += Math.abs(dx) + Math.abs(dy);
      if (pts.size === 2) { const [a, c] = [...pts.values()], d = Math.hypot(a[0] - c[0], a[1] - c[1]); if (pinch) cam3.dT = cam3.d = clamp(cam3.d * pinch / d, 25, curG.V * 4); pinch = d; R3.dirty = true; return; }
      if (btn === 2) { cam3.yaw -= dx * 0.006; cam3.pitch = clamp(cam3.pitch + dy * 0.005, 0.18, 1.5); }
      else { const k = cam3.d / t3c.clientHeight * 0.85, k2 = k / Math.max(0.5, Math.sin(cam3.pitch)), cy = Math.cos(cam3.yaw), sy = Math.sin(cam3.yaw); cam3.x += -cy * dx * k - sy * dy * k2; cam3.z += sy * dx * k - cy * dy * k2; }
      R3.dirty = true; requestAnimationFrame(frame3);
    });
    const up = (e) => { const was = pts.has(e.pointerId); pts.delete(e.pointerId); if (pts.size < 2) pinch = 0; if (was && moved < 5 && e.type === 'pointerup') { const h = pick3(e.clientX, e.clientY); tsel = h && h.bi >= 0 ? h.bi : -1; if (tsel >= 0) setTside(true); townSide(); drawTown(); R3.dirty = true; requestAnimationFrame(frame3); } };
    t3c.addEventListener('pointerup', up); t3c.addEventListener('pointercancel', up); t3c.addEventListener('pointerleave', () => { ttip.classList.remove('on'); if (hov3 >= 0) { hov3 = -1; R3.dirty = true; requestAnimationFrame(frame3); } });
    addEventListener('keydown', (e) => { if (townEl.hidden || !TOWNOPT.mode3d || /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) || !tinner.hidden) return; if (e.key === 'q' || e.key === 'Q') cam3.yaw += 0.12; else if (e.key === 'e' || e.key === 'E') cam3.yaw -= 0.12; else return; R3.dirty = true; requestAnimationFrame(frame3); });
  }
  let hovQ3 = null;
  function hover3(e) {
    hovQ3 = [e.clientX, e.clientY]; requestAnimationFrame(() => {
      if (!hovQ3 || !R3) return; const [cx, cy] = hovQ3; hovQ3 = null; const h = pick3(cx, cy);
      const bi = h && h.bi >= 0 ? h.bi : -1; if (bi !== hov3) { hov3 = bi; R3.dirty = true; requestAnimationFrame(frame3); }
      if (!h) { ttip.classList.remove('on'); return; }
      showTTip(bi >= 0 ? townCardB(bi) : townCardThing(h.h, h.x, h.y), cx, cy);
    });
  }
  $('#t3btn').addEventListener('click', () => { show3(!TOWNOPT.mode3d); if (!TOWNOPT.mode3d) { fitTown(); drawTown(); } });

  // ---- saved game locations inside towns
  const SITES = new Map();
  const sitesFor = (burg) => [...SITES.values()].filter((s) => s.burg === burg).sort((p, q) => p.name.localeCompare(q.name));
  function saveSite(S) {
    if (!canWrite) return; SITES.set(S.id, S);
    if (!db) { localSet('artheria-sites', [...SITES.values()]); return; }
    writeDoc('sites/' + S.id, () => { const c = SITES.get(S.id); return c ? { burg: c.burg, bi: c.bi, x: c.x, y: c.y, name: c.name, kind: c.kind } : null; });
  }
  function delSite(S) { SITES.delete(S.id); if (!db) { localSet('artheria-sites', [...SITES.values()]); return; } writeDoc('sites/' + S.id, () => null); }
  function startSites() {
    const apply = (list) => { SITES.clear(); for (const v of list) if (v && Number.isInteger(v.burg) && Number.isFinite(+v.x)) { if (v.note) oldNotes.push(['site', v.id, String(v.note).slice(0, 2000)]); SITES.set(v.id, { id: v.id, burg: v.burg, bi: Number.isInteger(v.bi) ? v.bi : -1, x: +v.x, y: +v.y, name: String(v.name || 'Unnamed').slice(0, 60), kind: SITE_KINDS.includes(v.kind) ? v.kind : 'Other', note: '' }); } migrateNotes(); if (curTown && !townEl.hidden) { drawTown(); townSide(); } };
    if (!db) { apply(localGet('artheria-sites', [])); return; }
    db.collection('sites').onSnapshot((snap) => apply(snap.docs.filter((d) => d.exists).map((d) => ({ id: d.id, ...d.data() }))), () => {});
  }

