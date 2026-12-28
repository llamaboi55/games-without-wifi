App.register('bounce', { music: 'bounce', name: 'Spike Bounce', icon: '🐤', colors: ['#ff9f1c', '#e85d04'], tagline: 'Dodge the spikes' }, (root, api) => {
  const { h } = api;
  const area = h('div', { class: 'sb-area' });
  let frozen = false;
  const candyImg = new Image(); candyImg.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(I.svg('candy', 48).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '));
  const DF = [{ spk: 0.6, sp: 0.85, g: 0.9 }, { spk: 1, sp: 1, g: 1 }, { spk: 1.35, sp: 1.18, g: 1.08 }];
  let diff = 1;
  const dseg = api.diff(['Easy', 'Normal', 'Hard'], (v) => { diff = v; if (state !== 'play') reset(); });
  diff = dseg.value();
  root.append(api.h('div', { class: 'hud' }, dseg), area);
  api.help('Tap anywhere to flap.\nBounce off the walls to score, but don\'t touch the spikes!\nGrab candies for bonus points. Spikes get trickier as your score climbs.');
  const SKINS = [['#ffd166', '#ff9f1c'], ['#4cc9f0', '#4361ee'], ['#f72585', '#b5179e'], ['#06d6a0', '#118a7e'], ['#ffffff', '#c0c0c0']];
  let W, H, bird, spikesL, spikesR, score, state, best = api.store.get('bounce:best', 0), candy, particles, raf, last, shakeT = 0, bg = 0, candies = api.store.get('bounce:candies', 0);
  let skin = api.store.get('bounce:skin', 0);
  const cv = U.canvas(area, (o) => { W = o.w; H = o.h; if (state !== 'play') reset(); draw(); });
  const g = cv.g;
  const SPK = () => Math.max(28, Math.min(46, H / 16));
  const slots = () => Math.floor((H - 160) / SPK());
  function reset() {
    bird = { x: W / 2, y: H / 2, vx: 3.4 * DF[diff].sp, vy: 0, r: Math.min(22, W / 18), sq: 1, rot: 0 };
    best = api.store.get('bounce:best:' + diff, 0);
    score = 0; spikesL = []; spikesR = []; candy = null; particles = []; state = 'ready';
  }
  function genSpikes(side) {
    const n = slots(), count = Math.min(n - 3, Math.round((2 + Math.floor(score / 4) + U.rand(2)) * DF[diff].spk));
    const arr = []; const free = new Set();
    // guarantee a gap near the bird's likely height
    const gapCenter = Math.max(1, Math.min(n - 2, Math.round(((bird.y - 80) / SPK())) + U.rand(5) - 2));
    for (let k = -1; k <= 1; k++) free.add(gapCenter + k);
    const pool = U.shuffle([...Array(n).keys()].filter(i => !free.has(i)));
    for (let i = 0; i < count; i++) arr.push({ i: pool[i], t: 0 });
    return arr;
  }
  function flap() {
    if (state === 'dead') return;
    if (state === 'ready') { state = 'play'; spikesR = genSpikes('R'); }
    bird.vy = -Math.max(7.2, H / 95); bird.sq = 0.7; api.sfx.flap(); api.haptic(5);
    for (let i = 0; i < 4; i++) particles.push({ x: bird.x - Math.sign(bird.vx) * bird.r, y: bird.y + bird.r * .5, vx: -Math.sign(bird.vx) * Math.random() * 2, vy: Math.random() * 2, life: 24, c: '#ffffff', r: 3 });
  }
  function die() {
    state = 'dead'; shakeT = 14; api.sfx.boom(); api.haptic([30, 20, 60]);
    for (let i = 0; i < 30; i++) particles.push({ x: bird.x, y: bird.y, vx: (Math.random() - .5) * 10, vy: (Math.random() - .5) * 10, life: 40 + U.rand(20), c: i % 2 ? SKINS[skin][0] : SKINS[skin][1], r: 4 + Math.random() * 4 });
    const bk = 'bounce:best:' + diff; best = api.store.get(bk, 0); if (score > best) { best = score; api.store.set(bk, best); }
    setTimeout(async () => {
      const r = await api.gameOver({ won: null, title: score >= best && score > 0 ? 'New best!' : 'Ouch!', detail: `Score ${score} · Candies ${candies}`, score, buttons: [{ label: 'Menu', value: 'menu' }, { label: 'Skins', value: 'skins' }, { label: 'Retry', value: 'again' }] });
      if (r === 'skins') await pickSkin();
      if (r === 'menu') api.menu(); else { reset(); }
    }, 700);
  }
  async function pickSkin() {
    const cost = (i) => i * 15;
    const owned = api.store.get('bounce:owned', [0]);
    const body = h('div', { class: 'sb-skins' }, ...SKINS.map((s, i) => h('button', { class: 'sb-skin' + (i === skin ? ' on' : ''), style: { background: `linear-gradient(${s[0]},${s[1]})` }, onclick: () => {
      if (!owned.includes(i)) { if (candies < cost(i)) return api.toast(`Need ${cost(i)} candies`); candies -= cost(i); owned.push(i); api.store.set('bounce:owned', owned); api.store.set('bounce:candies', candies); }
      skin = i; api.store.set('bounce:skin', i); api.sfx.coin(); body.querySelectorAll('.sb-skin').forEach((b, j) => { b.classList.toggle('on', j === i); b.innerHTML = owned.includes(j) ? '' : cost(j) + I.svg('candy', 16); });
    } }, owned.includes(i) ? '' : [String(cost(i)), I.n('candy', 16)])));
    await api.modal({ title: 'Skins', body: h('div', {}, h('p', { class: 'muted' }, `You have ${candies} candies`), body), buttons: [{ label: 'Done' }] });
  }
  function update() {
    if (!W) return;
    if (state === 'ready') { bird.y = H / 2 + Math.sin(performance.now() / 300) * 10; return; }
    bird.vy += Math.max(0.42, H / 1700) * DF[diff].g; bird.y += bird.vy; bird.x += bird.vx;
    bird.sq += (1 - bird.sq) * 0.2; bird.rot = Math.max(-0.5, Math.min(0.8, bird.vy / 14));
    if (state === 'dead') return;
    const spk = SPK(), top = 80;
    if (bird.y - bird.r < top || bird.y + bird.r > H - 80) return die();
    const wallHit = (bird.vx > 0 && bird.x + bird.r >= W - spk * .55) || (bird.vx < 0 && bird.x - bird.r <= spk * .55);
    if (wallHit) {
      const side = bird.vx > 0 ? spikesR : spikesL;
      if (side.some(s => { const sy = top + s.i * spk + spk / 2; return Math.abs(bird.y - sy) < spk / 2 + bird.r * 0.55; })) return die();
      bird.vx *= -1; score++; api.sfx.pop(); api.haptic(8); bird.sq = 1.35; bg = (bg + 1) % 6;
      bird.vx = Math.sign(bird.vx) * Math.min(6.5, 3.4 + score * 0.06) * DF[diff].sp;
      if (bird.vx > 0) { spikesR = genSpikes(); spikesL = []; } else { spikesL = genSpikes(); spikesR = []; }
      if (!candy && Math.random() < 0.45) candy = { x: bird.vx > 0 ? W - spk * 2.2 : spk * 2.2, y: 140 + Math.random() * (H - 280), t: 0 };
    }
    if (candy) { candy.t++; if (Math.hypot(candy.x - bird.x, candy.y - bird.y) < bird.r + 16) { candies++; api.store.set('bounce:candies', candies); score += 2; api.sfx.coin(); for (let i = 0; i < 12; i++) particles.push({ x: candy.x, y: candy.y, vx: (Math.random() - .5) * 6, vy: (Math.random() - .5) * 6, life: 30, c: '#ff70a6', r: 3 }); candy = null; } }
    [...spikesL, ...spikesR].forEach(s => s.t = Math.min(1, s.t + 0.12));
  }
  const BGS = ['#1b1830', '#1f2a3d', '#2b1d35', '#1d2f2a', '#33221d', '#26203f'];
  function draw() {
    if (!bird || !W) return;
    g.save();
    if (shakeT > 0) { g.translate((Math.random() - .5) * shakeT, (Math.random() - .5) * shakeT); shakeT *= 0.85; if (shakeT < .5) shakeT = 0; }
    g.fillStyle = BGS[bg]; g.fillRect(-20, -20, W + 40, H + 40);
    // big score
    const m = Math.min(W, H - 160), sy = Math.max(H * 0.3, 100 + SPK() * .55 + m * .2); g.fillStyle = '#ffffff12'; g.beginPath(); g.arc(W / 2, sy, m * .2, 0, 7); g.fill();
    g.fillStyle = '#ffffff30'; g.font = `700 ${m * .2}px Display, Body`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(state === 'ready' ? best : score, W / 2, sy + 4);
    const spk = SPK(), top = 80;
    // top & bottom spike rows
    g.fillStyle = '#e8e4ff';
    for (let x = 0; x < W; x += spk) { tri(x, top - 1, x + spk / 2, top + spk * .55, x + spk, top - 1); tri(x, H - 79, x + spk / 2, H - 80 - spk * .55, x + spk, H - 79); }
    g.fillRect(0, 0, W, top); g.fillRect(0, H - 80, W, 80);
    // side spikes (slide in)
    spikesL.forEach(s => { const y = top + s.i * spk; const d = spk * .55 * s.t; tri(0, y + 3, d, y + spk / 2, 0, y + spk - 3); });
    spikesR.forEach(s => { const y = top + s.i * spk; const d = spk * .55 * s.t; tri(W, y + 3, W - d, y + spk / 2, W, y + spk - 3); });
    if (candy) { const bob = Math.sin(candy.t / 8) * 5; if (candyImg.complete) g.drawImage(candyImg, candy.x - 17, candy.y + bob - 17, 34, 34); }
    particles.forEach(p => { p.x += p.vx; p.y += p.vy; p.vy += .15; p.life--; g.globalAlpha = Math.max(0, p.life / 40); g.fillStyle = p.c; g.beginPath(); g.arc(p.x, p.y, p.r, 0, 7); g.fill(); });
    g.globalAlpha = 1; particles = particles.filter(p => p.life > 0);
    if (state !== 'dead') drawBird();
    if (state === 'ready') { g.fillStyle = '#fff'; g.font = `600 22px Display, Body`; g.fillText('Tap to start', W / 2, H / 2 + 70); g.fillStyle = '#ffffff60'; g.font = '14px Display, Body'; g.fillText('BEST', W / 2, sy - m * .12 - 7); g.fillStyle = '#a39cbf'; g.font = '16px Display, Body'; g.fillText(`${candies}`, W / 2 + 10, H - 104 - spk * .55); if (candyImg.complete) g.drawImage(candyImg, W / 2 - 24 - String(candies).length * 4, H - 114 - spk * .55, 20, 20); }
    g.restore();
  }
  function tri(x1, y1, x2, y2, x3, y3) { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.lineTo(x3, y3); g.closePath(); g.fill(); }
  function drawBird() {
    const { x, y, r } = bird, dir = Math.sign(bird.vx) || 1;
    g.save(); g.translate(x, y); g.rotate(bird.rot * dir); g.scale(dir * (2 - bird.sq) ** .5, bird.sq ** .5 * (bird.sq > 1 ? .9 : 1.1));
    const grd = g.createLinearGradient(0, -r, 0, r); grd.addColorStop(0, SKINS[skin][0]); grd.addColorStop(1, SKINS[skin][1]);
    g.fillStyle = grd; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill();
    // wing (flaps with velocity)
    g.fillStyle = SKINS[skin][1]; g.beginPath(); g.ellipse(-r * .25, r * .15 + Math.min(6, bird.vy), r * .5, r * .3, -.4, 0, 7); g.fill();
    // eye + beak
    g.fillStyle = '#fff'; g.beginPath(); g.arc(r * .35, -r * .25, r * .32, 0, 7); g.fill();
    g.fillStyle = '#1d1d27'; g.beginPath(); g.arc(r * .45, -r * .25, r * .15, 0, 7); g.fill();
    g.fillStyle = '#ff5d5d'; g.beginPath(); g.moveTo(r * .8, -r * .05); g.lineTo(r * 1.35, r * .12); g.lineTo(r * .8, r * .3); g.closePath(); g.fill();
    g.restore();
  }
  function loop(t) { raf = requestAnimationFrame(loop); if (frozen) { last = t; return; } const steps = Math.min(3, Math.round((t - (last || t)) / 16.7) || 1); last = t; for (let i = 0; i < steps; i++) update(); draw(); }
  const down = (e) => { e.preventDefault(); flap(); };
  cv.canvas.addEventListener('pointerdown', down);
  const onKey = (e) => { if (e.key === ' ' || e.key === 'ArrowUp') { e.preventDefault(); flap(); } };
  window.addEventListener('keydown', onKey);
  reset(); raf = requestAnimationFrame(loop);
  api.action('skins', () => pickSkin(), 'Skins');
  return { pause() { frozen = true; }, resume() { frozen = false; }, destroy() { cancelAnimationFrame(raf); cv.destroy(); window.removeEventListener('keydown', onKey); } };
});
