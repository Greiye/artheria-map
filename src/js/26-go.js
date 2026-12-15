  // ---------------------------------------------------------------- go
  resize();
  setMode('biomes');
  startNames(); startLocations(); startSites(); startNpcs(); startHooks(); startInteriors(); startCampaign();
  for (const b of document.querySelectorAll('#qseg button')) b.addEventListener('click', () => setQuality(b.dataset.q, false));
  setQuality(qMode === 'auto' ? qLevel : qMode, qMode === 'auto');
  $('#loading').classList.add('done');
  requestAnimationFrame(frame);
  window.__map = { treeCount: () => TREES.n, treeInst: () => treeGeos.map((g) => g.instanceCount), weatherAt: (x, y) => weatherAt(x, y), setDay: (d) => setDay(d), flyTo: (x, y) => flyTo(x, y), setD(k) { view.d = view.dT = dFit * k; dirty = true; }, openTown, genTown, SITES, updateDetail, pickLoose, view, uniforms, T, D, pick, zoomBy, panBy, get dFit() { return dFit; }, infoAt, PINS, LOCS, pickTrip };
})();
