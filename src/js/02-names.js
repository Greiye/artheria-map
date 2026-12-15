  // ---------------------------------------------------------------- names: Azgaar's, unless renamed here
  const NAMES = new Map();
  const nm = (kind, i, fb) => NAMES.get(kind + '-' + i) || fb;
  const stateName = (i) => nm('state', i, D.states[i] ? D.states[i][0] : '');
  const cultureName = (i) => nm('culture', i, D.cultures[i] ? D.cultures[i][0] : '');
  const religionName = (i) => nm('religion', i, D.religions[i] ? D.religions[i][0] : '');
  const provinceName = (i) => nm('province', i, D.provinces[i] ? D.provinces[i][0] : '');
  const burgById = new Map(D.burgs.map((b) => [b[0], b]));
  const burgName = (i) => nm('burg', i, burgById.has(i) ? burgById.get(i)[1] : '');

