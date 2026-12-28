App.register('gofish', { music: 'gofish', name: 'Go Fish', icon: '🐟', colors: ['#00b4d8', '#0353a4'], tagline: 'Collect sets of four' }, (root, api) => {
  const { h } = api;
  let deck, me, cpu, myBooks, cpuBooks, turn, busy, cpuMemory;
  root.classList.add('felt');
  const cpuArea = h('div', { class: 'gf-cpu' });
  const cpuBooksEl = h('div', { class: 'gf-books' });
  const pond = h('div', { class: 'gf-pond' });
  const log = h('div', { class: 'gf-log' });
  const myBooksEl = h('div', { class: 'gf-books' });
  const handEl = h('div', { class: 'gf-hand' });
  root.append(h('div', { class: 'gf-side' }, h('div', { class: 'gf-name' }, I.n('cpu', 22), 'Finn'), cpuArea, cpuBooksEl), pond, log, h('div', { class: 'gf-side' }, myBooksEl), handEl);
  let diff = 1; const dseg = api.diff(['Easy', 'Normal', 'Hard'], (v) => { diff = v; newGame(); }); diff = dseg.value();
  root.prepend(h('div', { class: 'hud' }, dseg));
  api.help('Collect "books": all four cards of the same rank.\nOn your turn, tap a card to ask Finn for that rank. If he has any, he must hand them over and you go again.\nIf not, go fish! Draw from the pond. If you draw the rank you asked for, you go again.\nMost books when the cards run out wins.');
  const R = (c) => Cards.RANKS[c.r];
  const wait = (ms) => new Promise(r => setTimeout(r, ms));
  function newGame() {
    deck = Cards.deck(); me = deck.splice(0, 7); cpu = deck.splice(0, 7); myBooks = []; cpuBooks = []; cpuMemory = new Set(); turn = 'me'; busy = false;
    checkBooks(me, myBooks); checkBooks(cpu, cpuBooks);
    say('Your turn. Tap a card to ask for that rank'); render(true);
  }
  function checkBooks(hand, books) {
    const by = {}; hand.forEach(c => (by[c.r] ||= []).push(c));
    let made = [];
    Object.entries(by).forEach(([r, cs]) => { if (cs.length === 4) { books.push(+r); made.push(+r); cs.forEach(c => hand.splice(hand.indexOf(c), 1)); } });
    return made;
  }
  function sortHand(hd) { hd.sort((a, b) => a.r - b.r || a.s - b.s); }
  function render(deal) {
    sortHand(me);
    cpuArea.innerHTML = ''; cpu.forEach((c, i) => { const e = Cards.el(c, false); e.style.marginLeft = i ? 'calc(var(--card-w) * -.62)' : '0'; cpuArea.append(e); });
    const book = (r) => h('div', { class: 'gf-book' }, Cards.RANKS[r]);
    cpuBooksEl.innerHTML = ''; cpuBooks.forEach(r => cpuBooksEl.append(book(r)));
    myBooksEl.innerHTML = ''; myBooks.forEach(r => myBooksEl.append(book(r)));
    pond.innerHTML = ''; pond.append(h('div', { class: 'gf-pile' }, ...Array.from({ length: Math.min(5, Math.ceil(deck.length / 8)) }, (_, i) => { const e = h('div', { class: 'card back' }); e.style.transform = `translate(${i * 2}px,${-i * 2}px) rotate(${(i % 3 - 1) * 4}deg)`; return e; })), h('div', { class: 'muted' }, `${deck.length} in the pond`));
    handEl.innerHTML = '';
    const cw = parseFloat(getComputedStyle(handEl).getPropertyValue('--card-w')) || Math.min(70, innerWidth * .15);
    const avail = handEl.clientWidth - 24, step = me.length > 1 ? Math.min(cw * 0.92, (avail - cw) / (me.length - 1)) : cw;
    me.forEach((c, i) => {
      const e = Cards.el(c); e.style.marginLeft = i ? (step - cw) + 'px' : '0';
      if (deal) { e.classList.add('deal'); e.style.animationDelay = i * 50 + 'ms'; }
      e.addEventListener('click', () => ask(c.r));
      handEl.append(e);
    });
  }
  function say(t, cls = '') { log.textContent = t; log.className = 'gf-log ' + cls; log.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'ease-out' }); }
  function draw(hand) { if (!deck.length) return null; const c = deck.pop(); hand.push(c); return c; }
  async function ask(rank) {
    if (turn !== 'me' || busy) return;
    busy = true; api.sfx.select(); cpuMemory.add(rank);
    say(`You: "Finn, got any ${Cards.RANKS[rank]}s?"`);
    await wait(700);
    const got = cpu.filter(c => c.r === rank);
    if (got.length) {
      got.forEach(c => cpu.splice(cpu.indexOf(c), 1)); me.push(...got); api.sfx.coin(); api.haptic(10);
      say(`Finn hands over ${got.length} ${Cards.RANKS[rank]}${got.length > 1 ? 's' : ''}! Go again.`, 'win');
      afterMove(me, myBooks, true);
    } else {
      say('Finn: "Go fish!"'); await wait(650);
      const c = draw(me); api.sfx.flip();
      if (c && c.r === rank) { say(`You fished a ${R(c)}! Lucky, go again.`, 'win'); afterMove(me, myBooks, true); }
      else { if (c) say(`You drew a ${R(c)}.`); afterMove(me, myBooks, false); }
    }
  }
  async function afterMove(hand, books, again) {
    const made = checkBooks(hand, books);
    made.forEach(r => cpuMemory.delete(r));
    if (made.length) { api.sfx.win(); api.toast(`${hand === me ? 'You' : 'Finn'} completed a book of ${made.map(r => Cards.RANKS[r]).join(', ')}s!`); }
    render();
    if (await maybeEnd()) return;
    // refill empty hands
    if (!me.length) draw(me); if (!cpu.length) draw(cpu);
    render();
    const mover = hand === me ? 'me' : 'cpu';
    turn = again ? mover : (mover === 'me' ? 'cpu' : 'me');
    busy = false;
    if (turn === 'cpu') { busy = true; await wait(900); cpuTurn(); }
    else if (mover === 'cpu') setTimeout(() => { if (turn === 'me' && !busy) say('Your turn. Tap a card to ask'); }, 1100);
  }
  async function cpuTurn() {
    if (!cpu.length) { draw(cpu); render(); }
    if (!cpu.length) return maybeEnd();
    // prefer ranks the player asked for (memory), else the rank Finn holds most of
    const counts = {}; cpu.forEach(c => counts[c.r] = (counts[c.r] || 0) + 1);
    let ranks = Object.keys(counts).map(Number);
    // Easy: random rank. Normal: uses memory about half the time. Hard: always uses memory, then the rank it holds most of.
    const useMem = diff === 2 || (diff === 1 && Math.random() < 0.5);
    let pick = (useMem ? ranks.find(r => cpuMemory.has(r)) : undefined)
      ?? (diff === 0 ? ranks[U.rand(ranks.length)] : ranks.sort((a, b) => counts[b] - counts[a] + (Math.random() - .5))[0]);
    say(`Finn: "Do you have any ${Cards.RANKS[pick]}s?"`);
    await wait(900);
    const got = me.filter(c => c.r === pick);
    if (got.length) {
      got.forEach(c => me.splice(me.indexOf(c), 1)); cpu.push(...got); cpuMemory.delete(pick); api.sfx.error();
      say(`You give Finn ${got.length} ${Cards.RANKS[pick]}${got.length > 1 ? 's' : ''}. Finn goes again.`, 'lose');
      afterMove(cpu, cpuBooks, true);
    } else {
      say('You: "Go fish!"'); await wait(650);
      const c = draw(cpu); api.sfx.flip();
      say(c && c.r === pick ? `Finn fished the ${Cards.RANKS[pick]} he wanted and goes again.` : 'Finn drew a card.');
      afterMove(cpu, cpuBooks, c && c.r === pick);
    }
  }
  async function maybeEnd() {
    if (myBooks.length + cpuBooks.length < 13 && (deck.length || (me.length && cpu.length))) return false;
    busy = true;
    const won = myBooks.length > cpuBooks.length;
    const r = await api.gameOver({ won, title: won ? 'You win!' : myBooks.length === cpuBooks.length ? "It's a tie" : 'Finn wins', detail: `Books: you ${myBooks.length} · Finn ${cpuBooks.length}` });
    r === 'menu' ? api.menu() : newGame();
    return true;
  }
  newGame();
  return { destroy() { } };
});
