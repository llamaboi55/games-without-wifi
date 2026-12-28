App.register('words', { music: 'words', name: 'Five Letters', icon: '🔤', colors: ['#06d6a0', '#118a7e'], tagline: 'Daily word puzzle' }, (root, api) => {
  const { h } = api;
  const LEN = 5; let ROWS = 6, level = 1;
  let mode = 'daily', answer, guesses, cur, over, keyState, day, sure;
  const seg = api.diff(['Daily', 'Endless'], (v) => start(v ? 'endless' : 'daily'), 0, 'mode');
  mode = seg.value() ? 'endless' : 'daily';
  const info = h('div', { class: 'pill' });
  const grid = h('div', { class: 'w-grid' });
  const kb = h('div', { class: 'w-kb' });
  const dseg = api.diff(['Easy', 'Normal', 'Hard'], (v) => { level = v; start(mode); });
  level = dseg.value();
  root.append(h('div', { class: 'hud w-hud' }, seg, dseg, info), h('div', { class: 'w-gridwrap' }, grid), kb);
  api.help('Guess the hidden 5-letter word in 6 tries, 7 on Easy.\nGreen tile: right letter, right spot.\nYellow tile: in the word, wrong spot.\nGrey tile: not in the word.\nDaily: one shared puzzle per day. Endless: play as many as you like.');

  const KEYS = ['qwertyuiop', 'asdfghjkl', '⏎zxcvbnm⌫'];
  KEYS.forEach(r => kb.append(h('div', { class: 'w-row' }, ...[...r].map(k => h('button', { class: 'w-key' + (k === '⏎' || k === '⌫' ? ' wide' : ''), 'data-k': k, onclick: () => press(k === '⏎' ? 'Enter' : k === '⌫' ? 'Backspace' : k) }, k === '⏎' ? 'ENTER' : k === '⌫' ? I.n('backspace', 24) : k)))));
  const onKey = (e) => { if (e.ctrlKey || e.metaKey) return; if (/^[a-z]$/i.test(e.key) || e.key === 'Enter' || e.key === 'Backspace') { e.preventDefault(); press(e.key.length === 1 ? e.key.toLowerCase() : e.key); } };
  window.addEventListener('keydown', onKey);

  function start(m) {
    mode = m;
    day = U.dayNumber();   // the day this puzzle belongs to: a game left open past midnight stays that day's game
    ROWS = level === 0 ? 7 : 6;
    if (m === 'daily') {
      answer = WORDS_ANSWERS[((day % WORDS_ANSWERS.length) * 7919) % WORDS_ANSWERS.length];
      const saved = api.store.get('words:daily', null);
      guesses = saved && saved.day === day ? saved.guesses : [];
      if (guesses.length) ROWS = saved.rows || Math.max(6, guesses.length);   // a started daily keeps its number of tries
      info.innerHTML = `#${day + 1}`;
    } else {
      answer = WORDS_ANSWERS[U.rand(WORDS_ANSWERS.length)]; guesses = [];
      const st = api.store.get('stats:words-endless', { won: 0 }); info.innerHTML = `Solved: <b>${st.won}</b>`;
    }
    cur = ''; over = false; keyState = {};
    grid.innerHTML = ''; grid.style.setProperty('--rows', ROWS);
    for (let r = 0; r < ROWS; r++) { const row = h('div', { class: 'w-r' }); for (let c = 0; c < LEN; c++) row.append(h('div', { class: 'w-t' })); grid.append(row); }
    kb.querySelectorAll('.w-key').forEach(k => k.className = 'w-key' + (k.dataset.k.length > 1 || '⏎⌫'.includes(k.dataset.k) ? ' wide' : ''));
    guesses.forEach((g, i) => paint(i, g, false));
    if (level === 0 && !guesses.length) { const t = grid.children[0].children[0]; t.dataset.hint = answer[0]; t.classList.add('hint'); }
    if (m === 'daily' && (guesses.includes(answer) || guesses.length >= ROWS)) { over = true; setTimeout(() => finish(guesses.includes(answer), true), 300); }
  }
  // Hard: every green must stay in place and every yellow must be reused
  function hardCheck(w) {
    for (const g of guesses) { const r = score(g);
      for (let i = 0; i < LEN; i++) { if (r[i] === 'g' && w[i] !== g[i]) return `Letter ${i + 1} must be ${g[i].toUpperCase()}`; }
      for (let i = 0; i < LEN; i++) { if (r[i] === 'y' && !w.includes(g[i])) return `Guess must contain ${g[i].toUpperCase()}`; } }
    return null;
  }
  function score(g) {
    const res = Array(LEN).fill('b'), a = [...answer];
    [...g].forEach((ch, i) => { if (ch === a[i]) { res[i] = 'g'; a[i] = null; } });
    [...g].forEach((ch, i) => { if (res[i] === 'g') return; const j = a.indexOf(ch); if (j >= 0) { res[i] = 'y'; a[j] = null; } });
    return res;
  }
  function paint(r, g, animate = true) {
    const res = score(g), tiles = grid.children[r].children;
    [...g].forEach((ch, i) => {
      const t = tiles[i]; t.textContent = ch;
      const apply = () => { t.className = 'w-t ' + res[i]; const k = kb.querySelector(`[data-k="${ch}"]`); const rank = { g: 3, y: 2, b: 1 }; if (!keyState[ch] || rank[res[i]] > rank[keyState[ch]]) { keyState[ch] = res[i]; k.className = 'w-key ' + res[i]; } };
      if (animate) { t.style.animationDelay = i * 260 + 'ms'; t.classList.add('flip'); setTimeout(() => { apply(); api.sfx.flip(); }, i * 260 + 130); }
      else apply();
    });
  }
  function press(k) {
    if (over) return;
    const row = grid.children[guesses.length]; if (!row) return;
    if (k === 'Backspace') { if (cur) { cur = cur.slice(0, -1); row.children[cur.length].textContent = ''; row.children[cur.length].className = 'w-t'; api.sfx.tick(); } return; }
    if (k === 'Enter') return submit(row);
    if (cur.length < LEN) { const t = row.children[cur.length]; cur += k; t.textContent = k; t.className = 'w-t filled'; api.sfx.tap(); api.haptic(5); }
  }
  function submit(row) {
    if (cur.length < LEN) return bad(row, 'Not enough letters');
    if (!WORDS_VALID.has(cur) && sure !== cur) { sure = cur; return bad(row, 'New word to us. Press Enter again to play it'); }
    if (level === 2) { const miss = hardCheck(cur); if (miss) return bad(row, miss); }
    const g = cur; guesses.push(g); cur = '';
    paint(guesses.length - 1, g);
    if (mode === 'daily') api.store.set('words:daily', { day, guesses, rows: ROWS });
    const won = g === answer, lost = !won && guesses.length >= ROWS;
    if (won || lost) { over = true; setTimeout(() => { if (won) [...row.children].forEach((t, i) => { t.style.animationDelay = i * 90 + 'ms'; t.classList.add('hop'); }); finish(won); }, LEN * 260 + 300); }
  }
  function bad(row, msg) { row.classList.remove('shake'); void row.offsetWidth; row.classList.add('shake'); api.toast(msg); api.sfx.error(); api.haptic(30); }
  function shareText() {
    const rows = guesses.map(g => score(g).map(s => ({ g: '🟩', y: '🟨', b: '⬛' }[s])).join('')).join('\n');
    return `Five Letters ${mode === 'daily' ? '#' + (day + 1) + ' ' : ''}${guesses.includes(answer) ? guesses.length : 'X'}/${ROWS}\n${rows}${window.ONE_LINK ? '\n' + window.ONE_LINK : ''}`;
  }
  async function finish(won, already) {
    const praise = ['Genius!', 'Magnificent!', 'Impressive!', 'Splendid!', 'Great!', 'Phew!'][guesses.length - 1] || 'Phew!';
    const game = mode === 'daily' ? 'words' : 'words-endless';
    let r;
    if (already) {
      r = await api.modal({ title: won ? 'Solved today!' : 'Better luck tomorrow', icon: I.svg(won ? 'trophy' : 'calendar'), body: `The word was ${answer.toUpperCase()}.\nA new puzzle unlocks at midnight. Try Endless mode meanwhile!`, buttons: [{ label: 'Share', value: 'share' }, { label: 'Endless', value: 'endless' }] });
    } else {
      r = await ((async () => {
        const st = api.store.get('stats:' + game, { played: 0, won: 0, streak: 0, best: null });
        st.played++; if (won) { st.won++; st.streak = mode === 'daily' && st.last !== day - 1 ? 1 : st.streak + 1; } else st.streak = 0; if (mode === 'daily') st.last = day; api.store.set('stats:' + game, st);
        if (won) { api.sfx.win(); api.confetti(); } else api.sfx.lose();
        const res = await api.modal({ title: won ? praise : answer.toUpperCase(), icon: I.svg(won ? 'trophy' : 'book'), body: h('div', { class: 'modal-body' }, h('p', {}, won ? `Solved in ${guesses.length}/${ROWS}.` : `The word was ${answer.toUpperCase()}.`), h('div', { class: 'statrow' }, ...[['Played', st.played], ['Win %', Math.round(st.won / st.played * 100)], ['Streak', st.streak]].map(([a, b]) => h('div', { class: 'stat' }, h('b', {}, String(b)), h('span', {}, a))))), buttons: [{ label: 'Share', value: 'share' }, { label: mode === 'daily' ? 'Endless' : 'Next word', value: 'endless' }], dismissable: false });
        await api.ads.roundEnd(); return res;
      })());
    }
    if (r === 'share') { const t = shareText(); try { if (navigator.share) await navigator.share({ text: t }); else { await navigator.clipboard.writeText(t); api.toast('Copied to clipboard'); } } catch { } }
    else if (r === 'endless') start('endless');
  }
  start(mode);
  return { destroy() { window.removeEventListener('keydown', onKey); api.store.set('words:mode', mode); } };
});
