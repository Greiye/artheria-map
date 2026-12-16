  // ---------------------------------------------------------------- bottom sheet on phones
  const panel = $('#panel'), handle = $('#handle');
  function setSheet(open) { panel.classList.toggle('open', open); handle.setAttribute('aria-expanded', String(open)); }
  handle.addEventListener('click', () => setSheet(!panel.classList.contains('open')));

