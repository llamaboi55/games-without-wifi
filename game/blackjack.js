App.register('blackjack', { music: 'blackjack', name: 'Blackjack', icon: '🃏', colors: ['#e63946', '#7a1d2b'], tagline: 'Beat the dealer to 21' }, (root, api) => {
  const { h } = api;
  let chips = api.store.get('bj:chips', 1000), bet = 0, lastBet = 50, shoe = [], dealer, hands, active, phase = 'bet';
  root.classList.add('felt');
  const chipP = h('b', {}, chips);
  const hud = h('div', { class: 'hud' }, h('div', { class: 'pill' }, I.n('coin', 20), chipP));
  const dealerRow = h('div', { class: 'bj-hand' }), dealerVal = h('div', { class: 'bj-val' });
  const playerArea = h('div', { class: 'bj-players' });
  const msg = h('div', { class: 'bj-msg' });
  const controls = h('div', { class: 'bj-ctrls' });
  // On the website this game is a trainer: Show me (best move marked), Test me (says when a move was wrong), Just play.
  const TR = !!window.TRAINER, NAMES = TR ? ['Show me', 'Test me', 'Just play'] : ['Coach', 'Normal', 'Vegas'];
  let diff = 1; const dseg = api.diff(NAMES, (v) => { diff = v; showScore(); if (!TR) api.toast(['Best move is highlighted', 'Dealer stands on all 17s', 'Dealer hits soft 17'][v]); }); diff = dseg.value(); hud.prepend(dseg);
  let right = 0, moves = 0; const scoreP = h('b', {}, '0 of 0'), scorePill = h('div', { class: 'pill' }, 'Right ', scoreP); hud.append(scorePill);
  function showScore() { scorePill.style.display = TR && diff === 1 ? '' : 'none'; scoreP.textContent = `${right} of ${moves}`; }
  showScore();
  function judge(label, canD, canP) {
    if (!TR || diff !== 1) return; const hd = hands[active], v = val(hd.cards), best = BRAINS.advise(hd.cards, dealer[0], canD, canP), up = val([dealer[0]]).t; moves++; if (best === label) right++; showScore();
    const same = hd.cards.length === 2 && best === 'Split', what = same ? `a pair of ${Cards.RANKS[hd.cards[0].r]}s` : `${v.soft ? 'soft ' : ''}${v.t}`;
    msg.className = 'bj-msg tr ' + (best === label ? 'win' : 'lose'); msg.textContent = best === label ? 'Right' : `${best} was better: ${what} against ${up === 11 ? 'an ace' : up}`;
  }
  root.append(hud, h('div', { class: 'bj-table' }, h('div', { class: 'bj-label' }, 'DEALER'), dealerRow, dealerVal, msg, playerArea), controls);
  api.help('Get closer to 21 than the dealer without going over.\nCards 2–10 are face value, J/Q/K = 10, Ace = 1 or 11.\nHit: take a card. Stand: keep your hand. Double: double your bet, take one card. Split: split a pair into two hands.\nDealer stands on 17. Blackjack pays 3:2.' + (window.ONE_GAME ? '\nThe chips are play chips. Out of chips? You get more for free.' : '\nOut of chips? Watch a short ad for a free refill.'));

  const val = (cards) => { let t = 0, aces = 0; cards.forEach(c => { if (c.r === 0) { aces++; t += 11; } else t += Math.min(10, c.r + 1); }); while (t > 21 && aces) { t -= 10; aces--; } return { t, soft: aces > 0 }; };
  const isBJ = (cards) => cards.length === 2 && val(cards).t === 21;
  function draw() { if (shoe.length < 30) { shoe = Cards.deck(6); api.toast('Shuffling new shoe'); } return shoe.pop(); }
  function setChips(n) { chips = n; chipP.textContent = chips; api.store.set('bj:chips', chips); }

  function betScreen() {
    phase = 'bet'; bet = 0; dealer = []; hands = [];
    dealerRow.innerHTML = ''; dealerVal.textContent = ''; playerArea.innerHTML = ''; msg.textContent = 'Place your bet';
    controls.innerHTML = '';
    const betView = h('div', { class: 'bj-bet' }, '0');
    const chipBtns = h('div', { class: 'bj-chips' }, ...[10, 25, 100, 500].map(v => h('button', { class: 'chip c' + v, onclick: (e) => { if (bet + v > chips) return api.sfx.error(); bet += v; betView.textContent = bet; api.sfx.chip(); api.haptic(5); e.currentTarget.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-10px)' }, { transform: 'translateY(0)' }], { duration: 200, easing: 'ease-out' }); } }, v)));
    controls.append(betView, chipBtns, h('div', { class: 'bj-row' },
      h('button', { class: 'btn', onclick: () => { bet = 0; betView.textContent = 0; api.sfx.tap(); } }, 'Clear'),
      h('button', { class: 'btn', onclick: () => { bet = Math.min(chips, lastBet); betView.textContent = bet; api.sfx.coin(); } }, 'Rebet'),
      h('button', { class: 'btn primary', onclick: () => { if (!bet) return api.toast('Tap chips to bet'); deal(); } }, 'Deal')));
    if (chips < 10) refill();
  }
  async function refill() {
    const r = await api.modal({ title: 'Out of chips', icon: I.svg('coin'), body: 'Get 1,000 free chips to keep playing!', buttons: [{ label: 'Get chips', value: true }], dismissable: false });
    if (r && await api.ads.rewarded()) { setChips(chips + 1000); api.sfx.coin(); api.confetti(40); betScreen(); }
  }
  function cardEl(c, up = true, i = 0) { const e = Cards.el(c, up); e.classList.add('deal'); e.style.animationDelay = i * 0 + 'ms'; e.style.setProperty('--dy', '-200px'); api.sfx.card(); return e; }
  const wait = (ms) => new Promise(r => setTimeout(r, ms));
  async function deal() {
    phase = 'deal'; lastBet = bet; setChips(chips - bet); controls.innerHTML = ''; msg.textContent = '';
    hands = [{ cards: [], bet, done: false }]; active = 0; dealer = [];
    renderHands();
    for (const who of ['p', 'd', 'p', 'd']) {
      const c = draw();
      if (who === 'p') { hands[0].cards.push(c); renderHands(); }
      else { dealer.push(c); dealerRow.append(cardEl(c, dealer.length === 1)); }
      await wait(260);
    }
    dealerVal.textContent = val([dealer[0]]).t;
    if (dealer[0].r === 0 && !isBJ(hands[0].cards)) {
      // offer insurance? keep it simple: peek for blackjack
    }
    if (isBJ(dealer) || isBJ(hands[0].cards)) return finish();
    phase = 'play'; showActions();
  }
  function renderHands() {
    playerArea.innerHTML = '';
    hands.forEach((hd, i) => {
      const v = val(hd.cards);
      const row = h('div', { class: 'bj-hand' + (i === active && phase === 'play' && hands.length > 1 ? ' active' : '') }, ...hd.cards.map(c => Cards.el(c)));
      // animate only the newest card
      const last = row.lastChild; if (last && hd._n !== hd.cards.length) { last.classList.add('deal'); last.style.setProperty('--dy', '-200px'); api.sfx.card(); hd._n = hd.cards.length; }
      playerArea.append(h('div', { class: 'bj-pwrap' }, row, h('div', { class: 'bj-val' + (v.t > 21 ? ' bust' : v.t === 21 ? ' bj' : '') }, `${v.soft && v.t < 21 ? 'soft ' : ''}${v.t}${hd.result ? ' · ' + hd.result : ''}`), h('div', { class: 'bj-betchip' }, I.n('coin', 16), String(hd.bet))));
    });
  }
  function showActions() {
    const hd = hands[active];
    const canDouble = hd.cards.length === 2 && chips >= hd.bet;
    const canSplit = hd.cards.length === 2 && Math.min(10, hd.cards[0].r + 1) === Math.min(10, hd.cards[1].r + 1) && chips >= hd.bet && hands.length < 4;
    const best = diff === 0 ? BRAINS.advise(hd.cards, dealer[0], canDouble, canSplit) : null;
    const b = (label, fn, dis) => h('button', { class: 'btn' + (label === 'Hit' && !best ? ' primary' : '') + (best === label ? ' coach' : ''), disabled: dis, onclick: () => { judge(label, canDouble, canSplit); fn(); } }, label);
    controls.innerHTML = '';
    controls.append(h('div', { class: 'bj-row' }, b('Hit', () => hit()), b('Stand', () => stand()), b('Double', () => dbl(), !canDouble), b('Split', () => split(), !canSplit)));
  }
  function hit() { const hd = hands[active]; hd.cards.push(draw()); renderHands(); api.haptic(5); const v = val(hd.cards).t; if (v > 21) { hd.result = 'BUST'; api.sfx.error(); next(); } else if (v === 21) next(); }
  function stand() { api.sfx.tap(); next(); }
  function dbl() { const hd = hands[active]; setChips(chips - hd.bet); hd.bet *= 2; hd.cards.push(draw()); if (val(hd.cards).t > 21) hd.result = 'BUST'; renderHands(); next(); }
  function split() { const hd = hands[active]; setChips(chips - hd.bet); const c2 = hd.cards.pop(); hd.cards.push(draw()); hands.splice(active + 1, 0, { cards: [c2, draw()], bet: hd.bet }); renderHands(); showActions(); }
  async function next() {
    renderHands();
    if (active < hands.length - 1) { active++; renderHands(); showActions(); return; }
    controls.innerHTML = ''; await wait(300); finish();
  }
  async function finish() {
    phase = 'dealer';
    // reveal hole card
    const hole = dealerRow.children[1]; if (hole) { const e = Cards.el(dealer[1]); e.classList.add('flip'); hole.replaceWith(e); api.sfx.flip(); }
    dealerVal.textContent = val(dealer).t;
    const live = hands.some(hd => val(hd.cards).t <= 21) && !isBJ(hands[0].cards) || hands.length > 1;
    if (live && !isBJ(dealer)) {
      const dealerHits = () => { const v = val(dealer); return v.t < 17 || (!TR && diff === 2 && v.t === 17 && v.soft); };
      while (dealerHits()) { await wait(500); const c = draw(); dealer.push(c); dealerRow.append(cardEl(c)); dealerVal.textContent = val(dealer).t; }
    }
    await wait(350);
    const dv = val(dealer).t, dBJ = isBJ(dealer);
    let net = 0;
    hands.forEach(hd => {
      const pv = val(hd.cards).t, pBJ = isBJ(hd.cards) && hands.length === 1;
      let pay = 0, res;
      if (pv > 21) res = 'BUST';
      else if (pBJ && !dBJ) { pay = hd.bet * 2.5; res = 'BLACKJACK!'; }
      else if (dBJ && !pBJ) res = 'Dealer BJ';
      else if (dv > 21 || pv > dv) { pay = hd.bet * 2; res = 'WIN'; }
      else if (pv === dv) { pay = hd.bet; res = 'PUSH'; }
      else res = 'LOSE';
      hd.result = res; net += pay - hd.bet; setChips(chips + pay);
    });
    renderHands();
    const verdict = TR && diff === 1 && msg.classList.contains('lose') && msg.classList.contains('tr') ? msg.textContent : '';
    msg.innerHTML = net > 0 ? `+${net} ${I.svg('coin', 26)}` : net < 0 ? `${net} ${I.svg('coin', 26)}` : 'Push';
    msg.className = 'bj-msg ' + (net > 0 ? 'win' : net < 0 ? 'lose' : '');
    if (verdict) msg.append(h('small', { class: 'bj-verdict' }, verdict));
    if (net > 0) { api.sfx.win(); if (hands.some(hd => hd.result === 'BLACKJACK!')) api.confetti(60); } else if (net < 0) api.sfx.lose();
    const st = api.store.get('stats:blackjack', { played: 0, won: 0, streak: 0, best: null }); st.played++; if (net > 0) { st.won++; st.streak++; } else if (net < 0) st.streak = 0; st.best = Math.max(st.best || 0, chips); api.store.set('stats:blackjack', st);
    controls.innerHTML = '';
    controls.append(h('div', { class: 'bj-row' }, h('button', { class: 'btn primary', onclick: async () => { await api.ads.roundEnd(); betScreen(); } }, 'Next hand')));
  }
  betScreen();
  return { destroy() { } };
});
