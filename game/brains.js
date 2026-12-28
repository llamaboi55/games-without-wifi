/* The thinking behind the games: exact video poker holds, blackjack basic strategy, mine fields that never need a guess, checkers and dominoes.
   No page code here, so the tests and the site builder use the same file as the games. */
(function (root) {
  // ---------- video poker: exact value of all 32 holds ----------
  // Every possible draw is counted once. Cards are { r: 0 (ace) to 12 (king), s: 0 to 3 }. Pay table: name -> credits per credit bet.
  const HANDS = ['Royal Flush', 'Straight Flush', 'Four of a Kind', 'Full House', 'Flush', 'Straight', 'Three of a Kind', 'Two Pair', 'Jacks or Better'];
  const STRAIGHTS = new Set(); for (let r = 0; r <= 8; r++) STRAIGHTS.add(31 << r); const BROADWAY = (15 << 9) | 1; STRAIGHTS.add(BROADWAY);
  // which hand (index in HANDS, or -1) five cards make; ranks and suits come as plain numbers to keep the big loops fast
  function rank5(a, b, c, d, e, flush) {
    const m = (1 << a) | (1 << b) | (1 << c) | (1 << d) | (1 << e); let n = m, k = 0; while (n) { n &= n - 1; k++; }
    if (k === 5) { const st = STRAIGHTS.has(m); return st ? (flush ? (m === BROADWAY ? 0 : 1) : 5) : flush ? 4 : -1; }
    const same = (a === b) + (a === c) + (a === d) + (a === e) + (b === c) + (b === d) + (b === e) + (c === d) + (c === e) + (d === e);   // matching pairs of cards: 1 pair, 2 two pair, 3 trips, 4 full house, 6 quads
    if (same === 6) return 2; if (same === 4) return 3; if (same === 3) return 6; if (same === 2) return 7;
    const p = a === b || a === c || a === d || a === e ? a : b === c || b === d || b === e ? b : c === d || c === e ? c : d; return p === 0 || p >= 10 ? 8 : -1;
  }
  // masks: only these of the 32 holds, so a game can work through them in small slices without freezing
  function holds(cards, pay, masks) {
    const val = HANDS.map(n => pay[n]), rest = []; for (let s = 0; s < 4; s++) for (let r = 0; r < 13; r++) if (!cards.some(c => c.r === r && c.s === s)) rest.push([r, s]);
    const R = rest.map(x => x[0]), S = rest.map(x => x[1]), N = rest.length, out = [];
    for (const m of masks || Array.from({ length: 32 }, (_, i) => i)) {
      const k = cards.filter((_, i) => m >> i & 1), r = k.map(c => c.r), need = 5 - k.length, suit = k.length ? k[0].s : -1, one = k.every(c => c.s === suit); let sum = 0, cnt = 0;
      const add = (i) => { if (i >= 0) sum += val[i]; cnt++; };
      if (need === 0) add(rank5(r[0], r[1], r[2], r[3], r[4], one));
      else if (need === 1) for (let a = 0; a < N; a++) add(rank5(r[0], r[1], r[2], r[3], R[a], one && S[a] === suit));
      else if (need === 2) for (let a = 0; a < N; a++) for (let b = a + 1; b < N; b++) add(rank5(r[0], r[1], r[2], R[a], R[b], one && S[a] === suit && S[b] === suit));
      else if (need === 3) for (let a = 0; a < N; a++) for (let b = a + 1; b < N; b++) { const f = one && S[a] === suit && S[b] === suit; for (let c = b + 1; c < N; c++) add(rank5(r[0], r[1], R[a], R[b], R[c], f && S[c] === suit)); }
      else if (need === 4) for (let a = 0; a < N; a++) for (let b = a + 1; b < N; b++) for (let c = b + 1; c < N; c++) { const f = S[a] === suit && S[b] === suit && S[c] === suit; for (let d = c + 1; d < N; d++) { const i = rank5(r[0], R[a], R[b], R[c], R[d], f && S[d] === suit); if (i >= 0) sum += val[i]; cnt++; } }
      else for (let a = 0; a < N; a++) for (let b = a + 1; b < N; b++) for (let c = b + 1; c < N; c++) { const f = S[a] === S[b] && S[b] === S[c]; for (let d = c + 1; d < N; d++) for (let e = d + 1; e < N; e++) { const i = rank5(R[a], R[b], R[c], R[d], R[e], f && S[d] === S[a] && S[e] === S[a]); if (i >= 0) sum += val[i]; cnt++; } }
      out.push({ held: [0, 1, 2, 3, 4].map(i => !!(m >> i & 1)), ev: sum / cnt, count: cnt });
    }
    return out;
  }
  const bestHold = (cards, pay) => holds(cards, pay).reduce((a, b) => b.ev > a.ev + 1e-12 ? b : a);

  // ---------- blackjack: basic strategy, 4 to 8 decks, dealer stands on all 17s, double after split allowed ----------
  function advise(cards, up, canD, canP) {
    const v10 = (c) => Math.min(10, c.r + 1), d = up.r === 0 ? 11 : v10(up), r = cards.map(v10); let t = 0, aces = 0; cards.forEach(c => { if (c.r === 0) { aces++; t += 11; } else t += v10(c); }); while (t > 21 && aces) { t -= 10; aces--; }
    const dbl = (cond, alt) => cond && canD ? 'Double' : alt;
    if (canP && r[0] === r[1]) {
      const p = cards[0].r === 0 ? 11 : r[0];
      if (p === 11 || p === 8) return 'Split'; if (p === 9 && ![7, 10, 11].includes(d)) return 'Split'; if ((p === 7 || p === 2 || p === 3) && d <= 7) return 'Split'; if (p === 6 && d <= 6) return 'Split'; if (p === 4 && (d === 5 || d === 6)) return 'Split';
    }
    if (aces) {
      if (t >= 19) return 'Stand'; if (t === 18) return d >= 3 && d <= 6 ? dbl(true, 'Stand') : d <= 8 ? 'Stand' : 'Hit';
      if (t === 17) return dbl(d >= 3 && d <= 6, 'Hit'); if (t >= 15) return dbl(d >= 4 && d <= 6, 'Hit'); return dbl(t >= 13 && d >= 5 && d <= 6, 'Hit');
    }
    if (t >= 17) return 'Stand'; if (t >= 13) return d <= 6 ? 'Stand' : 'Hit'; if (t === 12) return d >= 4 && d <= 6 ? 'Stand' : 'Hit';
    if (t === 11) return dbl(d !== 11, 'Hit'); if (t === 10) return dbl(d <= 9, 'Hit'); if (t === 9) return dbl(d >= 3 && d <= 6, 'Hit'); return 'Hit';
  }

  // ---------- mines: can this field be cleared by thinking alone, starting from one square? ----------
  function neighbors(W, H) { return Array.from({ length: W * H }, (_, i) => { const x = i % W, y = (i - x) / W, o = []; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && x + dx >= 0 && x + dx < W && y + dy >= 0 && y + dy < H) o.push(i + dx + dy * W); return o; }); }
  // open[i] true, mark[i] true = proven mine. Returns how many squares the solver opened.
  function solve(W, H, mine, start, NB) {
    const n = W * H, num = mine.map((m, i) => m ? -1 : NB[i].reduce((s, j) => s + (mine[j] ? 1 : 0), 0)), open = new Uint8Array(n), mark = new Uint8Array(n); let left = 0, opened = 0; for (const m of mine) if (m) left++; const total = left;
    const dig = (i) => { const q = [i]; while (q.length) { const c = q.pop(); if (open[c]) continue; if (mine[c]) throw new Error('solver opened a mine'); open[c] = 1; opened++; if (num[c] === 0) for (const j of NB[c]) if (!open[j]) q.push(j); } };
    const flag = (i) => { if (!mark[i]) { mark[i] = 1; left--; } };
    dig(start);
    for (; ;) {
      if (opened === n - total) return { ok: true, opened };
      // what each open number still says: a set of covered squares and how many mines are in it
      const rules = [], seen = new Set(); let moved = false;
      for (let i = 0; i < n; i++) if (open[i] && num[i] > 0) {
        const u = []; let m = num[i]; for (const j of NB[i]) if (mark[j]) m--; else if (!open[j]) u.push(j); if (!u.length) continue;
        if (m === 0) { u.forEach(dig); moved = true; } else if (m === u.length) { u.forEach(flag); moved = true; } else { const k = u.join(); if (!seen.has(k)) { seen.add(k); rules.push([u, m]); } }
      }
      if (moved) continue;
      // two numbers together: what one sees and the other does not
      const by = new Map(); rules.forEach((r, x) => r[0].forEach(j => { if (!by.has(j)) by.set(j, []); by.get(j).push(x); }));
      for (let x = 0; x < rules.length && !moved; x++) {
        const A = new Set(rules[x][0]), near = new Set(rules[x][0].flatMap(j => by.get(j)));
        for (const y of near) if (y !== x) { const [bu, bm] = rules[y], extra = bu.filter(j => !A.has(j)), shared = bu.length - extra.length, only = rules[x][0].length - shared, am = rules[x][1];
          if (extra.length && bm - Math.min(am, shared) === extra.length) { extra.forEach(flag); moved = true; }
          if (only === 0 && bm === am && extra.length) { extra.forEach(dig); moved = true; }
          if (moved) break; }
      }
      if (moved) continue;
      // the last squares: try every way the remaining mines can lie, and keep what is always true
      const cov = []; for (let i = 0; i < n; i++) if (!open[i] && !mark[i]) cov.push(i);
      if (left === 0) { cov.forEach(dig); continue; }
      if (cov.length <= 16) {
        const at = new Map(cov.map((c, i) => [c, i])), R = rules.map(([u, m]) => [u.reduce((b, j) => b | (1 << at.get(j)), 0), m]), pop = (v) => { let k = 0; while (v) { v &= v - 1; k++; } return k; }; let any = 0, all = -1, ways = 0;
        for (let v = 0; v < 1 << cov.length; v++) if (pop(v) === left && R.every(([b, m]) => pop(v & b) === m)) { any |= v; all &= v; ways++; }
        cov.forEach((c, i) => { if (!(any >> i & 1)) { dig(c); moved = true; } else if (all >> i & 1) { flag(c); moved = true; } });
      }
      if (!moved) return { ok: false, opened };
    }
  }
  // a field of M mines that thinking alone can clear from `start`; the squares around the start are always empty
  function fairField(W, H, M, start, rnd = Math.random, ms = 2500) {
    const NB = neighbors(W, H), safe = new Set([start, ...NB[start]]), pool = []; for (let i = 0; i < W * H; i++) if (!safe.has(i)) pool.push(i); const t0 = Date.now(); let tries = 0, mine;
    do { tries++; for (let i = pool.length - 1; i > pool.length - 1 - M; i--) { const j = Math.floor(rnd() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; } mine = new Array(W * H).fill(false); for (let i = 0; i < M; i++) mine[pool[pool.length - 1 - i]] = true; if (solve(W, H, mine, start, NB).ok) return { mine, tries, fair: true }; } while (Date.now() - t0 < ms);
    return { mine, tries, fair: false };
  }

  // ---------- checkers, US rules: jumps are forced, a man that is crowned stops ----------
  // Board: 64 numbers, row by row. 1 man and 2 king move first and start at the bottom; -1 and -2 are the other side.
  const checkersStart = () => { const b = new Array(64).fill(0); for (let i = 0; i < 64; i++) { const r = i >> 3; if ((r + i) & 1) b[i] = r < 3 ? -1 : r > 4 ? 1 : 0; } return b; };
  // every legal move: { path: squares touched, caps: squares taken, board: after the move }
  function checkersMoves(b, side) {
    const out = [], dirs = (v) => v === side * 2 ? [-1, 1] : [-side], last = side > 0 ? 0 : 7;
    const jump = (bd, at, path, caps) => { const v = bd[at], r = at >> 3, c = at & 7; let more = false;
      for (const dr of dirs(v)) for (const dc of [-1, 1]) { const r2 = r + 2 * dr, c2 = c + 2 * dc; if (r2 < 0 || r2 > 7 || c2 < 0 || c2 > 7) continue; const mid = (r + dr) * 8 + c + dc, to = r2 * 8 + c2; if (bd[mid] * side >= 0 || bd[to]) continue;
        more = true; const n = bd.slice(); n[at] = 0; n[mid] = 0; const crown = v === side && r2 === last; n[to] = crown ? side * 2 : v; if (crown) out.push({ path: [...path, to], caps: [...caps, mid], board: n }); else jump(n, to, [...path, to], [...caps, mid]); }
      if (!more && caps.length) out.push({ path, caps, board: bd }); };
    for (let i = 0; i < 64; i++) if (b[i] * side > 0) jump(b, i, [i], []);
    if (out.length) return out;
    for (let i = 0; i < 64; i++) if (b[i] * side > 0) { const v = b[i], r = i >> 3, c = i & 7; for (const dr of dirs(v)) for (const dc of [-1, 1]) { const r1 = r + dr, c1 = c + dc, to = r1 * 8 + c1; if (r1 < 0 || r1 > 7 || c1 < 0 || c1 > 7 || b[to]) continue; const n = b.slice(); n[i] = 0; n[to] = v === side && r1 === last ? side * 2 : v; out.push({ path: [i, to], caps: [], board: n }); } }
    return out;
  }
  // how good a board is for the side that starts at the bottom, in hundredths of a man
  function checkersValue(b) { let v = 0, men = 0; for (let i = 0; i < 64; i++) { const x = b[i]; if (!x) continue; const s = x > 0 ? 1 : -1, r = i >> 3, c = i & 7; men += s; v += s * (x === s ? 100 + 3 * (s > 0 ? 7 - r : r) + (r === (s > 0 ? 7 : 0) ? 8 : 0) : 165) + (r > 1 && r < 6 && c > 1 && c < 6 ? s * 4 : 0); } return v + men * 6; }
  // looks ahead step by step until the time is up; never stops in the middle of a series of jumps
  function checkersPick(b, side, { depth = 20, ms = 300, rnd = Math.random, seen = null } = {}) {
    const t0 = Date.now(); let moves = checkersMoves(b, side), best = null, reached = 0; if (!moves.length) return null; if (moves.length === 1) return { ...moves[0], depth: 0 };
    const LATE = {}, look = (bd, sd, d, a, z, ply) => { if ((++nodes & 255) === 0 && Date.now() - t0 > ms && reached) throw LATE; const ms2 = checkersMoves(bd, sd); if (!ms2.length) return -10000 + ply; if (d <= 0 && !ms2[0].caps.length) return sd * checkersValue(bd); if (ms2.length > 1) ms2.sort((x, y) => y.caps.length - x.caps.length);
      for (const m of ms2) { const v = -look(m.board, -sd, d - 1, -z, -a, ply + 1); if (v > a) a = v; if (a >= z) break; } return a; }; let nodes = 0;
    moves = moves.map(m => ({ m, v: 0, r: rnd() }));
    try { for (let d = 1; d <= depth; d++) { let a = -Infinity; const got = [];
      for (const x of moves) { const v = seen && seen(x.m.board) ? 0 : -look(x.m.board, -side, d - 1, -Infinity, -a + 1, 1); got.push(v);   // a board that came up before is worth a draw
        if (v > a) a = v; }
      moves.forEach((x, i) => { x.v = got[i]; }); moves.sort((x, y) => y.v - x.v || x.r - y.r); best = moves[0].m; reached = d; if (Math.abs(moves[0].v) > 9000 || Date.now() - t0 > ms) break; } } catch (e) { if (e !== LATE) throw e; }
    return { ...best, depth: reached };
  }

  // ---------- dominoes: which tile to play. It only gets what a player at the table can see ----------
  // hand: its own tiles; table: tiles played; ends: [left, right] or null; other: how many tiles you hold; cannot: numbers you surely do not have
  const domFits = (t, ends) => !ends ? ['L'] : [...(t[0] === ends[0] || t[1] === ends[0] ? ['L'] : []), ...(ends[0] !== ends[1] && (t[0] === ends[1] || t[1] === ends[1]) ? ['R'] : [])];
  const domAfter = (t, side, ends) => { if (!ends) return [t[0], t[1]]; const e = side === 'L' ? ends[0] : ends[1], n = t[0] === e ? t[1] : t[0]; return side === 'L' ? [n, ends[1]] : [ends[0], n]; };
  const domHeavy = (o) => o.t[0] + o.t[1] + (o.t[0] === o.t[1] ? 6 : 0);
  const domDots = (h) => h.reduce((s, t) => s + t[0] + t[1], 0);
  function dominoPick({ hand, table, ends, other, cannot = [], level = 1, rnd = Math.random, tries = 160 }) {
    const opts = []; hand.forEach((t, i) => domFits(t, ends).forEach(side => opts.push({ i, side, t }))); if (!opts.length) return null; if (opts.length === 1) return opts[0];
    const any = (a) => a[Math.floor(rnd() * a.length)], most = (a) => { const m = Math.max(...a.map(domHeavy)); return any(a.filter(o => domHeavy(o) === m)); };
    if (level === 0) return any(opts); if (level === 1) return most(opts);
    // Hard: deals the tiles it cannot see in many ways that fit what you could not play, and plays each choice to the end
    const key = (t) => Math.min(t[0], t[1]) * 7 + Math.max(t[0], t[1]), gone = new Set([...hand, ...table].map(key)), rest = []; for (let a = 0; a < 7; a++) for (let b = a; b < 7; b++) if (!gone.has(a * 7 + b)) rest.push([a, b]);
    const mix = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }, sum = opts.map(() => 0);
    for (let n = 0; n < tries; n++) { const all = mix(rest.slice()), ok = all.filter(t => !cannot.includes(t[0]) && !cannot.includes(t[1])), no = all.filter(t => cannot.includes(t[0]) || cannot.includes(t[1])), you = [...ok, ...no].slice(0, other), pool = mix([...ok, ...no].slice(other));
      opts.forEach((o, k) => { const H = [hand.filter((_, i) => i !== o.i), you.slice()], P = pool.slice(); let e = domAfter(o.t, o.side, ends), who = 1, pass = 0; if (!H[0].length) { sum[k] += domDots(H[1]); return; }
        for (;;) { let c = []; H[who].forEach((t, i) => domFits(t, e).forEach(side => c.push({ i, side, t }))); while (!c.length && P.length) { const t = P.pop(); H[who].push(t); domFits(t, e).forEach(side => c.push({ i: H[who].length - 1, side, t })); }
          if (!c.length) { if (++pass > 1) { const a = domDots(H[0]), b = domDots(H[1]); sum[k] += a < b ? b : b < a ? -a : 0; return; } } else { pass = 0; const m = most(c); H[who].splice(m.i, 1); e = domAfter(m.t, m.side, e); if (!H[who].length) { sum[k] += who ? -domDots(H[0]) : domDots(H[1]); return; } }
          who ^= 1; } }); }
    return opts[sum.indexOf(Math.max(...sum))];
  }

  const api = { HANDS, rank5, holds, bestHold, advise, neighbors, solve, fairField, checkersStart, checkersMoves, checkersValue, checkersPick, domFits, domAfter, dominoPick };
  if (typeof module !== 'undefined') module.exports = api; else root.BRAINS = api;
})(typeof window !== 'undefined' ? window : globalThis);
