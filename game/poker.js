App.register('poker', { music: 'poker', name: 'Video Poker', icon: '♠️', colors: ['#3a0ca3', '#240046'], tagline: 'Jacks or Better' }, (root, api) => {
  const { h } = api;
  const PAY96 = [['Royal Flush', 250], ['Straight Flush', 50], ['Four of a Kind', 25], ['Full House', 9], ['Flush', 6], ['Straight', 4], ['Three of a Kind', 3], ['Two Pair', 2], ['Jacks or Better', 1]];
  let diff = 1; let PAY = PAY96;
  const setPay = () => { PAY = diff === 2 ? PAY96.map(([n, p]) => [n, n === 'Full House' ? 8 : n === 'Flush' ? 5 : p]) : PAY96; };
  let credits = api.store.get('vp:credits', 500), bet = api.store.get('vp:bet', 5), deck, hand = [], held = [false, false, false, false, false], phase = 'idle';
  const credP = h('b', {}, credits), betP = h('b', {}, bet);
  const table = h('div', { class: 'vp-pay' });
  const cardsRow = h('div', { class: 'vp-cards' });
  const msg = h('div', { class: 'bj-msg' }, 'Tap DEAL to start');
  const dealBtn = h('button', { class: 'btn primary vp-deal', onclick: () => phase === 'hold' ? drawCards() : deal() }, 'DEAL');
  const betBtn = h('button', { class: 'btn', onclick: () => { if (phase === 'hold') return; bet = bet >= 5 ? 1 : bet + 1; betP.textContent = bet; api.store.set('vp:bet', bet); renderPay(); api.sfx.coin(); } }, 'BET +1');
  const maxBtn = h('button', { class: 'btn', onclick: () => { if (phase === 'hold') return; bet = 5; betP.textContent = bet; api.store.set('vp:bet', 5); renderPay(); deal(); } }, 'MAX');
  const TR = !!window.TRAINER;
  let right = 0, rounds = 0; const scoreP = h('b', {}, '0 of 0'), scorePill = h('div', { class: 'pill' }, 'Right ', scoreP), showScore = () => { scorePill.style.display = TR && diff === 1 ? '' : 'none'; scoreP.textContent = `${right} of ${rounds}`; };
  const dseg = api.diff(TR ? ['Show me', 'Test me', '8/5 table'] : ['Coach', 'Normal', 'Hard'], (v) => { diff = v; setPay(); renderPay(); showScore(); if (!TR) api.toast(['Best hold is pre-selected', '9/6 pay table', '8/5 pay table'][v]); }); diff = dseg.value(); setPay(); showScore();
  // what each hand pays per credit bet; five credits lift the royal flush to 800 each
  const perCredit = () => Object.fromEntries(PAY.map(([n, p]) => [n, n === 'Royal Flush' && bet === 5 ? 800 : p]));
  const say = (held) => { const k = hand.filter((_, i) => held[i]); return k.length === 5 ? 'all five' : k.length ? k.map(Cards.label).join(' ') : 'nothing'; };
  root.append(h('div', { class: 'hud' }, dseg), h('div', { class: 'hud' }, h('div', { class: 'pill' }, 'Credits ', credP), h('div', { class: 'pill' }, 'Bet ', betP), scorePill), table, msg, cardsRow, h('div', { class: 'bj-row vp-ctrls' }, betBtn, maxBtn, dealBtn));
  api.help('You get 5 cards. Tap the cards you want to HOLD, then tap DRAW to replace the rest.\nWin with a pair of Jacks or better. See the pay table for prizes.\nBetting 5 credits boosts the Royal Flush payout to 4000!');
  function renderPay(hit) {
    table.innerHTML = '';
    PAY.forEach(([n, p]) => table.append(h('div', { class: 'vp-row' + (hit === n ? ' hit' : '') }, h('span', {}, n), h('b', {}, String(n === 'Royal Flush' && bet === 5 ? 4000 : p * bet)))));
  }
  function setCredits(c) { credits = c; credP.textContent = c; api.store.set('vp:credits', c); }
  function renderCards(flipIdx = []) {
    cardsRow.innerHTML = '';
    hand.forEach((c, i) => {
      const e = c ? Cards.el(c, true) : h('div', { class: 'card back' });
      if (flipIdx.includes(i)) { e.classList.add('flip'); e.style.animationDelay = i * 90 + 'ms'; }
      const w = h('div', { class: 'vp-slot' + (held[i] ? ' held' : ''), onclick: () => { if (phase !== 'hold') return; touched = true; held[i] = !held[i]; api.sfx.select(); api.haptic(6); renderCards(); } }, e, h('div', { class: 'vp-held' }, 'HELD'));
      cardsRow.append(w);
    });
  }
  // the cards show at once; the 32 holds are worked out behind them in slices of about 12 ms (it used to freeze the button)
  let plan = null, touched = false;
  const bestOf = (all) => all.reduce((a, b) => b.ev > a.ev + 1e-12 ? b : a), planned = () => plan && plan.hand === hand ? plan.all : BRAINS.holds(hand, perCredit());
  function think(done) {
    const mine = hand, pay = perCredit(), all = []; let m = 0; plan = null;
    const step = () => { if (hand !== mine || phase !== 'hold') return; const t = performance.now(); while (m < 32 && performance.now() - t < 12) all.push(...BRAINS.holds(mine, pay, [m++])); if (m < 32) return setTimeout(step, 0); plan = { hand: mine, all }; if (done) done(all); };
    setTimeout(step, 30);
  }
  async function deal() {
    if (credits < bet) { const r = await api.modal({ title: 'Out of credits', icon: I.svg('coin'), body: 'Get 500 free credits?', buttons: [{ label: 'Get credits', value: true }] }); if (r && await api.ads.rewarded()) setCredits(credits + 500); return; }
    setCredits(credits - bet); deck = Cards.deck(); hand = [deck.pop(), deck.pop(), deck.pop(), deck.pop(), deck.pop()]; held = [false, false, false, false, false]; touched = false;
    phase = 'hold'; dealBtn.textContent = 'DRAW'; msg.textContent = 'Tap cards to hold'; msg.className = 'bj-msg';
    const pre = evaluate(hand); renderPay(pre ? pre[0] : null);
    renderCards([0, 1, 2, 3, 4]); api.sfx.shuffle();
    if (diff === 0) think(all => { if (touched) return; held = bestOf(all).held.slice(); [...cardsRow.children].forEach((e, i) => e.classList.toggle('held', held[i])); }); else if (TR && diff === 1) think();
    if (pre) msg.textContent = pre[0] + '!';
  }
  async function drawCards() {
    let verdict = ''; if (diff === 0 && !touched && !(plan && plan.hand === hand)) held = bestOf(planned()).held.slice();   // DRAW before the coach was ready
    if (TR && diff === 1) {
      const all = planned(), best = bestOf(all), mine = all.find(o => o.held.every((x, i) => x === held[i])); rounds++;
      if (best.ev - mine.ev < 1e-9) { right++; verdict = 'Best hold.'; } else verdict = `Better: hold ${say(best.held)}. Worth ${best.ev.toFixed(2)} per credit, yours ${mine.ev.toFixed(2)}.`; showScore();
    }
    const idx = []; hand = hand.map((c, i) => held[i] ? c : (idx.push(i), deck.pop()));
    renderCards(idx); api.sfx.flip(); phase = 'idle'; dealBtn.textContent = 'DEAL';
    const r = evaluate(hand); renderPay(r ? r[0] : null);
    if (r) { const win = r[0] === 'Royal Flush' && bet === 5 ? 4000 : r[1] * bet; setCredits(credits + win); msg.textContent = `${r[0]}! +${win}`; msg.className = 'bj-msg win'; api.sfx.win(); if (r[1] >= 9) api.confetti(); }
    else { msg.textContent = 'No win'; msg.className = 'bj-msg lose'; }
    if (verdict) msg.append(h('small', { class: 'bj-verdict' }, verdict));
    const st = api.store.get('stats:poker', { played: 0, won: 0, streak: 0, best: null }); st.played++; if (r) { st.won++; st.streak++; } else st.streak = 0; st.best = Math.max(st.best || 0, credits); api.store.set('stats:poker', st);
    held = held.map(() => false);
    api.ads.roundEnd();
  }
  function evaluate(cards) {
    const rs = cards.map(c => c.r === 0 ? 14 : c.r + 1).sort((a, b) => a - b);
    const flush = cards.every(c => c.s === cards[0].s);
    const uniq = [...new Set(rs)];
    let straight = uniq.length === 5 && (rs[4] - rs[0] === 4 || rs.join() === '2,3,4,5,14');
    const counts = Object.values(rs.reduce((m, r) => (m[r] = (m[r] || 0) + 1, m), {})).sort((a, b) => b - a);
    const pairRank = Object.entries(rs.reduce((m, r) => (m[r] = (m[r] || 0) + 1, m), {})).filter(([, n]) => n === 2).map(([r]) => +r);
    const find = (n) => PAY.find(p => p[0] === n);
    if (straight && flush && rs[0] === 10) return find('Royal Flush');
    if (straight && flush) return find('Straight Flush');
    if (counts[0] === 4) return find('Four of a Kind');
    if (counts[0] === 3 && counts[1] === 2) return find('Full House');
    if (flush) return find('Flush');
    if (straight) return find('Straight');
    if (counts[0] === 3) return find('Three of a Kind');
    if (counts[0] === 2 && counts[1] === 2) return find('Two Pair');
    if (counts[0] === 2 && pairRank[0] >= 11) return find('Jacks or Better');
    return null;
  }
  hand = [null, null, null, null, null]; renderPay(); renderCards();
  return { destroy() { } };
});
