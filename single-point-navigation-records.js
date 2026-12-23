(() => {
  const prefix = 'patrol-single-point-navigation:';
  const formatTime = value => new Date(value).toLocaleString('sv-SE');

  function read(id) {
    const raw = localStorage.getItem(prefix + id);
    if (!raw) return null;
    const record = JSON.parse(raw);
    record.taskName = '单点导航';
    if (record.status === '进行中' && Date.now() >= record.arrivalAt) {
      return {...record, status: '已完成', end: formatTime(record.arrivalAt)};
    }
    return record;
  }

  function list() {
    return Object.keys(localStorage)
      .filter(key => key.startsWith(prefix))
      .map(key => read(key.slice(prefix.length)))
      .filter(Boolean);
  }

  function start({device, mapName, operator, point}) {
    const startAt = Date.now();
    const {x, y, angle} = point;
    const rId = crypto.randomUUID();
    const record = {
      rId, executionType: 'navigation', taskName: '单点导航',
      device, mapName, operator, point: {x, y, angle},
      start: formatTime(startAt), end: '-', status: '进行中', arrivalAt: startAt + 8000
    };
    localStorage.setItem(prefix + rId, JSON.stringify(record));
    return record;
  }

  function finish(id, status, reason = '') {
    const record = read(id);
    if (record?.status !== '进行中') return record;
    const result = {...record, status, reason, end: formatTime(Date.now())};
    localStorage.setItem(prefix + id, JSON.stringify(result));
    return result;
  }

  window.SinglePointNavigationRecords = {prefix, list, read, start, finish};
})();
