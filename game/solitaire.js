App.register('solitaire', { music: 'solitaire', name: 'Solitaire', icon: '🂡', colors: ['#2a9d8f', '#1b4332'], tagline: 'Classic Klondike' }, (root, api) => {
  const { h } = api;
  let S, undo, moves, t0, tInt, drawN = api.store.get('sol:draw', 1), won;
  const table = h('div', { class: 'sol felt' });
  const hud = h('div', { class: 'hud sol-hud' });
  const mP = h('b', {}, '0'), tP = h('b', {}, '0:00');
  const autoBtn = h('button', { class: 'pill', style: { display: 'none' }, onclick: () => autoFinish() }, I.n('bolt', 18), 'Auto-finish');
  hud.append(h('div', { class: 'pill' }, 'Moves ', mP), h('div', { class: 'pill' }, I.n('timer', 18), tP), autoBtn);
  root.classList.add('felt'); root.append(hud, table);
  api.action('↶', () => doUndo(), 'Undo');
  api.action('↻', () => confirmNew(), 'New deal');
  let diff = 1, passes = 0;
  const dseg = api.diff(['Easy', 'Normal', 'Hard'], (v) => { diff = v; drawN = v === 0 ? 1 : 3; api.toast(['Draw 1', 'Draw 3', 'Draw 3 · 3 passes · no undo'][v]); if (moves > 0 && !won) confirmNew(); else deal(); });
  diff = dseg.value(); drawN = diff === 0 ? 1 : 3;
  const passP = h('div', { class: 'pill', style: { display: 'none' } });
  hud.prepend(dseg); hud.append(passP);
  api.help('Build four foundation piles (top right) from Ace to King, one per suit.\nIn the 7 columns, stack cards in descending order, alternating red and black.\nOnly Kings can fill an empty column.\nTap a card to auto-move it, or drag it. Tap the deck to draw.\nEasy: draw 1. Normal: draw 3. Hard: draw 3, only 3 passes through the deck, no undo.');

  const key = 'sol';
  function deal() {
    const d = Cards.deck(); const tab = [];
    for (let i = 0; i < 7; i++) { tab.push([]); for (let j = 0; j <= i; j++) { const c = d.pop(); c.up = j === i; tab[i].push(c); } }
    S = { stock: d.map(c => ({ ...c, up: false })), waste: [], found: [[], [], [], []], tab };
    undo = []; moves = 0; won = false; passes = 0; updPass(); t0 = Date.now(); startTimer();
    render(true);
  }
  function startTimer() { clearInterval(tInt); tInt = setInterval(() => { tP.textContent = U.fmtTime((Date.now() - t0) / 1000); }, 1000); }
  async function confirmNew() { if (moves > 0 && !won && !(await api.modal({ title: 'New deal?', body: 'Your current game will be lost.', buttons: [{ label: 'Cancel', value: false }, { label: 'Deal', value: true }] }))) return; deal(); }
  const snap = () => JSON.stringify(S);
  function commit(fn) { const before = snap(); if (fn() === false) return false; undo.push(before); if (undo.length > 200) undo.shift(); moves++; flipTops(); render(); save(); checkWin(); return true; }
  function doUndo() { if (diff === 2) return api.toast('No undo on Hard'); if (!undo.length) return api.toast('Nothing to undo'); S = JSON.parse(undo.pop()); moves++; api.sfx.card(); render(); }
  function flipTops() { S.tab.forEach(col => { const t = col[col.length - 1]; if (t && !t.up) { t.up = true; t.justFlipped = true; } }); }
  function updPass() { passP.style.display = diff === 2 ? '' : 'none'; passP.innerHTML = `Passes <b>${3 - passes}</b>`; }
  const save = () => api.save({ S, moves, elapsed: Date.now() - t0, drawN, passes });
  // ---- rules ----
  const canFound = (c, f) => f.length ? f[f.length - 1].s === c.s && f[f.length - 1].r === c.r - 1 : c.r === 0;
  const canTab = (c, col) => { if (!col.length) return c.r === 12; const t = col[col.length - 1]; return t.up && Cards.red(t) !== Cards.red(c) && t.r === c.r + 1; };
  function locate(id) {
    if (S.waste.length && S.waste[S.waste.length - 1].id === id) return { pile: 'waste', idx: S.waste.length - 1 };
    for (let i = 0; i < 4; i++) { const f = S.found[i]; if (f.length && f[f.length - 1].id === id) return { pile: 'found', n: i, idx: f.length - 1 }; }
    for (let i = 0; i < 7; i++) { const k = S.tab[i].findIndex(c => c.id === id); if (k >= 0) return { pile: 'tab', n: i, idx: k }; }
    return null;
  }
  function takeFrom(loc) {
    if (loc.pile === 'waste') return [S.waste.pop()];
    if (loc.pile === 'found') return [S.found[loc.n].pop()];
    return S.tab[loc.n].splice(loc.idx);
  }
  function peek(loc) { if (loc.pile === 'waste') return [S.waste[S.waste.length - 1]]; if (loc.pile === 'found') return [S.found[loc.n][S.found[loc.n].length - 1]]; return S.tab[loc.n].slice(loc.idx); }
  function tryMove(loc, target) {
    const cards = peek(loc); if (!cards[0] || !cards[0].up) return false;
    if (target.pile === 'found') { if (cards.length !== 1 || !canFound(cards[0], S.found[target.n])) return false; return commit(() => { S.found[target.n].push(...takeFrom(loc)); api.sfx.card(); api.haptic(6); }); }
    if (target.pile === 'tab') { if (loc.pile === 'tab' && loc.n === target.n) return false; if (!canTab(cards[0], S.tab[target.n])) return false; return commit(() => { S.tab[target.n].push(...takeFrom(loc)); api.sfx.card(); api.haptic(6); }); }
    return false;
  }
  function autoMove(loc) {
    const cards = peek(loc);
    if (cards.length === 1 && loc.pile !== 'found') for (let i = 0; i < 4; i++) if (tryMove(loc, { pile: 'found', n: i })) return true;
    // prefer non-empty columns, then empty ones (for kings)
    const order = [...Array(7).keys()].sort((a, b) => (S.tab[a].length ? 0 : 1) - (S.tab[b].length ? 0 : 1));
    for (const i of order) if (tryMove(loc, { pile: 'tab', n: i })) return true;
    return false;
  }
  function drawStock() {
    if (!S.stock.length) { if (!S.waste.length) return; if (diff === 2 && passes >= 2) { api.sfx.error(); api.toast('No passes left'); return; } passes++; updPass(); commit(() => { S.stock = S.waste.reverse().map(c => ({ ...c, up: false })); S.waste = []; api.sfx.flip(); }); return; }
    commit(() => { for (let i = 0; i < drawN && S.stock.length; i++) { const c = S.stock.pop(); c.up = true; S.waste.push(c); } api.sfx.flip(); });
  }
  const allUp = () => !S.stock.length && !S.waste.length && S.tab.every(col => col.every(c => c.up));
  async function autoFinish() {
    autoBtn.style.display = 'none';
    const step = () => {
      for (let i = 0; i < 7; i++) { const col = S.tab[i]; if (!col.length) continue; const loc = { pile: 'tab', n: i, idx: col.length - 1 }; for (let f = 0; f < 4; f++) if (canFound(col[col.length - 1], S.found[f])) { tryMove(loc, { pile: 'found', n: f }); return true; } }
      return false;
    };
    const tick = () => { if (step()) setTimeout(tick, 70); };
    tick();
  }
  async function checkWin() {
    if (S.found.every(f => f.length === 13) && !won) {
      won = true; clearInterval(tInt); api.clearSave();
      const secs = Math.round((Date.now() - t0) / 1000);
      setTimeout(async () => { const r = await api.gameOver({ won: true, title: 'Solitaire solved!', detail: `${moves} moves · ${U.fmtTime(secs)}`, score: secs, lowerIsBetter: true }); r === 'again' ? deal() : r === 'menu' && api.menu(); }, 400);
    }
    autoBtn.style.display = !won && allUp() ? '' : 'none';
  }
  // ---- render with FLIP animation ----
  let cw = 50, gap = 6;
  function layout() { const W = table.clientWidth; gap = Math.max(4, W * 0.012); cw = Math.min(96, (W - gap * 8) / 7); table.style.setProperty('--card-w', cw + 'px'); }
  function render(dealAnim) {
    layout();
    const prev = {}; table.querySelectorAll('.card').forEach(e => prev[e.dataset.id] = e.getBoundingClientRect());
    table.innerHTML = '';
    const X = (i) => gap + i * (cw + gap), topY = gap, tabY = gap * 2 + cw * 1.4 + 8;
    const slot = (x, y, label, onclick) => { const s = h('div', { class: 'sol-slot', style: { left: x + 'px', top: y + 'px' }, onclick }, label); table.append(s); return s; };
    const stockSlot = slot(X(0), topY, S.stock.length ? '' : I.n('stock', 26), () => drawStock());
    slot(X(1), topY, '');
    for (let i = 0; i < 4; i++) slot(X(3 + i), topY, ['♠', '♥', '♦', '♣'][i]).dataset.drop = 'found:' + i;
    for (let i = 0; i < 7; i++) slot(X(i), tabY, '').dataset.drop = 'tab:' + i;
    const place = (c, x, y, z, opts = {}) => {
      const e = Cards.el(c, c.up); e.style.left = x + 'px'; e.style.top = y + 'px'; e.style.zIndex = z; e.classList.add('sol-card');
      if (c.justFlipped) { e.classList.add('flip'); delete c.justFlipped; api.sfx.flip(); }
      if (opts.onclick) e.addEventListener('click', opts.onclick);
      if (opts.drag) bindDrag(e, opts.drag);
      table.append(e); return e;
    };
    if (S.stock.length) { const e = place(S.stock[S.stock.length - 1], X(0), topY, 1); e.addEventListener('click', drawStock); e.style.pointerEvents = 'auto'; if (S.stock.length > 1) e.style.boxShadow = '3px 3px 0 #2d2370, 0 4px 10px #0005'; }
    const wshow = S.waste.slice(-3);
    wshow.forEach((c, k) => { const top = k === wshow.length - 1; place(c, X(1) + (drawN === 3 ? k * cw * 0.22 : 0), topY, 2 + k, top ? { onclick: () => tap({ pile: 'waste', idx: S.waste.length - 1 }), drag: { pile: 'waste', idx: S.waste.length - 1 } } : {}); });
    S.found.forEach((f, i) => { if (f.length) place(f[f.length - 1], X(3 + i), topY, 2, { drag: { pile: 'found', n: i, idx: f.length - 1 } }); });
    const maxH = table.clientHeight - tabY - cw * 1.4 - 10;
    S.tab.forEach((col, i) => {
      const downs = col.filter(c => !c.up).length, ups = col.length - downs;
      let dn = cw * 0.18, upO = cw * 0.36;
      const need = downs * dn + Math.max(0, ups - 1) * upO; if (need > maxH && need > 0) { const k = maxH / need; dn *= k; upO *= k; }
      let y = tabY;
      col.forEach((c, k) => { const loc = { pile: 'tab', n: i, idx: k }; place(c, X(i), y, 10 + k, c.up ? { onclick: () => tap(loc), drag: loc } : {}); y += c.up ? upO : dn; });
    });
    // FLIP
    table.querySelectorAll('.card').forEach((e, n) => {
      const p = prev[e.dataset.id]; const now = e.getBoundingClientRect();
      if (p) { const dx = p.left - now.left, dy = p.top - now.top; if (dx || dy) { e.style.transition = 'none'; e.style.transform = `translate(${dx}px,${dy}px)`; requestAnimationFrame(() => { e.style.transition = ''; e.style.transform = ''; }); } }
      else if (dealAnim) { e.classList.add('deal'); e.style.animationDelay = n * 18 + 'ms'; }
    });
    mP.textContent = moves;
  }
  let suppressClick = false;
  function tap(loc) { if (suppressClick) return; if (!autoMove(loc)) { api.sfx.error(); const id = peek(loc)[0]?.id; const e = table.querySelector(`[data-id="${id}"]`); if (e) { e.classList.remove('shake'); void e.offsetWidth; e.classList.add('shake'); } } }
  function bindDrag(el, loc) {
    el.addEventListener('pointerdown', (e) => {
      const cards = peek(loc); if (!cards[0]?.up) return;
      const els = cards.map(c => table.querySelector(`[data-id="${c.id}"]`)).filter(Boolean);
      const sx = e.clientX, sy = e.clientY; let dragging = false;
      const mv = (ev) => {
        const dx = ev.clientX - sx, dy = ev.clientY - sy;
        if (!dragging && Math.hypot(dx, dy) > 8) { dragging = true; els.forEach(x => { x.style.transition = 'none'; x.style.zIndex = 500 + (+x.style.zIndex); x.classList.add('lift'); }); }
        if (dragging) els.forEach(x => x.style.transform = `translate(${dx}px,${dy}px) rotate(${Math.max(-6, Math.min(6, dx / 30))}deg)`);
      };
      const upH = (ev) => {
        window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', upH);
        if (!dragging) return;
        suppressClick = true; setTimeout(() => suppressClick = false, 50);
        els.forEach(x => x.style.visibility = 'hidden');
        const under = document.elementFromPoint(ev.clientX, ev.clientY);
        els.forEach(x => x.style.visibility = '');
        const target = dropTarget(under, ev);
        if (!(target && tryMove(loc, target))) { els.forEach(x => { x.style.transition = ''; x.style.transform = ''; x.classList.remove('lift'); }); api.sfx.drop(); }
      };
      window.addEventListener('pointermove', mv); window.addEventListener('pointerup', upH);
    });
  }
  function dropTarget(el, ev) {
    // find column/foundation by x position for forgiving drops
    const r = table.getBoundingClientRect(); const x = ev.clientX - r.left, y = ev.clientY - r.top;
    const i = Math.max(0, Math.min(6, Math.floor((x - gap / 2) / (cw + gap))));
    const tabY = gap * 2 + cw * 1.4 + 8;
    if (y < tabY - 4) return i >= 3 ? { pile: 'found', n: i - 3 } : null;
    return { pile: 'tab', n: i };
  }
  const ro = new ResizeObserver(() => S && render()); ro.observe(table);
  const saved = api.load(null);
  if (saved && saved.S) { S = saved.S; moves = saved.moves; drawN = saved.drawN || drawN; passes = saved.passes || 0; undo = []; won = false; t0 = Date.now() - saved.elapsed; startTimer(); requestAnimationFrame(() => render(true)); }
  else requestAnimationFrame(() => deal());
  return { destroy() { clearInterval(tInt); ro.disconnect(); if (S && !won) save(); } };
});
