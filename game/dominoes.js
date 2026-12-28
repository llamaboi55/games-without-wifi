App.register('dominoes', { music: 'dominoes', name: 'Dominoes', icon: '🁫', colors: ['#f4a261', '#9c4a1a'], tagline: 'Draw game vs CPU' }, (root, api) => {
  const { h } = api;
  const TARGET = 100;
  let bone, hand, cpu, chain, turn, scores = api.store.get('dom:scores', [0, 0]), busy, passes;
  const scoreP = h('div', { class: 'pill' });
  const cpuRow = h('div', { class: 'dm-cpu' });
  const board = h('div', { class: 'dm-board' });
  const status = h('div', { class: 'bj-msg' });
  const handRow = h('div', { class: 'dm-hand' });
  const drawBtn = h('button', { class: 'btn', onclick: () => playerDraw() }, 'Draw');
  const boneP = h('div', { class: 'pill' });
  root.classList.add('dm-root');
  let diff = 1, round = 0, drew = 0, cannot = [], played = [];   // cannot: numbers the player surely does not hold, seen from what they could not play
  const dseg = api.diff(['Easy', 'Normal', 'Hard'], (v) => { diff = v; scores = [0, 0]; api.store.set('dom:scores', scores); newRound(); });
  diff = dseg.value();
  root.append(h('div', { class: 'hud' }, dseg), h('div', { class: 'hud' }, scoreP, boneP), cpuRow, board, status, handRow, h('div', { class: 'bj-row' }, drawBtn));
  api.action('↻', async () => { if (await api.modal({ title: 'New match?', body: 'Scores reset to 0–0.', buttons: [{ label: 'Cancel', value: false }, { label: 'New match', value: true }] })) { scores = [0, 0]; api.store.set('dom:scores', scores); newRound(); } }, 'New match');
  api.help(`Match the numbers on the ends of the line.\nTap a domino to play it. If it fits both ends, tap the glowing end you want.\nNo match? Draw from the boneyard.\nFirst to empty their hand wins the round and scores the pips left in the opponent's hand. First to ${TARGET} wins!`);

  const pipLayout = { 0: [], 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  const half = (n) => h('div', { class: 'dm-half' }, ...Array.from({ length: 9 }, (_, i) => h('i', { class: pipLayout[n].includes(i) ? 'on' : '' })));
  const tileEl = (t, opts = {}) => h('div', { class: 'dm-tile' + (opts.vert ? ' v' : '') + (opts.cls ? ' ' + opts.cls : ''), onclick: opts.onclick }, half(t[0]), h('b'), half(t[1]));
  const pips = (ts) => ts.reduce((s, t) => s + t[0] + t[1], 0);

  function newRound() {
    const set = []; for (let a = 0; a <= 6; a++) for (let b = a; b <= 6; b++) set.push([a, b]);
    round++; drew = 0; cannot = []; played = []; choosing = null; pendingIdx = null; bone = U.shuffle(set); hand = bone.splice(0, 7); cpu = bone.splice(0, 7); chain = []; passes = 0; busy = false;
    // highest double starts
    const best = (ts) => ts.filter(t => t[0] === t[1]).sort((a, b) => b[0] - a[0])[0];
    const hb = best(hand), cb = best(cpu);
    turn = !cb || (hb && hb[0] > cb[0]) ? 'p' : 'c';
    render(); status.textContent = turn === 'p' ? 'Your turn: play any tile' : 'CPU starts';
    if (turn === 'c') later(900);
  }
  // a timer from a round that was restarted does nothing
  const later = (ms) => { const r = round; setTimeout(() => { if (r === round) cpuTurn(); }, ms); };
  const ends = () => chain.length ? [chain[0][0], chain[chain.length - 1][1]] : null;
  const fits = (t) => { if (!chain.length) return ['L']; const [l, r] = ends(); const o = []; if (t[0] === l || t[1] === l) o.push('L'); if (t[0] === r || t[1] === r) o.push('R'); return o; };
  function place(t, side) {
    played.push([...t]);
    if (!chain.length) { chain.push([...t]); return; }
    const [l, r] = ends();
    if (side === 'L') chain.unshift(t[1] === l ? [t[0], t[1]] : [t[1], t[0]]);
    else chain.push(t[0] === r ? [t[0], t[1]] : [t[1], t[0]]);
    lastPlaced = side;
  }
  let lastPlaced = null, choosing = null;
  function render() {
    scoreP.innerHTML = `You <b>${scores[0]}</b> · CPU <b>${scores[1]}</b> <span class="muted">/ ${TARGET}</span>`;
    boneP.innerHTML = `Boneyard <b>${bone.length}</b>`;
    cpuRow.innerHTML = ''; cpu.forEach(() => cpuRow.append(h('div', { class: 'dm-back' })));
    // board: chain wraps in rows (snake) to stay on screen
    board.innerHTML = '';
    const W = board.clientWidth - 16, H = board.clientHeight - 16;
    let tw = Math.min(64, Math.max(30, Math.sqrt((W * H) / Math.max(chain.length, 6) / 1.6)));
    const perRow = Math.max(3, Math.floor(W / (tw + 3)));
    const rows = []; for (let i = 0; i < chain.length; i += perRow) rows.push(chain.slice(i, i + perRow).map((t, k) => [t, i + k]));
    board.style.setProperty('--tw', tw + 'px'); board.classList.toggle('long', rows.length > 1); board.style.setProperty('--rw', perRow * (tw + 3) + 'px');   // a new row starts under the end of the row above
    rows.forEach((r, ri) => {
      const row = h('div', { class: 'dm-row' + (ri % 2 ? ' rev' : '') });
      r.forEach(([t, idx]) => {
        const isEnd = choosing && ((idx === 0 && choosing.includes('L')) || (idx === chain.length - 1 && choosing.includes('R')));
        const e = tileEl(ri % 2 ? [t[1], t[0]] : t, { vert: t[0] === t[1], cls: (isEnd ? 'pick' : '') + ((idx === 0 && lastPlaced === 'L') || (idx === chain.length - 1 && lastPlaced === 'R') ? ' new' : '') });
        if (isEnd) e.onclick = () => choose(idx === 0 ? 'L' : 'R');
        row.append(e);
      });
      board.append(row);
    });
    if (!chain.length) board.append(h('div', { class: 'muted', style: { margin: 'auto' } }, 'The table is empty'));
    handRow.innerHTML = '';
    hand.forEach((t, i) => { const ok = turn === 'p' && !busy && fits(t).length; handRow.append(tileEl(t, { vert: true, cls: ok ? 'ok' : 'dim', onclick: () => playTile(i) })); });
    const canPlay = hand.some(t => fits(t).length);
    drawBtn.textContent = bone.length ? 'Draw' : 'Pass';
    drawBtn.disabled = !(turn === 'p' && !busy && !canPlay);
  }
  let pendingIdx = null;
  function playTile(i) {
    if (turn !== 'p' || busy) return;
    const f = fits(hand[i]);
    if (!f.length) { api.sfx.error(); return; }
    const [l, r] = ends() || [];
    if (f.length === 2 && l !== r) { pendingIdx = i; choosing = f; status.textContent = 'Tap the glowing end'; api.sfx.select(); render(); return; }
    commitPlay(i, f[0]);
  }
  function choose(side) { const i = pendingIdx; choosing = null; pendingIdx = null; commitPlay(i, side); }
  function commitPlay(i, side) {
    const t = hand.splice(i, 1)[0]; drew = 0; place(t, side); passes = 0; api.sfx.card(); api.haptic(8);
    if (!hand.length) return endRound('p');
    turn = 'c'; render(); status.textContent = 'CPU thinking…'; later(700);
  }
  function playerDraw() {
    if (turn !== 'p') return;
    if (!drew) cannot = [...new Set([...cannot, ...(ends() || [])])];
    if (bone.length) { hand.push(bone.pop()); drew++; if (!hand.some(t => fits(t).length)) cannot = [...ends()]; api.sfx.flip(); render(); if (!hand.some(t => fits(t).length)) status.textContent = bone.length ? 'Still no match: draw again' : 'No match: pass'; else status.textContent = 'Your turn'; return; }
    passes++; drew = 0; status.textContent = 'You passed'; if (passes >= 2) return endRound(null); turn = 'c'; render(); later(700);
  }
  function cpuTurn() {
    if (turn !== 'c') return;
    busy = true;
    const can = () => cpu.some(t => fits(t).length); let took = 0; while (!can() && bone.length) { cpu.push(bone.pop()); took++; api.sfx.flip(); } const say = took ? `CPU drew ${took}. ` : '';
    if (!can()) { passes++; status.textContent = say + 'CPU passes'; busy = false; if (passes >= 2) return endRound(null); turn = 'p'; render(); return; }
    // the same tested player as on the website (js/brains.js). It gets its own tiles, the table and how many tiles you hold. Never your tiles
    const o = BRAINS.dominoPick({ hand: cpu, table: played, ends: ends(), other: hand.length, cannot, level: diff }); cpu.splice(o.i, 1); place(o.t, o.side); passes = 0; api.sfx.card();
    busy = false;
    if (!cpu.length) return endRound('c');
    turn = 'p'; render(); status.textContent = say + (hand.some(t => fits(t).length) ? 'Your turn' : bone.length ? 'No match: draw' : 'No match: pass');
  }
  async function endRound(winner) {
    render();
    if (!winner) { const a = pips(hand), b = pips(cpu); winner = a < b ? 'p' : b < a ? 'c' : null; }
    const pts = winner === 'p' ? pips(cpu) : winner === 'c' ? pips(hand) : 0;
    if (winner === 'p') scores[0] += pts; else if (winner === 'c') scores[1] += pts;
    api.store.set('dom:scores', scores);
    cpuRow.innerHTML = ''; cpu.forEach(t => cpuRow.append(tileEl(t, { vert: true, cls: 'small' })));
    const matchOver = scores[0] >= TARGET || scores[1] >= TARGET;
    await new Promise(r => setTimeout(r, 900));
    if (matchOver) {
      const won = scores[0] > scores[1]; const fin = [...scores]; scores = [0, 0]; api.store.set('dom:scores', scores);
      const r = await api.gameOver({ won, title: won ? 'Match won!' : 'CPU wins the match', detail: `Final ${fin[0]}–${fin[1]}` });
      r === 'menu' ? api.menu() : newRound();
    } else {
      winner === 'p' ? api.sfx.win() : api.sfx.lose();
      await api.modal({ title: winner === 'p' ? `You win the round! +${pts}` : winner === 'c' ? `CPU wins the round +${pts}` : 'Blocked: tie', icon: I.svg(winner === 'p' ? 'party' : 'domino'), body: `Score: You ${scores[0]} · CPU ${scores[1]} (first to ${TARGET})`, buttons: [{ label: 'Next round' }], dismissable: false });
      await api.ads.roundEnd(); newRound();
    }
  }
  const ro = new ResizeObserver(() => chain && render()); ro.observe(board);
  newRound();
  return { destroy() { ro.disconnect(); } };
});
