(async () => {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const hex2rgb = (h) => { h = String(h).replace('#', ''); if (h.length === 3) h = h.split('').map((c) => c + c).join(''); const v = parseInt(h.slice(0, 6), 16) || 0; return [(v >> 16) & 255, (v >> 8) & 255, v & 255]; };
  // ?game: the player's view inside the TextTale game. No panels, no generated names, no weather; see 27b-game-view.js.
  const GAME = new URLSearchParams(location.search).has('game') && window.parent !== window;
  const tellGame = (m) => { if (GAME) window.parent.postMessage({ from: 'artheria-map', ...m }, location.origin); };
  if (GAME) { document.body.classList.add('game'); addEventListener('unhandledrejection', () => tellGame({ type: 'failed' })); }
  if (!window.THREE) tellGame({ type: 'failed' });
  if (!window.THREE) { $('#loading').textContent = 'The 3D library did not load. Check the connection and reload.'; return; }

