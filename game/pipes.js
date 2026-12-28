App.register('pipes', { music: 'pipes', name: 'Pipe Link', icon: '🔗', colors: ['#4cc9f0', '#3a86ff'], tagline: 'Connect matching dots' }, (root, api) => {
  const { h } = api;
  const COLORS = ['#ef476f', '#ffd166', '#06d6a0', '#4cc9f0', '#c77dff', '#f78c6b', '#ffffff', '#8ac926', '#ff70a6', '#4361ee', '#b5838d', '#2ec4b6', '#e9c46a', '#9b5de5'];
  const SIZES = [5, 6, 7, 8, 9];
  let size = api.store.get('pipes:size', 5), level = api.store.get('pipes:level:' + size, 1);
  let N, ends, paths, drawing, moves, solved, startTime;
  const seg = api.diff(SIZES.map(s => `${s}×${s}`), (v) => { size = SIZES[v]; api.store.set('pipes:size', size); level = api.store.get('pipes:level:' + size, 1); newPuzzle(); }, Math.max(0, SIZES.indexOf(size)), 'size');
  size = SIZES[seg.value()]; level = api.store.get('pipes:level:' + size, 1);
  const lvl = h('div', { class: 'pill' });
  const prog = h('div', { class: 'pill' });
  const area = h('div', { class: 'pp-area' });
  root.append(h('div', { class: 'hud' }, seg), h('div', { class: 'hud' }, lvl, prog), area);
  api.action('↺', () => { paths = paths.map(() => []); upd(); draw(); }, 'Clear');
  api.action('💡', () => hint(), 'Hint');
  api.help('Drag to connect each pair of matching dots with a pipe.\nPipes can\'t cross or overlap.\nFill EVERY square on the board to complete the level.\nTap the bulb for a hint.');
  let cs, ox, oy;
  const cv = U.canvas(area, (o) => { cs = Math.floor(Math.min(o.w - 20, o.h - 20) / N); ox = Math.floor((o.w - cs * N) / 2); oy = Math.floor((o.h - cs * N) / 2); draw(); });
  const g = cv.g;

  // ----- generator: random path cover of the grid, seeded by size+level so levels are stable -----
  function generate(n, seed) {
    const rnd = U.seeded(seed * 9973 + n * 31);
    for (let attempt = 0; attempt < 400; attempt++) {
      const owner = Array(n * n).fill(-1); const ps = [];
      const order = [...Array(n * n).keys()].sort(() => rnd() - .5);
      const nbs = (i) => { const x = i % n, y = (i / n) | 0, o = []; if (x > 0) o.push(i - 1); if (x < n - 1) o.push(i + 1); if (y > 0) o.push(i - n); if (y < n - 1) o.push(i + n); return o; };
      const freeDeg = (i) => nbs(i).filter(j => owner[j] < 0).length;
      for (const s of order) {
        if (owner[s] >= 0) continue;
        const p = [s]; owner[s] = ps.length;
        const target = 3 + Math.floor(rnd() * n * 1.6);
        while (p.length < target) {
          const cur = p[p.length - 1];
          const opts = nbs(cur).filter(j => owner[j] < 0);
          if (!opts.length) break;
          // prefer squares with few free neighbors (Warnsdorff) to avoid leaving isolated holes
          opts.sort((a, b) => freeDeg(a) - freeDeg(b) + (rnd() - .5) * 1.5);
          const nx = opts[0]; owner[nx] = ps.length; p.push(nx);
          // don't cross back adjacent to own path body (keeps pipes looking clean & unique-ish)
        }
        ps.push(p);
      }
      // merge singletons/pairs into neighbor path ends
      let ok = true;
      for (let k = 0; k < ps.length; k++) {
        const p = ps[k]; if (!p || p.length >= 3) continue;
        let merged = false;
        for (const end of [p[0], p[p.length - 1]]) {
          for (const j of nbs(end)) {
            const q = ps[owner[j]]; if (!q || q === p) continue;
            if (q[0] === j) { const np = (end === p[0] ? [...p].reverse() : p).concat(q); ps[owner[j]] = null; ps[k] = np; np.forEach(c => owner[c] = k); merged = true; break; }
            if (q[q.length - 1] === j) { const np = q.concat(end === p[0] ? p : [...p].reverse()); const qi = owner[j]; ps[k] = null; ps[qi] = np; np.forEach(c => owner[c] = qi); merged = true; break; }
          }
          if (merged) break;
        }
        if (!merged) { ok = false; break; }
      }
      const final = ps.filter(Boolean);
      if (!ok || final.some(p => p.length < 3)) continue;
      const want = Math.max(n - 1, Math.round(n * 1.15)), maxC = Math.min(COLORS.length, n + 4);
      if (final.length < want - 1 || final.length > maxC) continue;
      return final;
    }
    return null;
  }
  function newPuzzle() {
    N = size;
    let sol = null, s = level; while (!sol) sol = generate(N, s++);
    solution = sol;
    ends = sol.map(p => [p[0], p[p.length - 1]]);
    paths = sol.map(() => []); drawing = null; moves = 0; solved = false; startTime = Date.now();
    lvl.innerHTML = `Level <b>${level}</b>`;
    cv.resize(); upd();
  }
  let solution;
  const endColor = (cell) => ends.findIndex(e => e.includes(cell));
  const occupant = (cell) => paths.findIndex(p => p.includes(cell));
  function cellAt(e) { const r = cv.canvas.getBoundingClientRect(); const x = Math.floor((e.clientX - r.left - ox) / cs), y = Math.floor((e.clientY - r.top - oy) / cs); return x >= 0 && y >= 0 && x < N && y < N ? y * N + x : -1; }
  const adj = (a, b) => (Math.abs(a - b) === 1 && Math.floor(a / N) === Math.floor(b / N)) || Math.abs(a - b) === N;
  function down(e) {
    if (solved) return;
    const c = cellAt(e); if (c < 0) return;
    cv.canvas.setPointerCapture(e.pointerId);
    const ec = endColor(c);
    if (ec >= 0) { paths[ec] = [c]; drawing = ec; }
    else { const oc = occupant(c); if (oc < 0) return; paths[oc] = paths[oc].slice(0, paths[oc].indexOf(c) + 1); drawing = oc; }
    api.sfx.tap(); draw();
  }
  function moveP(e) {
    if (drawing == null) return;
    const c = cellAt(e); if (c < 0) return;
    const p = paths[drawing], last = p[p.length - 1];
    if (c === last) return;
    const idx = p.indexOf(c);
    if (idx >= 0) { paths[drawing] = p.slice(0, idx + 1); draw(); return; }
    if (!adj(c, last)) return;
    // stop once both endpoints connected
    const [a, b] = ends[drawing]; if (p.length > 1 && (last === a || last === b) && p[0] !== last) return;
    const ec = endColor(c); if (ec >= 0 && ec !== drawing) return;
    const oc = occupant(c); if (oc >= 0 && oc !== drawing) { paths[oc] = paths[oc].slice(0, paths[oc].indexOf(c)); }
    p.push(c); api.sfx.tick(); api.haptic(3);
    if (ec === drawing && p[0] !== c) { api.sfx.pop(); api.haptic(12); pulse = { c: drawing, t: performance.now() }; }
    draw(); upd();
  }
  let pulse = null;
  function up() { if (drawing == null) return; drawing = null; moves++; upd(); check(); draw(); }
  const connected = (k) => { const p = paths[k]; return p.length > 1 && ends[k].includes(p[0]) && ends[k].includes(p[p.length - 1]); };
  function upd() {
    const filled = new Set(paths.flat()).size;
    const done = paths.filter((_, k) => connected(k)).length;
    prog.innerHTML = `Pipes <b>${done}/${ends.length}</b> · Fill <b>${Math.round(filled / (N * N) * 100)}%</b>`;
  }
  async function check() {
    if (!paths.every((_, k) => connected(k))) return;
    if (new Set(paths.flat()).size < N * N) { api.toast('Fill every square!'); return; }
    solved = true; draw();
    level++; api.store.set('pipes:level:' + size, level);
    const secs = Math.round((Date.now() - startTime) / 1000);
    const r = await api.gameOver({ won: true, title: 'Level complete!', detail: `Solved in ${U.fmtTime(secs)} with ${moves} moves.`, bestKey: false, buttons: [{ label: 'Menu', value: 'menu' }, { label: 'Next level', value: 'again' }] });
    r === 'menu' ? api.menu() : newPuzzle();
  }
  function hint() {
    const k = paths.findIndex((_, i) => !connected(i) || paths[i].join() !== solution[i].join() && paths[i].join() !== [...solution[i]].reverse().join());
    if (k < 0) return;
    paths.forEach((p, i) => { if (i !== k) paths[i] = p.filter(c => !solution[k].includes(c)); });
    paths[k] = [...solution[k]]; api.sfx.coin(); upd(); draw(); check();
  }
  function draw() {
    if (!ends) return;
    g.clearRect(0, 0, cv.w, cv.h);
    g.fillStyle = '#0d0b16'; g.beginPath(); g.roundRect(ox - 6, oy - 6, cs * N + 12, cs * N + 12, 14); g.fill();
    for (let i = 0; i < N * N; i++) { const x = ox + (i % N) * cs, y = oy + Math.floor(i / N) * cs; const oc = occupant(i); g.fillStyle = oc >= 0 ? COLORS[oc] + '30' : '#1c1930'; g.beginPath(); g.roundRect(x + 1.5, y + 1.5, cs - 3, cs - 3, 6); g.fill(); }
    const ctr = (i) => [ox + (i % N) * cs + cs / 2, oy + Math.floor(i / N) * cs + cs / 2];
    paths.forEach((p, k) => {
      if (p.length < 2) return;
      g.strokeStyle = COLORS[k]; g.lineWidth = cs * 0.36; g.lineCap = 'round'; g.lineJoin = 'round';
      g.beginPath(); p.forEach((c, i) => { const [x, y] = ctr(c); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke();
    });
    const now = performance.now();
    ends.forEach((e, k) => e.forEach(c => {
      const [x, y] = ctr(c); let r = cs * 0.34;
      if (pulse && pulse.c === k && now - pulse.t < 300) r *= 1 + 0.25 * Math.sin((now - pulse.t) / 300 * Math.PI);
      g.fillStyle = COLORS[k]; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
      g.fillStyle = '#ffffff40'; g.beginPath(); g.arc(x - r * .25, y - r * .3, r * .35, 0, 7); g.fill();
    }));
    if (pulse && now - pulse.t < 300) requestAnimationFrame(draw);
    if (solved) { g.fillStyle = '#ffffff10'; g.fillRect(ox, oy, cs * N, cs * N); }
  }
  cv.canvas.addEventListener('pointerdown', down);
  cv.canvas.addEventListener('pointermove', moveP);
  cv.canvas.addEventListener('pointerup', up);
  cv.canvas.addEventListener('pointercancel', up);
  newPuzzle();
  return { destroy() { cv.destroy(); } };
});
