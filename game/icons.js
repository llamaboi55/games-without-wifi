/* Icon set: replaces every emoji (emoji render differently on every phone and read as "AI made this").
   UI glyphs use currentColor; game symbols are flat two-tone "vinyl stickers" with a dark outline (BRANDS.md).
   I.svg(name, size) -> markup string, I.n(name, size) -> DOM node. */
(function () {
  const K = '#0b0a12'; // outline ink
  const ui = (d, extra = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}${extra}</svg>`;
  const st = (inner) => `<svg viewBox="0 0 48 48" aria-hidden="true" stroke="${K}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">${inner}</svg>`;
  const P = {
    // ---- UI ----
    back: ui('<path d="M15 5l-7 7 7 7"/>'),
    pause: ui('<path d="M8 5v14M16 5v14" stroke-width="3.4"/>'),
    play: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l12.5-7.5z" fill="currentColor"/></svg>`,
    help: ui('<path d="M9.2 9a3 3 0 1 1 4.3 2.7c-1 .5-1.5 1.2-1.5 2.3"/><circle cx="12" cy="18" r=".6" fill="currentColor"/>'),
    gear: ui('<circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v2.6M12 18.6v2.6M21.2 12h-2.6M5.4 12H2.8M18.5 5.5l-1.8 1.8M7.3 16.7l-1.8 1.8M18.5 18.5l-1.8-1.8M7.3 7.3L5.5 5.5"/>'),
    restart: ui('<path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20 4v5h-5"/>'),
    undo: ui('<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>'),
    clear: ui('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>'),
    hint: ui('<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.7.6 1.1 1.4 1.1 2.2h5c0-.8.4-1.6 1.1-2.2A6 6 0 0 0 12 3z"/>'),
    skins: ui('<path d="M12 3a9 9 0 1 0 0 18c1.2 0 1.8-.9 1.4-2-.5-1.3.3-2.5 1.7-2.5H18a3 3 0 0 0 3-3A9 9 0 0 0 12 3z"/><circle cx="7.5" cy="11" r="1" fill="currentColor"/><circle cx="10.5" cy="7" r="1" fill="currentColor"/><circle cx="15" cy="7.5" r="1" fill="currentColor"/>'),
    close: ui('<path d="M6 6l12 12M18 6L6 18"/>'),
    home: ui('<path d="M4 11l8-7 8 7M6 9.5V20h12V9.5"/>'),
    left: ui('<path d="M15 5l-7 7 7 7"/>'), right: ui('<path d="M9 5l7 7-7 7"/>'), down: ui('<path d="M5 9l7 7 7-7"/>'),
    rotL: ui('<path d="M4 12a8 8 0 1 0 2.6-5.9"/><path d="M4 4v5h5"/>'), rotR: ui('<path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20 4v5h-5"/>'),
    slam: ui('<path d="M12 3v12M6 10l6 6 6-6M5 21h14"/>'),
    enter: ui('<path d="M20 5v6a3 3 0 0 1-3 3H5"/><path d="M9 10l-4 4 4 4"/>'),
    backspace: ui('<path d="M9 5h11v14H9l-6-7z"/><path d="M12.5 9.5l5 5M17.5 9.5l-5 5"/>'),
    timer: ui('<circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4l2.5 2M9.5 2.5h5"/>'),
    bolt: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13.5 2L5 13.5h6L9.5 22 19 9.5h-6z" fill="currentColor"/></svg>`,
    stock: ui('<path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20 4v5h-5"/>'),
    // ---- stickers (fixed colors) ----
    coin: st(`<circle cx="24" cy="24" r="19" fill="#ffc43d"/><circle cx="24" cy="24" r="12.5" fill="#ffd97a"/><path d="M24 16v16M20 20h6a3 3 0 0 1 0 6h-4" stroke-width="2.6" fill="none"/>`),
    gift: st(`<rect x="7" y="19" width="34" height="23" fill="#ef476f"/><rect x="5" y="13" width="38" height="8" fill="#ff7096"/><path d="M24 13v29" stroke-width="3"/><path d="M24 13c-5-9-14-5-9 0zM24 13c5-9 14-5 9 0z" fill="#ffd166"/>`),
    trophy: st(`<path d="M14 6h20v11a10 10 0 0 1-20 0z" fill="#ffc43d"/><path d="M14 10H7c0 7 3 10 8 10M34 10h7c0 7-3 10-8 10" fill="none"/><path d="M21 27h6v7h-6z" fill="#e8a317"/><rect x="14" y="34" width="20" height="7" fill="#ffd97a"/>`),
    burst: st(`<path d="M24 3l5 11 11-5-5 11 11 5-11 4 5 11-11-5-5 11-4-11-11 5 5-11L3 24l11-4-5-11 11 5z" fill="#ef476f"/><path d="M24 15l3 6 6 1-5 4 2 6-6-3-6 3 2-6-5-4 6-1z" fill="#ffd166"/>`),
    star: st(`<path d="M24 4l6 13 14 1.5-10.5 9.5 3 14L24 35l-12.5 7 3-14L4 18.5 18 17z" fill="#ffd166"/>`),
    flame: st(`<path d="M24 4c3 8 12 12 12 24a12 12 0 0 1-24 0c0-6 3-9 5-12 1 4 3 6 5 6-2-6 0-13 2-18z" fill="#ff8a1f"/><path d="M24 26c2 3 6 5 6 10a6 6 0 0 1-12 0c0-3 2-5 3-7 1 2 2 2 3 2z" fill="#ffd166" stroke-width="2.4"/>`),
    calendar: st(`<rect x="6" y="9" width="36" height="33" rx="3" fill="#fff"/><path d="M6 18h36" /><rect x="6" y="9" width="36" height="9" fill="#ef476f"/><path d="M15 5v8M33 5v8"/><path d="M14 26h6M28 26h6M14 34h6M28 34h6" stroke-width="2.6"/>`),
    book: st(`<path d="M6 9c7-2 13-1 18 3v29c-5-4-11-5-18-3z" fill="#4cc9f0"/><path d="M42 9c-7-2-13-1-18 3v29c5-4 11-5 18-3z" fill="#7dd8f5"/>`),
    bomb: st(`<circle cx="21" cy="28" r="14" fill="#6b6886"/><path d="M30 17l5-5" stroke-width="4"/><path d="M35 12c2-4 6-4 8-1" fill="none" stroke="#ff8a1f" stroke-width="3"/><circle cx="16" cy="23" r="3.5" fill="#c9c6dd" stroke="none"/>`),
    flag: st(`<path d="M14 6v37" stroke-width="3.4"/><path d="M14 7h24l-6 8 6 8H14z" fill="#ef476f"/><path d="M8 43h14"/>`),
    pick: st(`<path d="M9 13c9-8 21-8 30 0-9-3-21-3-30 0z" fill="#a8adc2"/><path d="M24 11v32" stroke-width="5"/><path d="M24 11v32" stroke="#c98b4b" stroke-width="2"/>`),
    boom: st(`<path d="M24 3l5 11 11-5-5 11 11 5-11 4 5 11-11-5-5 11-4-11-11 5 5-11L3 24l11-4-5-11 11 5z" fill="#ff8a1f"/><circle cx="24" cy="24" r="7" fill="#ffd166"/>`),
    fish: st(`<path d="M6 24c6-9 20-12 30 0-10 12-24 9-30 0z" fill="#4cc9f0"/><path d="M36 24l8-7v14z" fill="#3a86ff"/><circle cx="15" cy="22" r="2" fill="${K}" stroke="none"/>`),
    cpu: st(`<rect x="9" y="12" width="30" height="26" rx="5" fill="#a8adc2"/><path d="M24 5v7M17 43v-5M31 43v-5"/><circle cx="24" cy="5" r="2.5" fill="#ef476f"/><rect x="15" y="20" width="18" height="8" rx="3" fill="#141320" stroke="none"/><circle cx="19.5" cy="24" r="2" fill="#4cc9f0" stroke="none"/><circle cx="28.5" cy="24" r="2" fill="#4cc9f0" stroke="none"/>`),
    candy: st(`<path d="M15 24l-9-7v14zM33 24l9-7v14z" fill="#ff7096"/><circle cx="24" cy="24" r="10" fill="#ffd166"/><path d="M18 20c4 0 8 8 12 8" fill="none" stroke="#ef476f" stroke-width="3"/>`),
    party: st(`<path d="M8 42l8-24 14 14z" fill="#ffd166"/><path d="M12 30l6 6M14 24l10 10" stroke-width="2.4"/><path d="M30 8v5M38 14h5M34 22l4 3M24 6l2 4" stroke="#ef476f" stroke-width="3"/>`),
    domino: st(`<rect x="12" y="4" width="24" height="40" rx="4" fill="#fff"/><path d="M12 24h24"/><circle cx="24" cy="14" r="2.6" fill="${K}" stroke="none"/><circle cx="18" cy="31" r="2.6" fill="${K}" stroke="none"/><circle cx="30" cy="37" r="2.6" fill="${K}" stroke="none"/>`),
    // slot symbols
    cherry: st(`<path d="M17 30c2-10 6-18 15-24M31 30c-1-9 0-17 1-24" fill="none"/><path d="M32 6c5 1 8 4 9 8-5 0-8-3-9-8z" fill="#06d6a0"/><circle cx="15" cy="34" r="8" fill="#ef233c"/><circle cx="32" cy="34" r="8" fill="#ef233c"/><circle cx="12.5" cy="31" r="2" fill="#fff" stroke="none"/><circle cx="29.5" cy="31" r="2" fill="#fff" stroke="none"/>`),
    lemon: st(`<path d="M7 24c0-9 8-15 17-15s17 6 17 15-8 15-17 15S7 33 7 24z" fill="#ffe14d"/><path d="M5 24l4-2M43 24l-4-2"/><path d="M15 19c3-3 7-4 11-4" stroke="#fff" fill="none" stroke-width="2.6"/>`),
    grapes: st(`<path d="M24 9c0-3 2-5 5-5" fill="none"/><path d="M26 8c5-3 10-1 12 2-5 2-9 1-12-2z" fill="#06d6a0"/>${[[18, 16], [30, 16], [12, 26], [24, 26], [36, 26], [18, 35], [30, 35], [24, 43]].map(([x, y]) => `<circle cx="${x}" cy="${y - 2}" r="6.2" fill="#9b5de5"/>`).join('')}`),
    bell: st(`<path d="M24 5c8 0 13 6 13 14v9l5 7H6l5-7v-9c0-8 5-14 13-14z" fill="#ffc43d"/><circle cx="24" cy="39" r="4.5" fill="#e8a317"/><path d="M17 15c1-3 3-5 6-5" stroke="#fff" fill="none" stroke-width="2.6"/>`),
    gem: st(`<path d="M12 8h24l8 11-20 23L4 19z" fill="#4cc9f0"/><path d="M4 19h40M18 8l-4 11 10 23 10-23-4-11" fill="none" stroke-width="2.4"/><path d="M14 19l4-11h12l4 11z" fill="#9be7fb" stroke-width="2.4"/>`),
    seven: st(`<path d="M9 7h30l-14 34h-10l11-25H9z" fill="#ef233c"/><path d="M13 11h20" stroke="#ff8fa0" stroke-width="2.6"/>`),
  };
  const svg = (name, size) => { const s = P[name] || ''; return size ? s.replace('<svg ', `<svg width="${size}" height="${size}" `) : s; };
  const n = (name, size, cls = 'ic') => { const e = document.createElement('span'); e.className = cls + ' ic-' + name; e.innerHTML = svg(name, size); return e; };
  window.I = { svg, n, P };
})();
