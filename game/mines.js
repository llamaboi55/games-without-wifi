App.register('mines', { music: 'mines', name: 'Mines', icon: '💣', colors: ['#4361ee', '#3a0ca3'], tagline: 'Clear the field' }, (root, api) => {
  const { h } = api;
  const LEVELS = { easy: [9, 9, 10], medium: [12, 16, 30], hard: [16, 24, 70] };
  let level = api.store.get('mines:level', 'easy');
  let W, H, M, cells, state, flagMode = false, timer = 0, tInt, firstClick, revealedCount, flags;

  const hud = h('div', { class: 'hud' });
  const minesPill = h('div', { class: 'pill' }, I.n('bomb', 20), h('b', {}, '0'));
  const timePill = h('div', { class: 'pill' }, I.n('timer', 18), h('b', {}, '0:00'));
  const modeBtn = h('button', { class: 'pill', onclick: () => { flagMode = !flagMode; api.sfx.tap(); api.haptic(8); updMode(); } });
  const LK = Object.keys(LEVELS);
  const seg = api.diff(['Easy', 'Medium', 'Hard'], (v) => { level = LK[v]; api.store.set('mines:level', level); newGame(); }, Math.max(0, LK.indexOf(level)), 'diff');
  level = LK[seg.value()];
  hud.append(seg, minesPill, timePill, modeBtn);
  const board = h('div', { class: 'mines-board' });
  const wrap = h('div', { class: 'mines-wrap' }, board);
  root.append(hud, wrap);
  api.help('Tap to reveal a square. Numbers show how many mines touch it.\nLong-press (or switch to Flag mode) to flag a mine.\nTap a revealed number whose flags are all placed to clear its neighbors.\nYour first tap is always safe, and no field ever needs a guess.');

  function updMode() { modeBtn.innerHTML = I.svg(flagMode ? 'flag' : 'pick', 20) + (flagMode ? 'Flag' : 'Dig'); modeBtn.style.borderColor = flagMode ? '#ef476f' : ''; }
  function newGame() {
    [W, H, M] = LEVELS[level];
    cells = Array.from({ length: W * H }, (_, i) => ({ i, mine: false, n: 0, open: false, flag: false }));
    state = 'ready'; firstClick = true; revealedCount = 0; flags = 0; timer = 0; clearInterval(tInt);
    timePill.querySelector('b').textContent = '0:00';
    board.style.gridTemplateColumns = `repeat(${W}, var(--cs))`;
    board.innerHTML = '';
    cells.forEach((c, i) => {
      const e = h('div', { class: 'mc', style: { animationDelay: ((i % W) + Math.floor(i / W)) * 12 + 'ms' } });
      c.el = e; board.append(e);
      bindPress(e, () => tap(c), () => toggleFlag(c));
    });
    fit(); updMines(); updMode();
  }
  function fit() {
    const r = { width: wrap.clientWidth, height: wrap.clientHeight };
    const cs = Math.floor(Math.min((r.width - 32 - 2 * (W - 1)) / W, (r.height - 32 - 2 * (H - 1)) / H, 44));
    board.style.setProperty('--cs', cs + 'px');
  }
  const ro = new ResizeObserver(fit); ro.observe(wrap);

  function bindPress(e, onTap, onLong) {
    let t, long = false, sx, sy;
    e.addEventListener('pointerdown', ev => { long = false; sx = ev.clientX; sy = ev.clientY; t = setTimeout(() => { long = true; onLong(); api.haptic(25); }, 380); });
    e.addEventListener('pointermove', ev => { if (Math.hypot(ev.clientX - sx, ev.clientY - sy) > 10) clearTimeout(t); });
    e.addEventListener('pointerup', () => { clearTimeout(t); if (!long) onTap(); });
    e.addEventListener('pointerleave', () => clearTimeout(t));
    e.addEventListener('contextmenu', ev => { ev.preventDefault(); });
  }
  const nb = (i) => { const x = i % W, y = Math.floor(i / W), o = []; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < W && ny < H) o.push(ny * W + nx); } return o; };
  function placeMines(safe) {
    BRAINS.fairField(W, H, M, safe).mine.forEach((m, i) => { cells[i].mine = m; });
    cells.forEach(c => c.n = nb(c.i).filter(j => cells[j].mine).length);
  }
  function tap(c) {
    if (state === 'over') return;
    if (flagMode && !c.open) return toggleFlag(c);
    if (c.flag) return;
    if (firstClick) { firstClick = false; placeMines(c.i); state = 'play'; tInt = setInterval(() => { timer++; timePill.querySelector('b').textContent = U.fmtTime(timer); }, 1000); }
    if (c.open) return chord(c);
    reveal(c);
  }
  function chord(c) {
    if (!c.n) return;
    const ns = nb(c.i).map(j => cells[j]);
    if (ns.filter(x => x.flag).length !== c.n) { c.el.classList.remove('nudge'); void c.el.offsetWidth; c.el.classList.add('nudge'); return; }
    ns.filter(x => !x.flag && !x.open).forEach(x => reveal(x));
  }
  function reveal(c) {
    if (c.open || c.flag || state === 'over') return;
    if (c.mine) return explode(c);
    // flood fill with staggered animation radiating from the tapped square
    const q = [[c, 0]], seen = new Set([c.i]);
    let maxD = 0;
    while (q.length) {
      const [x, d] = q.shift();
      x.open = true; revealedCount++; maxD = d;
      x.el.className = 'mc open' + (x.n ? ' n' + x.n : '');
      x.el.style.animationDelay = d * 22 + 'ms';
      x.el.textContent = x.n || '';
      if (!x.n) nb(x.i).forEach(j => { const y = cells[j]; if (!seen.has(j) && !y.open && !y.flag && !y.mine) { seen.add(j); q.push([y, d + 1]); } });
    }
    api.sfx.pop(); api.haptic(6);
    if (revealedCount === W * H - M) win();
  }
  function toggleFlag(c) {
    if (c.open || state === 'over') return;
    c.flag = !c.flag; flags += c.flag ? 1 : -1;
    c.el.classList.toggle('flag', c.flag); c.el.innerHTML = c.flag ? I.svg('flag') : '';
    api.sfx.tick(); updMines();
  }
  function updMines() { minesPill.querySelector('b').textContent = M - flags; }
  async function explode(c) {
    state = 'over'; clearInterval(tInt);
    c.el.classList.add('boom'); c.el.innerHTML = I.svg('boom'); api.sfx.boom(); api.haptic([40, 30, 80]);
    board.classList.add('shake'); setTimeout(() => board.classList.remove('shake'), 400);
    const mines = cells.filter(x => x.mine && x !== c);
    mines.sort((a, b) => dist(a, c) - dist(b, c)).forEach((x, k) => setTimeout(() => { if (!x.flag) { x.el.classList.add('open', 'mine'); x.el.innerHTML = I.svg('bomb'); } }, 60 + k * 25));
    cells.filter(x => x.flag && !x.mine).forEach(x => { x.el.classList.add('wrong'); });
    setTimeout(async () => { const r = await api.gameOver({ won: false, title: 'Boom!', detail: `You cleared ${Math.round(revealedCount / (W * H - M) * 100)}% of the field.`, bestKey: false }); r === 'again' ? newGame() : r === 'menu' && api.menu(); }, 900 + mines.length * 10);
  }
  const dist = (a, b) => Math.hypot(a.i % W - b.i % W, Math.floor(a.i / W) - Math.floor(b.i / W));
  async function win() {
    state = 'over'; clearInterval(tInt);
    cells.filter(x => x.mine && !x.flag).forEach(x => { x.el.classList.add('flag'); x.el.innerHTML = I.svg('flag'); });
    const bestKey = 'mines:best:' + level; const prev = api.store.get(bestKey, null); const best = prev == null || timer < prev;
    if (best) api.store.set(bestKey, timer);
    setTimeout(async () => { const r = await api.gameOver({ won: true, title: 'Field cleared!', detail: `${level[0].toUpperCase() + level.slice(1)} in ${U.fmtTime(timer)}${best ? ', a new record!' : ` (best ${U.fmtTime(prev)})`}`, bestKey: false }); r === 'again' ? newGame() : r === 'menu' && api.menu(); }, 500);
  }
  newGame();
  return { destroy() { clearInterval(tInt); ro.disconnect(); } };
});
