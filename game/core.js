/* Pocket Arcade core: router, storage, sound, haptics, ads, UI helpers.
   Every game registers itself with App.register(id, meta, factory).
   factory(root, api) must return { destroy() } (optional: restart()). */
(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const h = (tag, attrs = {}, ...kids) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (k === 'class') e.className = v;
      else if (k === 'style' && typeof v === 'object') for (const [sk, sv] of Object.entries(v)) { if (sk.startsWith('--')) e.style.setProperty(sk, sv); else e.style[sk] = sv; }
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else if (v !== false && v != null) e.setAttribute(k, v);
    }
    for (const k of kids.flat()) if (k != null) e.append(k.nodeType ? k : document.createTextNode(k));
    return e;
  };

  // ---------- storage ----------
  const PREFIX = 'pa1:';
  const store = {
    get(k, d) { try { const v = localStorage.getItem(PREFIX + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem(PREFIX + k, JSON.stringify(v)); } catch { } },
  };
  const settings = Object.assign({ sound: true, music: true, haptics: true }, store.get('settings', {}));
  const saveSettings = () => store.set('settings', settings);

  // ---------- sound: real CC0 samples (Kenney) + synth layers for melodic stingers ----------
  let ctx, master;
  const ac = () => { if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)(); master = ctx.createGain(); master.gain.value = 0.9; master.connect(ctx.destination); } return ctx; };
  const SAMPLES = { tap: 1, select: 1, back: 1, pop: 2, drop: 2, card: 4, flip: 3, shuffle: 1, chip: 3, chips: 2, error: 1, tick: 1, toggle: 1, open: 1, close: 1, confirm: 1, line: 1, win: 1, lose: 1, switch: 1, dice: 1 };
  const buffers = {};
  let samplesLoading = null;
  function loadSamples() {
    if (samplesLoading) return samplesLoading;
    const a = ac();
    samplesLoading = Promise.all(Object.entries(SAMPLES).flatMap(([role, n]) => Array.from({ length: n }, (_, i) =>
      fetch(`../sfx/${role}${i + 1}.mp3`).then(r => r.arrayBuffer()).then(b => new Promise((res, rej) => { const pr = a.decodeAudioData(b, res, rej); if (pr && pr.catch) pr.catch(rej); }))
        .then(buf => { (buffers[role] ||= []).push(buf); }).catch(() => { }))));
    return samplesLoading;
  }
  // play a sample with gentle random pitch/volume so repeated sounds never feel robotic
  function play(role, { vol = 0.7, rate = 1, spread = 0.06, delay = 0 } = {}) {
    if (!settings.sound) return false;
    const list = buffers[role]; if (!list || !list.length) return false;
    try {
      const a = ac(), s = a.createBufferSource(), g = a.createGain();
      s.buffer = list[Math.floor(Math.random() * list.length)];
      s.playbackRate.value = rate * (1 + (Math.random() * 2 - 1) * spread);
      g.gain.value = vol * (0.9 + Math.random() * 0.2);
      s.connect(g).connect(master); s.start(a.currentTime + delay);
      return true;
    } catch { return false; }
  }
  function tone(freq, dur = 0.08, type = 'sine', vol = 0.15, slide = 0, delay = 0) {
    if (!settings.sound) return;
    try {
      const a = ac(), t = a.currentTime + delay, o = a.createOscillator(), g = a.createGain(), f = a.createBiquadFilter();
      o.type = type; o.frequency.setValueAtTime(freq, t);
      if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
      f.type = 'lowpass'; f.frequency.value = 5000;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(f).connect(g).connect(master); o.start(t); o.stop(t + dur + 0.03);
    } catch { }
  }
  function noise(dur = 0.1, vol = 0.1, delay = 0, lp = 2000) {
    if (!settings.sound) return;
    try {
      const a = ac(), len = Math.floor(a.sampleRate * dur), b = a.createBuffer(1, len, a.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2);
      const s = a.createBufferSource(), g = a.createGain(), f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp;
      g.gain.value = vol; s.buffer = b; s.connect(f).connect(g).connect(master); s.start(a.currentTime + delay);
    } catch { }
  }
  // soft bell-like chime (two detuned sines + quick decay) for musical stingers
  const chime = (f, d = 0, v = 0.09) => { tone(f, 0.5, 'sine', v, 0, d); tone(f * 2.01, 0.25, 'sine', v * 0.35, 0, d); };
  const sfx = {
    tap: () => play('tap', { vol: 0.5 }) || tone(660, 0.05, 'triangle', 0.08),
    select: () => play('select', { vol: 0.55 }) || tone(880, 0.06, 'triangle', 0.1),
    back: () => play('back', { vol: 0.5 }),
    pop: () => play('pop', { vol: 0.7, spread: 0.12 }) || tone(420, 0.09, 'sine', 0.18, 300),
    drop: () => play('drop', { vol: 0.7 }) || tone(180, 0.1, 'square', 0.06, -80),
    card: () => play('card', { vol: 0.8 }) || noise(0.05, 0.08),
    flip: () => play('flip', { vol: 0.7 }) || noise(0.04, 0.06),
    shuffle: () => play('shuffle', { vol: 0.8 }),
    chip: () => play('chip', { vol: 0.8 }),
    error: () => play('error', { vol: 0.45, spread: 0 }) || tone(200, 0.12, 'sawtooth', 0.08),
    coin: () => { play('chips', { vol: 0.6 }); chime(1319, 0, 0.06); chime(1760, 0.07, 0.06); },
    win: () => { play('win', { vol: 0.6, spread: 0 }); [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => chime(f, 0.08 + i * 0.09, 0.08)); },
    lose: () => { [392, 349.2, 293.7].forEach((f, i) => tone(f, 0.35, 'triangle', 0.08, 0, i * 0.14)); },
    boom: () => { noise(0.5, 0.35, 0, 900); tone(90, 0.45, 'sine', 0.3, -60); },
    line: () => { play('line', { vol: 0.7 }); [784, 988, 1175].forEach((f, i) => chime(f, i * 0.05, 0.05)); },
    flap: () => tone(520, 0.07, 'sine', 0.1, 260),
    tick: () => play('tick', { vol: 0.35, spread: 0.1 }) || tone(1500, 0.015, 'square', 0.03),
    toggle: () => play('toggle', { vol: 0.5 }),
    open: () => play('open', { vol: 0.35 }),
    close: () => play('close', { vol: 0.35 }),
    confirm: () => play('confirm', { vol: 0.5 }),
    dice: () => play('dice', { vol: 0.7 }),
  };
  // haptics: Capacitor Haptics on iOS/Android builds, navigator.vibrate on Android web
  const Hap = () => window.Capacitor?.Plugins?.Haptics;
  const haptic = (ms = 10) => {
    if (!settings.haptics) return;
    const H = Hap();
    if (H) { try { const strong = Array.isArray(ms) || ms >= 30; H.impact({ style: strong ? 'HEAVY' : ms >= 12 ? 'MEDIUM' : 'LIGHT' }); } catch { } return; }
    if (navigator.vibrate) try { navigator.vibrate(ms); } catch { }
  };

  // ---------- background music (original tracks generated with ACE-Step 1.5, MIT) ----------
  const music = {
    el: null, cur: null,
    play(src) {
      if (!settings.music || !src) return this.stop();
      if (this.cur === src && this.el && !this.el.paused) return;
      this.stop(true);
      const el = new Audio(src); el.loop = true; el.volume = 0; el.preload = 'auto';
      this.el = el; this.cur = src;
      el.play().then(() => this.fade(0.28)).catch(() => { });
    },
    fade(to, ms = 900) { const el = this.el; if (!el) return; const from = el.volume, t0 = performance.now(); const step = () => { const p = Math.min(1, (performance.now() - t0) / ms); el.volume = from + (to - from) * p; if (p < 1) requestAnimationFrame(step); else if (to === 0) el.pause(); }; step(); },
    stop(quick) { if (this.el) { const el = this.el; if (quick) el.pause(); else this.fade(0, 400); } this.el = null; this.cur = null; },
  };
  document.addEventListener('visibilitychange', () => { if (!music.el) return; document.hidden ? music.el.pause() : settings.music && music.el.play().catch(() => { }); });

  // ---------- ads (AdMob via Capacitor when packaged; no-op on web) ----------
  const RAW_ADS = window.ADS_CONFIG || {};
  const PLATFORM = window.Capacitor?.getPlatform?.() || 'web';
  const ADS_CFG = Object.assign({}, RAW_ADS, RAW_ADS[PLATFORM] || {});
  let gamesSinceAd = 0, lastAdAt = 0;
  const AdMob = () => window.Capacitor?.Plugins?.AdMob;
  const ads = {
    async init() {
      const m = AdMob(); if (!m) return;
      try {
        // iOS: App Tracking Transparency prompt (required before personalized ads)
        if (PLATFORM === 'ios') { try { const t = await m.trackingAuthorizationStatus(); if (t.status === 'notDetermined') await m.requestTrackingAuthorization(); } catch { } }
        // EU/UK: Google UMP consent form (GDPR), shown only where required
        try { const info = await m.requestConsentInfo(); if (info.isConsentFormAvailable && info.status === 'REQUIRED') await m.showConsentForm(); } catch { }
        await m.initialize({ initializeForTesting: !!ADS_CFG.testing });
        await m.showBanner({ adId: ADS_CFG.banner, adSize: 'ADAPTIVE_BANNER', position: 'BOTTOM_CENTER', margin: 0, isTesting: !!ADS_CFG.testing });
        document.body.classList.add('has-banner');
      } catch (e) { console.warn('ads init', e); }
    },
    // Called at natural breaks (end of a round). Frequency-capped so players don't churn.
    async roundEnd() {
      gamesSinceAd++;
      const m = AdMob();
      if (!m || gamesSinceAd < (ADS_CFG.everyNRounds || 3) || Date.now() - lastAdAt < (ADS_CFG.minSeconds || 90) * 1000) return;
      gamesSinceAd = 0; lastAdAt = Date.now();
      try { await m.prepareInterstitial({ adId: ADS_CFG.interstitial, isTesting: !!ADS_CFG.testing }); await m.showInterstitial(); } catch (e) { console.warn('interstitial', e); }
    },
    // Rewarded ad: returns true if the player earned the reward. On web, grants for free.
    async rewarded() {
      const m = AdMob(); if (!m) return true;
      try { await m.prepareRewardVideoAd({ adId: ADS_CFG.rewarded, isTesting: !!ADS_CFG.testing }); const r = await m.showRewardVideoAd(); return !!r; } catch { return false; }
    },
  };

  // ---------- UI helpers ----------
  function modal({ title, body = '', buttons = [{ label: 'OK' }], dismissable = true, icon = '' }) {
    return new Promise(res => {
      const close = (v) => { wrap.classList.add('out'); setTimeout(() => wrap.remove(), 180); res(v); };
      const card = h('div', { class: 'modal' },
        icon ? (() => { const d = h('div', { class: 'modal-icon' }); if (String(icon).startsWith('<svg')) d.innerHTML = icon; else d.textContent = icon; return d; })() : null,
        h('h2', {}, title),
        typeof body === 'string' ? h('div', { class: 'modal-body', }, ...body.split('\n').map(l => h('p', {}, l))) : body,
        h('div', { class: 'modal-btns' }, ...buttons.map((b, i) => h('button', { class: 'btn ' + (b.cls || (i === buttons.length - 1 ? 'primary' : '')), onclick: () => { sfx.tap(); close(b.value ?? b.label); } }, b.label))));
      const wrap = h('div', { class: 'modal-wrap', onclick: (e) => { if (dismissable && e.target === wrap) close(null); } }, card);
      document.body.append(wrap); sfx.open();
    });
  }
  function toast(msg, ms = 1400) {
    const t = h('div', { class: 'toast' }, msg); document.body.append(t);
    setTimeout(() => t.classList.add('out'), ms); setTimeout(() => t.remove(), ms + 300);
  }
  function confetti(n = 90) {
    const c = h('canvas', { class: 'confetti' }); document.body.append(c);
    const dpr = devicePixelRatio || 1; c.width = innerWidth * dpr; c.height = innerHeight * dpr;
    const g = c.getContext('2d'); g.scale(dpr, dpr);
    const cols = ['#ffd166', '#ef476f', '#06d6a0', '#118ab2', '#f78c6b', '#c77dff'];
    const ps = Array.from({ length: n }, () => ({ x: innerWidth / 2 + (Math.random() - .5) * 80, y: innerHeight * .35, vx: (Math.random() - .5) * 14, vy: -Math.random() * 14 - 4, r: Math.random() * 6 + 4, a: Math.random() * 6, va: (Math.random() - .5) * .4, c: cols[n-- % cols.length] }));
    let f = 0;
    (function step() {
      g.clearRect(0, 0, innerWidth, innerHeight);
      ps.forEach(p => { p.vy += .35; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.a += p.va; g.save(); g.translate(p.x, p.y); g.rotate(p.a); g.fillStyle = p.c; g.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2); g.restore(); });
      if (++f < 150) requestAnimationFrame(step); else c.remove();
    })();
  }

  // Reusable result screen with stats + ad break.
  async function gameOver({ game, won, title, detail = '', score, bestKey, lowerIsBetter = false, buttons }) {
    const st = store.get('stats:' + game, { played: 0, won: 0, streak: 0, best: null });
    st.played++; if (won) { st.won++; st.streak++; } else if (won === false) st.streak = 0;
    let newBest = false;
    if (score != null && bestKey !== false) {
      if (st.best == null || (lowerIsBetter ? score < st.best : score > st.best)) { st.best = score; newBest = true; }
    }
    store.set('stats:' + game, st);
    if (won) { sfx.win(); confetti(); haptic([20, 40, 20]); } else if (won === false) { sfx.lose(); haptic(60); }
    const body = h('div', { class: 'modal-body' },
      detail ? h('p', {}, detail) : null,
      h('div', { class: 'statrow' },
        stat('Played', st.played), stat('Win %', st.played ? Math.round(st.won / st.played * 100) : 0), stat('Streak', st.streak),
        score != null ? stat(newBest ? 'New best!' : 'Best', st.best) : null));
    const r = await modal({ title: title || (won ? 'You win!' : 'Game over'), icon: I.svg(won ? 'trophy' : won === false ? 'burst' : 'star'), body, buttons: buttons || [{ label: window.ONE_GAME ? 'Change level' : 'Menu', value: 'menu' }, { label: 'Play again', value: 'again' }], dismissable: false });
    await ads.roundEnd();
    return r;
  }
  const stat = (label, val) => h('div', { class: 'stat' }, h('b', {}, String(val ?? '–')), h('span', {}, label));

  // ---------- router ----------
  const games = {}; const order = [];
  let current = null;
  function register(id, meta, factory) { games[id] = { id, ...meta, factory }; order.push(id); }

  const ONE = window.ONE_GAME || null;
  function home() {
    if (ONE) return open(ONE);
    destroyCurrent();
    setMusic(window.MUSIC?.hub);
    const app = $('#app'); app.innerHTML = '';
    app.append(
      h('header', { class: 'hub-head' },
        h('div', { class: 'brand' }, (() => { const l = h('span', { class: 'logo' }); l.innerHTML = window.APP_LOGO || '◆'; return l; })(), h('div', {}, h('h1', {}, window.APP_NAME || 'Pocket Arcade'), h('small', {}, window.APP_TAGLINE || 'Offline games · no wifi needed'))),
        (() => { const b = h('button', { class: 'icon-btn', 'aria-label': 'Settings', onclick: openSettings }); b.innerHTML = I.svg('gear'); return b; })()),
      (() => { const items = window.HUB_HOOKS ? window.HUB_HOOKS(store) : []; if (!items.length) return null;
        return h('div', { class: 'today' }, h('div', { class: 'today-h' }, 'Today'), ...items.map(it => h('button', { class: 'today-item', onclick: (e) => { sfx.select(); go(it.id, e.currentTarget); } }, (() => { const ic = h('span', { class: 'ti-ic', style: { background: games[it.id]?.colors[0] } }); if (it.icon === 'flame') ic.innerHTML = I.svg('flame', 28); else if (window.TILE_ICONS?.[it.id]) ic.innerHTML = window.TILE_ICONS[it.id].replace(/width="54" height="54"/, 'width="30" height="30"'); return ic; })(), h('span', {}, h('b', {}, it.title), h('small', {}, it.sub)), (() => { const g = h('span', { class: 'ti-go' }); g.innerHTML = I.svg('right', 22); return g; })()))); })(),
      h('div', { class: 'grid' }, ...order.filter(id => !games[id].hidden).map((id, i) => {
        const g = games[id]; const st = store.get('stats:' + id, null);
        return h('button', { class: 'tile', style: { '--c1': g.colors[0], '--c2': g.colors[1], animationDelay: i * 35 + 'ms' }, onclick: (e) => { sfx.select(); haptic(8); go(id, e.currentTarget); } },
          (() => { const d = h('div', { class: 'tile-icon' }); if (window.TILE_ICONS?.[id]) d.innerHTML = window.TILE_ICONS[id]; else d.textContent = g.icon; return d; })(),
          h('div', { class: 'tile-name' }, g.name),
          h('div', { class: 'tile-sub' }, st && st.best != null ? `Best: ${st.best}` : g.tagline || ''));
      })),
    );
    if (location.hash) history.replaceState(null, '', location.pathname);
  }
  function go(id, fromEl) { location.hash = id; if (fromEl) { const r = fromEl.getBoundingClientRect(); document.documentElement.style.setProperty('--ox', (r.left + r.width / 2) + 'px'); document.documentElement.style.setProperty('--oy', (r.top + r.height / 2) + 'px'); } }

  // Per-game notes shown under the difficulty switch on the start card (one plain line each)
  const NOTES = window.DIFF_NOTES || {};
  function open(id) {
    const g = games[id]; if (!g) return home();
    if (ONE && window.ONE_NAME) g.name = window.ONE_NAME;
    destroyCurrent();
    setMusic(window.MUSIC?.[g.music || 'hub']);
    const app = $('#app'); app.innerHTML = '';
    // In play: no title banner and no difficulty switch. Only a pause button and the game's own tools (undo, hint).
    const actions = h('div', { class: 'hud-actions' });
    const pauseBtn = h('button', { class: 'icon-btn hud-pause', 'aria-label': 'Pause', onclick: () => { sfx.tap(); pauseMenu(); } }); pauseBtn.innerHTML = I.svg('pause');
    const top = h('header', { class: 'hud-top' }, pauseBtn, actions);
    const stage = h('main', { class: 'stage game-' + id });
    const screen = h('div', { class: 'screen enter', style: { '--c1': g.colors[0], '--c2': g.colors[1] } }, top, stage);
    app.append(screen);
    const groups = []; let helpText = '';
    const GLYPH = { '↻': 'restart', '↶': 'undo', '↺': 'clear', '💡': 'hint', '🎨': 'skins', '⏸': 'pause' };
    const api = {
      id, store, sfx, haptic, music, modal, toast, confetti, h, ads, settings,
      action(label, fn, title) { const name = GLYPH[label] || label; const b = h('button', { class: 'icon-btn', title: title || label, 'aria-label': title || label, onclick: () => { sfx.tap(); fn(); } }); if (I.P[name]) b.innerHTML = I.svg(name); else b.textContent = label; actions.append(b); return b; },
      help(text) { helpText = text; },
      // Difficulty / mode (3 choices max, Hick's law) is picked on the start card before play, and remembered per game.
      diff(labels, onChange, def = 1, key = 'diff', opts = {}) {
        const k = key + ':' + id; let v = store.get(k, def); if (v >= labels.length) v = def;
        const grp = { labels, onChange, k, v, start: v, key, showWhen: opts.showWhen || null, notes: (NOTES[id] || {})[key] || (NOTES._all || {})[key] || null };
        groups.push(grp);
        const marker = document.createComment(key); marker.value = () => grp.v; return marker;
      },
      gameOver: (o) => current === inst ? gameOver({ game: id, ...o }) : new Promise(() => { }), // ignore timers that fire after leaving the game
      menu: () => ONE ? open(ONE) : history.back(),
      save: (s) => store.set('save:' + id, s), load: (d) => store.get('save:' + id, d), clearSave: () => store.set('save:' + id, null),
    };
    const inst = {}; current = inst;
    Object.assign(inst, g.factory(stage, api) || {});
    const howTo = () => modal({ title: 'How to play', body: helpText });
    async function pauseMenu() {
      if (current !== inst || document.querySelector('.start-card')) return;
      inst.pause && inst.pause();
      const r = await new Promise(res => {
        const done = (v) => { wrap.classList.add('out'); setTimeout(() => wrap.remove(), 160); res(v); };
        const opt = (label, v, cls = '') => h('button', { class: 'btn ' + cls, onclick: () => { sfx.tap(); done(v); } }, label);
        const card = h('div', { class: 'modal pause' }, h('p', { class: 'pause-sub' }, g.name), h('h2', {}, 'Paused'),
          h('div', { class: 'pause-list' }, opt('Resume', 'resume', 'primary'), opt('New game', 'new'), helpText ? opt('How to play', 'help') : null, ONE ? opt(settings.sound ? 'Sound: on' : 'Sound: off', 'sound', 'ghost') : opt('Quit to arcade', 'quit', 'ghost')));
        const wrap = h('div', { class: 'modal-wrap', onclick: (e) => { if (e.target === wrap) done('resume'); } }, card);
        document.body.append(wrap); sfx.open();
      });
      if (r === 'sound') { settings.sound = !settings.sound; saveSettings(); return pauseMenu(); }
      if (r === 'new') return open(id);
      if (r === 'quit') return history.length > 1 ? history.back() : home();
      if (r === 'help') await howTo();
      if (current === inst) inst.resume && inst.resume();
    }
    // ---------- start card: choose difficulty, then play ----------
    inst.pause && inst.pause();
    const st = store.get('stats:' + id, null);
    const art = h('div', { class: 'sc-art' }); art.innerHTML = window.TILE_ICONS?.[id]?.replace(/width="54" height="54"/, 'width="92" height="92"') || '';
    const facts = h('div', { class: 'sc-facts' });
    if (st && st.played) {
      if (st.best != null) facts.append(h('span', {}, 'Best ', h('b', {}, String(st.best))));
      facts.append(h('span', {}, 'Played ', h('b', {}, String(st.played))));
      if (st.won != null) facts.append(h('span', {}, 'Won ', h('b', {}, Math.round(st.won / st.played * 100) + '%')));
    } else facts.append(h('span', {}, g.tagline || ''));
    const switches = groups.map(grp => {
      const note = h('p', { class: 'sc-note' }, grp.notes ? grp.notes[grp.v] || '' : '');
      const sw = h('div', { class: 'sc-switch', role: 'radiogroup', style: { '--n': grp.labels.length } }, ...grp.labels.map((l, i) => h('button', {
        role: 'radio', 'aria-checked': String(i === grp.v), class: i === grp.v ? 'on' : '', onclick: () => {
          if (i === grp.v) return; grp.v = i; store.set(grp.k, i); sfx.toggle(); haptic(6);
          sw.querySelectorAll('button').forEach((b, j) => { b.classList.toggle('on', j === i); b.setAttribute('aria-checked', String(j === i)); });
          note.textContent = grp.notes ? grp.notes[i] || '' : '';
        }
      }, l)));
      grp.el = h('div', { class: 'sc-group' }, sw, grp.notes ? note : null);
      return grp.el;
    });
    // conditional groups (e.g. CPU level only when "vs CPU" is picked)
    const syncVis = () => groups.forEach(grp => { if (!grp.showWhen) return; const dep = groups.find(x => x.key === grp.showWhen.key); grp.el.style.display = dep && dep.v === grp.showWhen.value ? '' : 'none'; });
    switches.forEach(el => el.addEventListener('click', () => setTimeout(syncVis)));
    const back = h('button', { class: 'icon-btn sc-back', 'aria-label': 'Back to arcade', onclick: () => { sfx.tap(); if (ONE) location.href = window.ONE_BACK; else history.length > 1 ? history.back() : home(); } }); back.innerHTML = I.svg('back');
    const playBtn = h('button', {
      class: 'btn primary sc-play', onclick: () => {
        sfx.confirm(); haptic(12);
        groups.forEach(grp => { if (grp.v !== grp.start) { grp.start = grp.v; try { grp.onChange(grp.v); } catch (e) { console.error(e); } } });
        sheet.classList.add('out'); setTimeout(() => sheet.remove(), 200);
        if (current === inst) inst.resume && inst.resume();
      }
    }); playBtn.append(I.n('play', 22), 'Play');
    const how = helpText ? h('button', { class: 'linkbtn sc-how', onclick: () => { sfx.tap(); howTo(); } }, 'How to play') : null;
    const sheet = h('section', { class: 'start-card', 'aria-label': g.name },
      h('div', { class: 'sc-top' }, ONE && window.top !== window.self ? null : back),
      h('div', { class: 'sc-body' },
        h('div', { class: 'sc-cart' }, h('i', { class: 'sc-band' }), art),
        h('h1', { class: 'sc-title' }, g.name), facts, ...switches),
      h('div', { class: 'sc-foot' }, playBtn, how));
    screen.append(sheet); syncVis();
  }
  function destroyCurrent() { if (current && current.destroy) try { current.destroy(); } catch (e) { console.error(e); } current = null; }

  let musicSrc = null;
  const currentMusic = () => musicSrc;
  function setMusic(src) { musicSrc = src; music.play(src); }
  function route() { if (ONE) return open(ONE); const id = location.hash.slice(1); id ? open(id) : home(); }

  function openSettings() {
    const row = (label, key) => h('label', { class: 'set-row' }, h('span', {}, label), h('input', { type: 'checkbox', checked: settings[key] ? '' : false, onchange: (e) => { settings[key] = e.target.checked; saveSettings(); sfx.toggle(); if (key === 'music') settings.music ? music.play(currentMusic()) : music.stop(); } }));
    modal({
      title: 'Settings', body: h('div', {}, row('Sound effects', 'sound'), row('Music', 'music'), row('Vibration', 'haptics'),
        h('button', { class: 'btn ghost', style: { marginTop: '12px', width: '100%' }, onclick: async () => { if (await modal({ title: 'Reset all stats?', body: 'This clears scores and saved games.', buttons: [{ label: 'Cancel', value: false }, { label: 'Reset', value: true, cls: 'danger' }] })) { Object.keys(localStorage).filter(k => k.startsWith(PREFIX) && !k.endsWith('settings')).forEach(k => localStorage.removeItem(k)); toast('Stats cleared'); home(); } } }, 'Reset stats'),
        h('p', { class: 'muted', style: { marginTop: '14px', fontSize: '12px' } }, 'All games work offline. Progress is saved on this device only.')),
      buttons: [{ label: 'Done' }]
    });
  }

  window.App = { ids: order, music, register, store, sfx, haptic, modal, toast, confetti, h, ads, route, home, settings };
  if (!ONE) window.addEventListener('hashchange', route);
  window.addEventListener('DOMContentLoaded', () => { route(); ads.init(); });
  // unlock audio on first interaction (mobile autoplay policy)
  window.addEventListener('pointerdown', () => { try { ac().resume(); loadSamples(); music.play(currentMusic()); } catch { } }, { once: true });
  loadSamples();
  if (!ONE && 'serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => { });
})();

