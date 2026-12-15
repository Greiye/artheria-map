  // ---------------------------------------------------------------- camera: one zoom that runs from street to orbit
  const view = { lon: 0, lat: 0, lonT: 0, latT: 0, d: 1, dT: 1, tilt: 38 * Math.PI / 180, yaw: 0, yawT: 0 };
  let spin = false;
  const tiltEl = $('#tilt');
  { const c = T.lonlat(MAPW / 2, MAPH / 2); view.lon = view.lonT = c[0]; view.lat = view.latT = c[1]; }
  let vw = 1, vh = 1, dFit = 1, dirty = true, interacting = 0;
  const FOV = 40 * Math.PI / 180;
  function fitDistance() {
    const wu = R * (box.y - box.x), hu = R * (box.z - box.w), tn = Math.tan(FOV / 2);
    return Math.max(hu / 2 / tn, wu / 2 / tn / (vw / vh)) * 1.06;
  }
  const dMin = () => dFit / 60, dMax = () => Math.max(dFit * 4.2, R * 3.4);   // a bigger planet still zooms out to the whole globe
  const tOf = (d) => smooth(dFit * 1.12, dFit * 3.2, d);
  function resize() {
    vw = Math.max(1, stage.clientWidth); vh = Math.max(1, stage.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, quality, QL[qLevel].dpr)); renderer.setSize(vw, vh, false);
    cam.aspect = vw / vh; cam.updateProjectionMatrix();
    const was = dFit; dFit = fitDistance();
    if (was === 1) view.d = view.dT = dFit; else { view.d *= dFit / was; view.dT *= dFit / was; }
    dirty = true; detailSoon();
  }
  let quality = 2;
  // quality levels; Auto starts high and steps down while frames run slow, back up when there is room
  const QL = { high: { dpr: 2, trees: 24000, micro: 1, gap: 33 }, med: { dpr: 1.5, trees: 10000, micro: 1, gap: 45 }, low: { dpr: 0.85, trees: 0, micro: 0, gap: 90 } };
  const QORDER = ['low', 'med', 'high'];
  let qMode = 'auto'; try { const v = localStorage.getItem('artheria-quality'); if (v && (v === 'auto' || QL[v])) qMode = v; } catch (e) {}
  let qLevel = qMode === 'auto' ? (small ? 'med' : 'high') : qMode;
  new ResizeObserver(resize).observe(stage);

  function updateCamera() {
    const t = tOf(view.d); uniforms.uT.value = t;
    uniforms.uView.value.set(view.lon, view.lat);
    const tilt = view.tilt * (1 - t);
    const d = view.d;
    const cy = Math.cos(view.yaw), sy = Math.sin(view.yaw);
    cam.position.set(-Math.sin(tilt) * d * sy, -Math.sin(tilt) * d * cy, Math.cos(tilt) * d);      // heading = the compass direction at the top of the screen
    cam.up.set(sy, cy, 0); cam.lookAt(0, 0, 0);
    cam.near = Math.max(0.5, d * 0.05); cam.far = d * 20 + R * 4; cam.updateProjectionMatrix();
    const bg = new THREE.Color(0xe7e1d4).lerp(new THREE.Color(0x1f2330), t);
    renderer.setClearColor(bg, 1); uniforms.uBg.value.copy(bg);
    uniforms.uFade.value.set(d * 1.6, d * 5);
    stage.classList.toggle('night', t > 0.5);
    $('#b-flat').classList.toggle('on', t < 0.5); $('#b-globe').classList.toggle('on', t >= 0.5);
  }

