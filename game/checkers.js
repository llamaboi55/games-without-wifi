// Checkers against the computer. The rules and the thinking are in js/brains.js, where the tests can reach them.
App.register('checkers', { music: 'hub', name: 'Checkers', icon: '', colors: ['#d62828', '#3d0c11'], tagline: 'Jump and crown kings' }, (root, api) => {
  const { h } = api, C = BRAINS, SPARE = 80;   // 40 moves each without a jump or a man moving: a draw
  let b, turn, pre, shown, past, quiet, seen, busy, game = 0, diff = 1, from = -1;
  const you = h('div', { class: 'pill' }), cpu = h('div', { class: 'pill' }), board = h('div', { class: 'ck' }), msg = h('div', { class: 'bj-msg' });
  const pick = api.diff(['Easy', 'Normal', 'Hard'], (v) => { diff = v; start(); }); diff = pick.value();
  root.classList.add('ck-root'); root.append(h('div', { class: 'hud' }, pick), h('div', { class: 'hud' }, you, cpu), h('div', { class: 'ck-wrap' }, board), msg);
  api.action('↶', () => { if (busy || !past.length) return; ({ b, quiet } = past.pop()); seen = past.map(p => p.b.join()); pre = []; shown = b; turn = 1; from = -1; draw(); }, 'Take back your last move');
  api.help('Move diagonally, one dark square forward.\nJump over a red piece to take it. If you can jump, you must. After a jump, keep going if another jump is possible.\nReach the far side and your piece becomes a king. Kings also move backward.\nTake every red piece, or leave it no move, and you win.\n40 moves each without a jump or a man moving is a draw.');
  const CROWN = '<svg viewBox="0 0 24 24"><path d="M3 18h18l-1.5-10-4.5 4-3-6-3 6-4.5-4z" fill="#ffd166" stroke="#0b0a12" stroke-width="1.6" stroke-linejoin="round"/></svg>';
  const cells = Array.from({ length: 64 }, (_, i) => h('div', { class: 'ck-sq' + (((i >> 3) + i) & 1 ? ' d' : ''), onclick: () => tap(i) })); board.append(...cells);
  const legal = () => C.checkersMoves(b, 1).filter(m => pre.every((x, k) => m.path[k] === x));
  function start() { game++; b = C.checkersStart(); shown = b; turn = 1; pre = []; past = []; seen = []; quiet = 0; busy = false; from = -1; draw(); }
  function draw() {
    const ms = turn === 1 && !busy ? legal() : [], to = new Set(pre.length ? ms.map(m => m.path[pre.length]) : []), can = new Set(pre.length > 1 ? [] : (pre.length ? C.checkersMoves(b, 1) : ms).map(m => m.path[0])), at = pre[pre.length - 1];
    cells.forEach((c, i) => { const v = shown[i]; c.classList.toggle('tgt', to.has(i)); c.classList.toggle('was', i === from); c.innerHTML = v ? `<div class="ck-pc p${v > 0 ? 0 : 1}${i === at ? ' sel' : ''}${can.has(i) ? ' can' : ''}">${Math.abs(v) === 2 ? CROWN : ''}</div>` : ''; });
    const n = [0, 0]; shown.forEach(v => { if (v) n[v > 0 ? 0 : 1]++; }); you.innerHTML = `You <b>${n[0]}</b>`; cpu.innerHTML = `CPU <b>${n[1]}</b>`;
    if (turn === 1 && !busy) msg.textContent = pre.length > 1 ? 'Jump again' : ms.length && ms[0].caps.length ? 'You have to jump' : 'Your turn';
  }
  // one square of a move, shown on a copy of the board
  function hop(a, z) { const v = shown[a]; shown = shown.slice(); shown[a] = 0; if (Math.abs(a - z) > 9) { shown[(a + z) / 2] = 0; api.sfx.pop(); api.haptic(15); } else { api.sfx.tap(); api.haptic(6); } shown[z] = v; }
  function tap(i) {
    if (turn !== 1 || busy) return; const ms = legal();
    if (pre.length && ms.some(m => m.path[pre.length] === i)) { hop(pre[pre.length - 1], i); pre.push(i); const done = legal().find(m => m.path.length === pre.length); if (!done) return draw(); past.push({ b, quiet }); return finish(done); }
    if (pre.length > 1) return;
    if (b[i] > 0) { if (C.checkersMoves(b, 1).some(m => m.path[0] === i)) { pre = [i]; api.sfx.select(); } else { api.sfx.error(); if (ms[0] && ms[0].caps.length) api.toast('You have to jump. The marked piece can.'); } draw(); }
  }
  function finish(m) {
    const man = Math.abs(b[m.path[0]]) === 1; from = m.path[0]; quiet = man || m.caps.length ? 0 : quiet + 1; if (Math.abs(m.board[m.path[m.path.length - 1]]) === 2 && man) api.sfx.win(); seen.push(b.join()); b = m.board; shown = b; pre = []; turn = -turn; busy = turn === -1; draw();
    if (!C.checkersMoves(b, turn).length) return end(turn === -1); if (quiet >= SPARE || seen.filter(x => x === b.join()).length >= 2) return end(null);
    if (turn === -1) { msg.textContent = 'CPU thinking'; const g = game; setTimeout(() => { if (g === game) think(g); }, 420); }
  }
  function think(g) {
    const all = C.checkersMoves(b, -1), m = diff === 0 ? all[Math.floor(Math.random() * all.length)] : C.checkersPick(b, -1, diff === 1 ? { depth: 2 } : { ms: 350, seen: (x) => seen.includes(x.join()) });
    let k = 0; const step = () => { if (g !== game) return; if (k < m.path.length - 1) { hop(m.path[k], m.path[k + 1]); k++; draw(); setTimeout(step, 300); } else { busy = false; finish(m); } }; step();
  }
  async function end(won) {
    busy = true; draw(); msg.textContent = ''; const g = game; await new Promise(r => setTimeout(r, 700)); if (g !== game) return;
    const r = await api.gameOver({ won: won === null ? undefined : won, title: won === null ? 'A draw' : won ? 'You win!' : 'CPU wins', detail: won === null ? 'Neither side could make progress.' : won ? 'CPU has no move left.' : 'You have no move left.' }); r === 'menu' ? api.menu() : start();
  }
  start(); return {};
});
