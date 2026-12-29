  // ---------------------------------------------------------------- go
  if (GAME) gameLook();
  resize();
  setMode('biomes');
  if (!GAME) { startNames(); startLocations(); startSites(); startNpcs(); startHooks(); startInteriors(); startCampaign(); }
  // the side panel: hidden by default, toggled by the button or the \ key
  const ptog = $('#ptog');
  function setPanel(on) { document.body.classList.toggle('poff', !on); ptog.setAttribute('aria-expanded', String(on)); ptog.innerHTML = on ? '&#10005; Hide panel' : '&#9776; Layers &amp; tools'; }
  ptog.addEventListener('click', () => setPanel(document.body.classList.contains('poff')));
  addEventListener('keydown', (e) => { if (e.key === '\\' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) setPanel(document.body.classList.contains('poff')); });
  new MutationObserver(() => document.body.classList.toggle('town-open', !townEl.hidden)).observe(townEl, { attributes: true, attributeFilter: ['hidden'] });
  for (const b of document.querySelectorAll('#qseg button')) b.addEventListener('click', () => setQuality(b.dataset.q, false));
  setQuality(qMode === 'auto' ? qLevel : qMode, qMode === 'auto');
  $('#loading').classList.add('done');
  requestAnimationFrame(frame);
  if (GAME) startGame();
  window.__map = { treeCount: () => TREES.n, treeInst: () => treeGeos.map((g) => g.instanceCount), weatherAt: (x, y) => weatherAt(x, y), setDay: (d) => setDay(d), flyTo: (x, y) => flyTo(x, y), setD(k) { view.d = view.dT = dFit * k; dirty = true; }, openTown, genTown, SITES, updateDetail, pickLoose, view, uniforms, T, D, pick, zoomBy, panBy, get dFit() { return dFit; }, infoAt, PINS, LOCS, pickTrip };
})();
