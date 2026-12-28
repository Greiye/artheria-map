  // ---------------------------------------------------------------- the player's view inside the TextTale game (?game, in an iframe)
  // The game sends the places the player has found; this page draws them and keeps the rest of the land a pale sketch.
  // Messages, same origin only. Points are Azgaar coordinates, so they survive a rebuild of the map.
  //   in:  { to: 'artheria-map', type: 'show', pins: [{ id, label, at, current, visited, more }], hint: { at, bearing } | null }
  //        { to: 'artheria-map', type: 'fly', at }      { to: 'artheria-map', type: 'pick', on }
  //   out: { from: 'artheria-map', type: 'ready' | 'failed' | 'open' (id) | 'pick' (at) | 'escape' }
  const mapUnit = R * (box.y - box.x) / MAPW;                                                  // scene units in one map px
  let gamePicking = false, gameShown = false;
  function gameLook() {
    Object.assign(LOOK, { water: false, clouds: false, weather: false, regions: false });     // nothing moves on its own: a still map draws no frames
    Object.assign(LAYERS, { towns: false, markers: false });
    uniforms.uWater.value = uniforms.uClouds.value = uniforms.uWxOn.value = 0;
    for (const q of Object.values(QL)) q.trees = 0;                                            // trees as map symbols, so they fade with the sketch
  }
  function gameFound(points) {
    foundData.fill(0);
    const k = FW / MAPW, r0 = 26, r1 = 70;                                                     // map px: clear to r0, then fading out
    for (const [px, py] of points) {
      for (let j = Math.max(0, Math.floor((py - r1) * k)); j <= Math.min(FH - 1, Math.ceil((py + r1) * k)); j++)
        for (let i = Math.max(0, Math.floor((px - r1) * k)); i <= Math.min(FW - 1, Math.ceil((px + r1) * k)); i++) {
          const v = 255 * (1 - smooth(r0, r1, Math.hypot((i + 0.5) / k - px, (j + 0.5) / k - py)));
          if (v > foundData[j * FW + i]) foundData[j * FW + i] = v;
        }
    }
    foundTex.needsUpdate = true; dirty = true;
  }
  const gamePoint = (at) => (Array.isArray(at) && at.length === 2 && at.every(Number.isFinite) ? T.fromAz(at[0], at[1]) : null);
  function gameShow(m) {
    for (const p of PINS.values()) p.el.remove();
    PINS.clear();
    const found = []; let here = null;
    for (const g of Array.isArray(m.pins) ? m.pins : []) {
      const xy = gamePoint(g.at); if (!xy) continue;
      const el = document.createElement('button'); el.type = 'button';
      el.className = 'pin' + (g.current ? ' here' : '') + (g.visited ? '' : ' heard');
      const box2 = document.createElement('span'), em = document.createElement('em'); em.textContent = String(g.label); box2.appendChild(em);
      if (g.more > 0) { const s = document.createElement('small'); s.textContent = '+' + g.more; box2.appendChild(s); }
      el.appendChild(box2); labelsEl.appendChild(el);
      const act = () => { if (gamePicking) return; tellGame({ type: 'open', id: g.id }); };
      el.addEventListener('pointerdown', (e) => { if (!gamePicking) grabFromPin(e, act); });
      el.addEventListener('click', (e) => { if (e.detail === 0) act(); });                     // keyboard
      PINS.set(String(g.id), { el, x: xy[0], y: xy[1] });
      if (g.visited) found.push(xy);
      if (g.current) here = xy;
    }
    const hp = m.hint && gamePoint(m.hint.at);
    if (hp && Number.isFinite(m.hint.bearing)) {
      const a = m.hint.bearing * Math.PI / 180, el = document.createElement('div'); el.className = 'pin hintpin'; el.setAttribute('aria-hidden', 'true');
      el.innerHTML = '<svg viewBox="-12 -12 24 24"><path d="M0-10L7 8 0 4-7 8Z"/></svg>'; labelsEl.appendChild(el);
      const p = { el, x: hp[0], y: hp[1] };
      p.turn = () => { const d = upp() * 74 / mapUnit; p.x = hp[0] + Math.sin(a) * d; p.y = hp[1] - Math.cos(a) * d; el.firstChild.style.transform = `rotate(${(a - view.yaw).toFixed(3)}rad)`; };   // always the same distance on screen
      PINS.set('hint', p);
    }
    gameFound(found);
    const c = here || found[0];
    if (!gameShown && c) { gameShown = true; const ll = T.lonlat(c[0], c[1]); view.lon = view.lonT = ll[0]; view.lat = view.latT = ll[1]; 
      const span = clamp(3 * Math.max(...[...PINS.values()].map((p) => Math.hypot(p.x - c[0], p.y - c[1]))), 110, 700);      // map px across the shorter side
      view.d = view.dT = clamp(span * mapUnit / 2 / Math.tan(FOV / 2) / Math.min(1, vw / vh), dMin(), dFit); detailSoon();
    }
    dirty = true;
  }
  // names that would cover each other shrink to a dot: where you are wins, then places you have been, then rumours
  function gameDeclutter() {
    const kept = [];
    const rank = (p) => (p.el.classList.contains('here') ? 0 : p.el.classList.contains('heard') ? 2 : 1);
    for (const p of [...PINS.values()].filter((q) => !q.turn && q.el.style.display !== 'none').sort((a, b) => rank(a) - rank(b))) {
      p.el.classList.remove('dot'); const r = p.el.getBoundingClientRect();
      const hit = kept.some((k) => r.left < k.right + 2 && r.right > k.left - 2 && r.top < k.bottom - 8 && r.bottom - 8 > k.top);
      if (hit) { p.el.classList.add('dot'); const m = /translate\((-?[\d.]+)px,(-?[\d.]+)px\)/.exec(p.el.style.transform); if (m) p.el.style.transform = `translate(${(+m[1] + r.width / 2 - 7).toFixed(1)}px,${(+m[2] + r.height - 16).toFixed(1)}px)`; }
      else kept.push(r);
    }
  }
  function gameTap(sx, sy) { if (!gamePicking) return; const m = pick(sx, sy); if (m) tellGame({ type: 'pick', at: T.toAz(m[0], m[1]).map((v) => Math.round(v * 10) / 10) }); }
  function startGame() {
    addEventListener('message', (e) => {
      if (e.origin !== location.origin || e.source !== window.parent || !e.data || e.data.to !== 'artheria-map') return;
      const m = e.data;
      if (m.type === 'show') gameShow(m);
      else if (m.type === 'fly') { const p = gamePoint(m.at); if (p) flyTo(p[0], p[1]); }
      else if (m.type === 'pick') { gamePicking = !!m.on; canvas.classList.toggle('placing', gamePicking); }
    });
    addEventListener('keydown', (e) => { if (e.key === 'Escape') tellGame({ type: 'escape' }); });   // the game closes the map: it cannot hear keys typed in here
    canvas.addEventListener('webglcontextrestored', () => { dirty = true; });                  // iPhones drop the 3D context in the background
    tellGame({ type: 'ready' });
  }

