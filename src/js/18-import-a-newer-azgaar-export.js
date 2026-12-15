  // ---------------------------------------------------------------- import a newer Azgaar export
  const fileIn = $('#azfile'), impBtn = $('#import'), wnote = (t) => { $('#worldnote').textContent = t || ''; };
  impBtn.hidden = !canWrite || (!!db && !assets);
  impBtn.addEventListener('click', () => fileIn.click());
  fileIn.addEventListener('change', async () => {
    const f = fileIn.files && fileIn.files[0]; fileIn.value = ''; if (!f) return;
    wnote('Reading ' + f.name + '…');
    try {
      const nd = World.fromAzgaar(JSON.parse(await f.text())); World.build(nd);
      const txt = JSON.stringify(nd);
      if (db) {
        if (!assets) throw new Error('Importing needs edit access to this map.');
        const up = await assets.upload(new Blob([txt], { type: 'application/json' }));
        await db.doc('world/main').set({ asset: up.id, source: nd.source, importedAt: new Date().toISOString() });
      } else localStorage.setItem('artheria-world', txt);
      wnote('Imported. Loading the new map…'); setTimeout(() => location.reload(), 400);
    } catch (e) { wnote('Couldn’t import that file: ' + (e && e.message ? e.message : 'unknown error')); }
  });

