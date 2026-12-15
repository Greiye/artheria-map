  // ---------------------------------------------------------------- shared saving
  const noteEl = $('#locnote'), note = (t) => { noteEl.textContent = t || ''; };
  const writing = new Map();
  async function writeDoc(path, getBody) {
    if (writing.get(path)) { writing.set(path, 'again'); return; }
    writing.set(path, true);
    try { for (;;) { const body = getBody(); if (body) await db.doc(path).set(body); else await db.doc(path).delete(); if (writing.get(path) !== 'again') break; writing.set(path, true); } }
    catch (e) { note(e && e.code === 'quota_exceeded' ? 'The map’s storage is full: delete something first.' : 'That change wasn’t saved. Try again in a moment.'); }
    writing.delete(path);
  }
  const localGet = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
  const localSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  // ---- DM-only data: notes and the secret salt live under the owner's private path. Nobody else can read it, players included,
  // and NPC secrets are drawn with that salt, so they cannot be worked out from the page's code either.
  let ME = null, SALT = '', privReady = false;
  const PRIV = new Map();
  const privCol = () => (ME ? 'data/users/' + ME : null);
  function privGet(k) { return PRIV.get(k); }
  function privSet(k, v) {
    if (!canWrite) return; if (v == null || v === '' || (typeof v === 'object' && !Object.values(v).some(Boolean))) PRIV.delete(k); else PRIV.set(k, v);
    if (!db) { localSet('artheria-private', [...PRIV]); return; }
    const col = privCol(); if (!col) return;
    writeDoc(col + '/' + k, () => { const x = PRIV.get(k); return x == null ? null : { v: x }; });
  }
  function startPrivate() {
    if (!canWrite) return;
    const apply = (rows, fresh) => {
      PRIV.clear(); for (const [k, v] of rows) PRIV.set(k, v);
      SALT = typeof PRIV.get('salt') === 'string' ? PRIV.get('salt') : '';
      if (!SALT && fresh) { SALT = Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) => n.toString(36)).join(''); privSet('salt', SALT); }
      privReady = true; migrateNotes(); refreshDM();
    };
    if (!db) { apply(localGet('artheria-private', []), true); return; }
    const col = privCol(); if (!col) return;
    db.collection(col).onSnapshot((snap) => apply(snap.docs.filter((d) => d.exists).map((d) => [d.id, d.data().v]), !snap.metadata.fromCache), () => {});
  }
  if (db && who && canWrite) within(who.id(), 5000).then((id) => { if (id) { ME = id; startPrivate(); } }); else if (!db) setTimeout(startPrivate, 0);
  function refreshDM() { if (typeof curTown !== 'undefined' && curTown && !townEl.hidden) { anchorTown(); townSide(); drawTown(); } if (typeof curInt !== 'undefined' && curInt && !tinner.hidden) { curInt.I = withSaved(curInt.I0); drawInterior(); intSide(); } }

  const titleEl = $('#wtitle');
  function applyNames() {
    for (const L of labels) if (L.kind === 'town') L.el.textContent = burgName(L.id);
    const w = NAMES.get('world') || 'Artheria';
    if (document.activeElement !== titleEl) titleEl.value = w;
    $('#hudname').textContent = w; $('#hname').textContent = w; document.title = w + ' world map';
    for (const inp of legend.querySelectorAll('input')) if (document.activeElement !== inp && NAMES.has(inp.dataset.key)) inp.value = NAMES.get(inp.dataset.key);
    for (const L of LOCS.values()) upsertPin(L);
    dirty = true;
  }
  function saveName(key, val) {
    if (!canWrite) return;
    if (val) NAMES.set(key, val.slice(0, 40)); else NAMES.delete(key);
    applyNames();
    if (!db) { localSet('artheria-names', [...NAMES]); return; }
    writeDoc('names/' + key, () => (NAMES.has(key) ? { name: NAMES.get(key) } : null));
  }
  titleEl.readOnly = !canWrite;
  titleEl.addEventListener('keydown', (e) => { if (e.key === 'Enter') titleEl.blur(); });
  titleEl.addEventListener('change', () => saveName('world', titleEl.value.trim() || 'Artheria'));
  function startNames() {
    if (!db) { for (const [k, v] of localGet('artheria-names', [])) NAMES.set(k, v); applyNames(); return; }
    db.collection('names').onSnapshot((snap) => { NAMES.clear(); for (const d of snap.docs) if (d.exists && typeof d.data().name === 'string') NAMES.set(d.id, d.data().name.slice(0, 40)); applyNames(); paintLegend(); }, () => {});
  }