/* Shared utilities for games */
window.U = {
  rand: (n) => Math.floor(Math.random() * n),
  shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; },
  // seeded RNG (mulberry32) for daily puzzles
  seeded(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; },
  dayNumber() { const d = new Date(); return Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(2026, 0, 1)) / 864e5); },
  fmtTime(s) { s = Math.floor(s); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; },
  // fit a canvas to its parent with DPR scaling; returns {canvas, g, w, h, resize()}
  canvas(parent, onResize) {
    const c = document.createElement('canvas'); c.className = 'game-canvas'; parent.append(c);
    const g = c.getContext('2d');
    const o = { canvas: c, g, w: 0, h: 0 };
    o.resize = () => { const r = { width: parent.clientWidth, height: parent.clientHeight }; /* layout size, ignores CSS transforms */ const dpr = Math.min(devicePixelRatio || 1, 3); o.w = r.width; o.h = r.height; c.width = r.width * dpr; c.height = r.height * dpr; c.style.width = r.width + 'px'; c.style.height = r.height + 'px'; g.setTransform(dpr, 0, 0, dpr, 0, 0); onResize && onResize(o); };
    const ro = new ResizeObserver(() => o.resize()); ro.observe(parent); /* first resize fires from the observer */
    o.destroy = () => ro.disconnect();
    return o;
  },
};

