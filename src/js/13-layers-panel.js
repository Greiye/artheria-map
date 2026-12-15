  // ---------------------------------------------------------------- layers panel
  const modeBtns = document.querySelectorAll('#modes button');
  function setMode(m) { mode = m; for (const b of modeBtns) b.classList.toggle('on', b.dataset.mode === m); uniforms.uMode.value = m === 'elevation' ? 0 : 1; repaintBase(); paintLegend(); }
  for (const b of modeBtns) b.addEventListener('click', () => setMode(b.dataset.mode));
  for (const b of document.querySelectorAll('#toggles button')) b.addEventListener('click', () => {
    const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(on)); LAYERS[b.dataset.layer] = on;
    uniforms.uGrid.value = LAYERS.grid ? 1 : 0; uniforms.uTerr.value = LAYERS.terrace ? 1 : 0;
    if (b.dataset.layer === 'rivers' || b.dataset.layer === 'roads' || b.dataset.layer === 'trees') { repaintBase(); treesSoon(); }
    dirty = true; if (b.dataset.layer === 'terrace') paintLegend();
  });
  const relief = $('#relief'), sunEl = $('#sun');
  relief.addEventListener('input', () => { uniforms.uDisp.value = 11 * +relief.value; $('#relief-o').textContent = (+relief.value).toFixed(1) + '×'; dirty = true; });
  tiltEl.addEventListener('input', () => { view.tilt = +tiltEl.value * Math.PI / 180; $('#tilt-o').textContent = tiltEl.value + '°'; dirty = true; });
  const setSun = () => { const a = +sunEl.value * Math.PI / 180; uniforms.uSun.value.set(Math.cos(a) * 0.75, Math.sin(a) * 0.75, 0.65).normalize(); $('#sun-o').textContent = ['E', 'NE', 'N', 'NW', 'W', 'SW', 'S', 'SE'][Math.round(+sunEl.value / 45) % 8]; dirty = true; };
  sunEl.addEventListener('input', setSun); setSun();
  const LOOK = { water: true, clouds: true, night: false, regions: true, fine: true, weather: true };
  const animating = () => LOOK.water || LOOK.clouds || LOOK.weather;
  let tod = 14, sunDecl = 12 * Math.PI / 180; const todEl = $('#tod');
  function setTod() {
    const c = T.lonlat(MAPW / 2, MAPH / 2);
    uniforms.uSunLL.value.set(c[0] + (12 - tod) * Math.PI / 12, sunDecl);
    const h = Math.floor(tod), m = Math.round((tod - h) * 60); $('#tod-o').textContent = String(h % 24).padStart(2, '0') + ':' + String(m).padStart(2, '0');
    if (document.activeElement !== todEl) todEl.value = tod; dirty = true;
  }
  todEl.addEventListener('input', () => { tod = +todEl.value; setTod(); });
  for (const b of document.querySelectorAll('#looks button')) b.addEventListener('click', () => {
    const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(on)); LOOK[b.dataset.look] = on;
    if (b.dataset.look === 'fine') detailSoon();
    uniforms.uWater.value = LOOK.water ? 1 : 0; uniforms.uClouds.value = LOOK.clouds ? 1 : 0; uniforms.uNight.value = LOOK.night ? 1 : 0; uniforms.uWxOn.value = LOOK.weather ? 1 : 0; dirty = true;
  });
  setTod();
  uniforms.uDisp.value = 11 * +relief.value;
