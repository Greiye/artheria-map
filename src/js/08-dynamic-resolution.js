  // ---------------------------------------------------------------- dynamic resolution: repaint the window you are looking at
  let detTimer = 0;
  function detailSoon() { clearTimeout(detTimer); detTimer = setTimeout(updateDetail, 140); }
  function updateDetail() {
    const t = uniforms.uT.value;
    tileMesh.visible = false; showTrees(false);
    if (t > 0.3) { uniforms.uDetOn.value = 0; dirty = true; return; }
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, ok = 0;
    for (const [fx, fy] of [[0, 0], [1, 0], [0, 1], [1, 1], [0.5, 0], [0.5, 1], [0, 0.5], [1, 0.5], [0.5, 0.5]]) {
      const m = pickLoose(fx * vw, fy * vh); if (!m) continue; ok++;
      x0 = Math.min(x0, m[0]); y0 = Math.min(y0, m[1]); x1 = Math.max(x1, m[0]); y1 = Math.max(y1, m[1]);
    }
    if (!ok) { uniforms.uDetOn.value = 0; dirty = true; return; }
    const pad = 0.12 * Math.max(x1 - x0, y1 - y0, 40); x0 = clamp(x0 - pad, 0, MAPW); y0 = clamp(y0 - pad, 0, MAPH); x1 = clamp(x1 + pad, 0, MAPW); y1 = clamp(y1 + pad, 0, MAPH);
    const ppm = vw * renderer.getPixelRatio() / Math.max(1, x1 - x0);          // screen px per map px
    if (ppm < BW / MAPW * 1.15 || x1 - x0 < 4 || y1 - y0 < 4) { uniforms.uDetOn.value = 0; dirty = true; return; }
    const w = x1 - x0, h = y1 - y0;
    detCv.width = w >= h ? DW : Math.max(64, Math.round(DW * w / h)); detCv.height = w >= h ? Math.max(64, Math.round(DW * h / w)) : DW;
    const tile3D = LOOK.fine && w < MAPW * 0.2 && t < 0.05;
    treeSyms = !(tile3D && QL[qLevel].trees > 0); paint(detCv, x0, y0, x1, y1); treeSyms = false;
    detTex.dispose(); detTex.needsUpdate = true;
    uniforms.uDetRect.value.set(x0 / MAPW, y0 / MAPH, x1 / MAPW, y1 / MAPH);
    uniforms.uDetOn.value = 1; dirty = true;
    // the close-up terrain tile: only when a small piece of the map fills the view
    if (LOOK.fine && w < MAPW * 0.2 && t < 0.05) { buildTileHeights(x0, y0, x1, y1); tileU.uUvRect.value.set(x0 / MAPW, y0 / MAPH, x1 / MAPW, y1 / MAPH); tileMesh.visible = true; tileU.uMicro.value = QL[qLevel].micro; if (LAYERS.trees && QL[qLevel].trees > 0) { buildTrees(x0, y0, x1, y1); showTrees(true); } }
  }
  function pickLoose(sx, sy) {               // like pick, but onto the flat plane even off the map (clamped)
    ray.setFromCamera(new THREE.Vector2(sx / vw * 2 - 1, -sy / vh * 2 + 1), cam);
    const o = ray.ray.origin, d = ray.ray.direction; if (d.z > -1e-6) return null;
    const k = -o.z / d.z, x = o.x + d.x * k, y = o.y + d.y * k;
    const m = T.fromLL(view.lon + x / R, view.lat + y / R);
    return [clamp(m[0], -MAPW, 2 * MAPW), clamp(m[1], -MAPH, 2 * MAPH)];
  }
  function treesSoon() { treeKey = ''; detailSoon(); }
  function repaintBase() { treeSyms = true; paint(baseCv, 0, 0, MAPW, MAPH); treeSyms = false; baseTex.needsUpdate = true; detailSoon(); dirty = true; }

