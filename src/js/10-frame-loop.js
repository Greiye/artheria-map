  // ---------------------------------------------------------------- frame loop: draws only when something changed
  let last = performance.now(), slowFrames = 0, lastAnim = performance.now(), animGap = 33, renderMs = 5;
  let qEma = 16, qSlow = 0, qFast = 0, qLastUp = 0;
  function autoQuality(ms, now) {
    if (qMode !== 'auto' || document.hidden || ms > 500) return;
    qEma = qEma * 0.92 + ms * 0.08;
    if (qEma > 48) { qSlow++; qFast = 0; } else if (qEma < 22) { qFast++; qSlow = 0; } else { qSlow = Math.max(0, qSlow - 1); qFast = Math.max(0, qFast - 1); }
    const i = QORDER.indexOf(qLevel);
    if (qSlow > 45 && i > 0) { setQuality(QORDER[i - 1], true); qSlow = 0; qEma = 30; }
    else if (qFast > 400 && i < 2 && now - qLastUp > 30000) { setQuality(QORDER[i + 1], true); qFast = 0; qLastUp = now; }
  }
  function setQuality(level, auto) {
    if (!auto) { qMode = level; try { localStorage.setItem('artheria-quality', level); } catch (e) {} }
    qLevel = qMode === 'auto' ? (QL[level] ? level : qLevel) : level;
    for (const b of document.querySelectorAll('#qseg button')) b.classList.toggle('on', b.dataset.q === qMode);
    $('#qlvl').textContent = qMode === 'auto' ? 'Auto · ' + ({ high: 'High', med: 'Medium', low: 'Low' })[qLevel] : '';
    treeKey = ''; resize();
  }
  function frame(now) {
    const rawDt = now - last, dt = Math.min(0.05, rawDt / 1000); last = now;
    const k = 1 - Math.exp(-dt * 7);
    let moving = false;
    if (spin) { if (uniforms.uT.value > 0.5) view.lonT += dt * 0.12; else view.yawT += dt * 0.12; }
    { let dy = view.yawT - view.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); if (Math.abs(dy) > 1e-4) { view.yaw += dy * k; moving = true; } else view.yaw = view.yawT; syncHeading(); }
    for (const [a, b] of [['d', 'dT'], ['lon', 'lonT'], ['lat', 'latT']]) {
      const diff = view[b] - view[a]; if (Math.abs(diff) > (a === 'd' ? view.d * 1e-4 : 1e-6)) { view[a] += diff * (a === 'd' ? 1 - Math.exp(-dt * 3.2) : k); moving = true; } else view[a] = view[b];
    }
    weatherTick(dt);
    if (animating() && !document.hidden && now - lastAnim > animGap) { uniforms.uTime.value += (now - lastAnim) / 1000; lastAnim = now; dirty = true; if (spin && LOOK.night) { tod = (tod + dt * 0.4) % 24; setTod(); } }
    if (moving || dirty || interacting) {
      const r0 = performance.now(); updateCamera(); renderer.render(scene, cam); placeLabels(); updateRose(); dirty = false;
      renderMs = renderMs * 0.9 + (performance.now() - r0) * 0.1; animGap = clamp(renderMs * 4, QL[qLevel].gap, 250); autoQuality(rawDt, now);      // animation never takes more than about a quarter of the time
      // dynamic render resolution: drop to 1x while frames run long, go back up when still
      if (moving || interacting) { if (dt > 0.03) slowFrames++; else slowFrames = Math.max(0, slowFrames - 1); if (slowFrames > 8 && quality > 1) { quality = 1; resize(); slowFrames = 0; } }
      if (moving) detailSoon();
    } else if (quality < 2 && (window.devicePixelRatio || 1) > 1) { quality = 2; resize(); }
    requestAnimationFrame(frame);
  }