/* Playing cards: shared deck + DOM card renderer */
window.Cards = {
  SUITS: ['♠', '♥', '♦', '♣'],
  RANKS: ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'],
  deck(n = 1) { const d = []; for (let k = 0; k < n; k++) for (let s = 0; s < 4; s++) for (let r = 0; r < 13; r++) d.push({ s, r, id: `${k}-${s}-${r}` }); return U.shuffle(d); },
  red: (c) => c.s === 1 || c.s === 2,
  label: (c) => Cards.RANKS[c.r] + Cards.SUITS[c.s],
  el(c, faceUp = true) {
    const e = document.createElement('div');
    e.className = 'card' + (faceUp ? '' : ' back') + (faceUp && Cards.red(c) ? ' red' : '');
    if (faceUp) {
      const R = Cards.RANKS[c.r], S = Cards.SUITS[c.s];
      const face = c.r >= 10 ? `<div class="card-face">${['J', 'Q', 'K'][c.r - 10]}<i>${S}</i></div>` : c.r === 0 ? `<div class="card-ace">${S}</div>` : `<div class="card-pip">${S}</div>`;
      e.innerHTML = `<div class="ci tl"><b>${R}</b><i>${S}</i></div>${face}<div class="ci br"><b>${R}</b><i>${S}</i></div>`;
    }
    e.dataset.id = c.id;
    return e;
  },
};
