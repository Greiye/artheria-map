  // ---------------------------------------------------------------- high-resolution picture of the current view, labels included
  $('#b-shot').addEventListener('click', async () => {
    const k = clamp(Math.floor(Math.min(maxTex, 8192) / Math.max(vw, vh)), 1, 3), was = renderer.getPixelRatio();
    renderer.setPixelRatio(k); renderer.setSize(vw, vh, false); updateDetail(); updateCamera(); renderer.render(scene, cam);
    const out = document.createElement('canvas'); out.width = canvas.width; out.height = canvas.height;
    const c = out.getContext('2d'); c.drawImage(canvas, 0, 0); c.scale(k, k);
    const sr = stage.getBoundingClientRect();
    for (const e of labelsEl.querySelectorAll('.lbl,.rlbl,.pin')) {
      if (e.style.display === 'none') continue;
      const r = (e.classList.contains('pin') ? e.querySelector('span') : e).getBoundingClientRect(), cs = getComputedStyle(e.classList.contains('pin') ? e.querySelector('em') : e);
      const x = r.left - sr.left, y = r.top - sr.top;
      if (e.classList.contains('pin')) { c.fillStyle = '#fffaf0'; c.strokeStyle = 'rgba(43,33,24,.3)'; c.beginPath(); c.roundRect ? c.roundRect(x, y, r.width, r.height, 7) : c.rect(x, y, r.width, r.height); c.fill(); c.stroke(); }
      c.font = cs.fontStyle + ' ' + cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily; c.textBaseline = 'middle';
      const txt = e.classList.contains('pin') ? e.querySelector('em').textContent : e.textContent, tx = e.classList.contains('pin') ? x + 8 : x + (e.classList.contains('lbl') && !e.classList.contains('mk') ? 8 : 0), ty = y + r.height / 2;
      if (e.classList.contains('rlbl')) { c.save(); c.letterSpacing = '0.22em'; }
      c.lineJoin = 'round'; c.lineWidth = 3; c.strokeStyle = 'rgba(248,240,220,.9)'; if (!e.classList.contains('pin')) c.strokeText(e.classList.contains('rlbl') ? txt.toUpperCase() : txt, tx, ty);
      c.fillStyle = cs.color; c.fillText(e.classList.contains('rlbl') ? txt.toUpperCase() : txt, tx, ty);
      if (e.classList.contains('rlbl')) c.restore();
      if (e.classList.contains('lbl') && !e.classList.contains('mk')) { c.fillStyle = e.classList.contains('cap') ? '#a8322a' : '#2b2118'; c.beginPath(); c.arc(x + 3, ty, e.classList.contains('cap') ? 3.2 : 2.2, 0, 7); c.fill(); }
    }
    renderer.setPixelRatio(was); renderer.setSize(vw, vh, false); dirty = true; detailSoon();
    const blob = await new Promise((r) => out.toBlob(r, 'image/png'));
    const filename = (NAMES.get('world') || 'Artheria').replace(/[^\w-]+/g, '-') + '-view.png', d = await dl;
    if (d) { try { await d.save({ filename, data: blob }); return; } catch (e) { if (e && e.code === 'not_granted') return; } }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; document.body.appendChild(a); a.click(); a.remove();
  });

