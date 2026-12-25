const COL = ['#ffb13b', '#ff6a5c', '#46e3a2', '#b993ff', '#ff8ccf', '#d9ee56'];
const THEME = [
  { name: 'Frost Caves', a: '#0b1733', b: '#16305a', ice: ['#8fd4f2', '#4d9fcf', '#2b6ea3'], cap: '#f2fbff', rock: '#3a4668', wood: '#c98b4e', dark: '#7c4d28', rope: '#d9b26a', flag: ['#e2574c', '#f2f2f2', '#46b98a'], dust: '#ebf7ff' },
  { name: 'Mushroom Hollow', a: '#0c1c17', b: '#22452f', ice: ['#b9cf86', '#7c9a55', '#4a6640'], cap: '#c8ea7c', rock: '#47503f', wood: '#c79a6b', dark: '#6b4a33', rope: '#7fae5b', flag: ['#e58bff', '#ffd36b', '#7be0c0'], dust: '#d6ff9a' },
  { name: 'Clockwork Foundry', a: '#1d1411', b: '#4a2d1e', ice: ['#eac197', '#bd7c4e', '#7f4a30'], cap: '#ffe3c4', rock: '#544a47', wood: '#d5d0c8', dark: '#87807a', rope: '#b9b2aa', flag: ['#ffcf5a', '#d9d4cc', '#ff8a4a'], dust: '#ffb35c' },
  { name: 'Sunken Harbor', a: '#052231', b: '#0f5a68', ice: ['#f6d8c2', '#dc9c89', '#a26a70'], cap: '#ffeec9', rock: '#3a5f68', wood: '#a9c2ad', dark: '#5a7a72', rope: '#e8dfc4', flag: ['#ff8f7a', '#fff1d0', '#5ad0d6'], dust: '#bff6ff' },
  { name: 'Star Observatory', a: '#0a0922', b: '#2d2160', ice: ['#dccfff', '#8b7ce2', '#4a3e9e'], cap: '#ffd970', rock: '#3d3768', wood: '#f0c65a', dark: '#96722c', rope: '#f0d890', flag: ['#ffd970', '#c9b8ff', '#7fd8ff'], dust: '#fff3c0' }
];
const Draw = (() => {
  let cv, c, S = 32, dpr = 1, cw = 0, ch = 0, bg = null, spr = {}, dark, dc, glow, warm, cool, key = '', parts = [], shake = 0, flakes = [], calm = false;
  const hash = i => { let a = Math.imul(i + 11, 2654435761); a ^= a >>> 13; return ((Math.imul(a, 1597334677) ^ a >>> 9) >>> 0) / 4294967296; };
  const mk = (w, h) => { const k = document.createElement('canvas'); k.width = Math.max(1, Math.ceil(w)); k.height = Math.max(1, Math.ceil(h)); return k; };
  function init(canvas) {
    cv = canvas; c = cv.getContext('2d'); calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    glow = mk(128, 128); const g = glow.getContext('2d'), r = g.createRadialGradient(64, 64, 2, 64, 64, 64);
    r.addColorStop(0, 'rgba(0,0,0,1)'); r.addColorStop(0.45, 'rgba(0,0,0,.6)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128);
    const tint = (a, b) => { const k = mk(128, 128), g = k.getContext('2d'), r = g.createRadialGradient(64, 64, 2, 64, 64, 64); r.addColorStop(0, a); r.addColorStop(1, b); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return k; }; warm = tint('rgba(255,170,80,.8)', 'rgba(255,120,40,0)'); cool = tint('rgba(120,210,255,.8)', 'rgba(60,140,255,0)');
    for (let i = 0; i < 60; i++) flakes.push([Math.random() * W, Math.random() * H, 0.3 + Math.random() * 0.7, Math.random() * 6]);
  }
  function size(w, h) {
    dpr = Math.min(2, window.devicePixelRatio || 1); const s = Math.min(w / W, h / H); cw = Math.floor(s * W); ch = Math.floor(s * H);
    cv.style.width = cw + 'px'; cv.style.height = ch + 'px'; cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr); S = cv.width / W; key = '';
  }
  const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
  function iceTile(g, s, th, v, brit, bi) {
    const G = g.createLinearGradient(0, 0, 0, s); G.addColorStop(0, th.ice[0]); G.addColorStop(0.35, th.ice[1]); G.addColorStop(1, th.ice[2]);
    g.fillStyle = G; g.globalAlpha = brit ? 0.72 : 1; rr(g, s * 0.02, s * 0.02, s * 0.96, s * 0.96, s * 0.1); g.fill(); g.globalAlpha = 1;
    g.fillStyle = 'rgba(255,255,255,.14)'; g.beginPath(); const a = 0.2 + v * 0.13; g.moveTo(s * a, s * 0.3); g.lineTo(s * (a + 0.34), s * 0.24); g.lineTo(s * (a + 0.16), s * 0.94); g.lineTo(s * (a - 0.1), s * 0.94); g.fill();
    g.strokeStyle = 'rgba(8,20,48,.34)'; g.lineWidth = s * 0.035; g.beginPath(); g.moveTo(s * (0.55 + v * 0.08), s * 0.2); g.lineTo(s * (0.45 + v * 0.1), s * 0.6); g.lineTo(s * (0.6 + v * 0.06), s * 0.96); g.stroke();
    g.fillStyle = th.cap;
    if (bi === 0 || bi === 1) { g.beginPath(); g.moveTo(0, s * 0.02); g.lineTo(s, s * 0.02); g.lineTo(s, s * 0.14); for (let k = 4; k >= 0; k--) g.quadraticCurveTo(s * (k * 0.2 + 0.1), s * ((bi ? 0.2 : 0.17) + ((k + v) % 3) * (bi ? 0.1 : 0.05)), s * k * 0.2, s * 0.13); g.fill(); }
    if (bi === 1) { g.fillStyle = 'rgba(40,30,20,.35)'; for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(s * (0.18 + ((k * 37 + v * 23) % 70) / 100), s * (0.5 + ((k * 53 + v * 11) % 40) / 100), s * 0.05, 0, 7); g.fill(); } }
    if (bi === 2) { g.fillRect(0, s * 0.02, s, s * 0.09); g.fillStyle = 'rgba(60,30,15,.55)'; for (const [a, b] of [[0.14, 0.26], [0.86, 0.26], [0.14, 0.86], [0.86, 0.86]]) { g.beginPath(); g.arc(s * a, s * b, s * 0.05, 0, 7); g.fill(); } if (v % 2) { g.strokeStyle = 'rgba(60,30,15,.4)'; g.lineWidth = s * 0.05; g.beginPath(); g.arc(s * 0.5, s * 0.58, s * 0.16, 0, 7); g.stroke(); } }
    if (bi === 3) { g.beginPath(); g.moveTo(0, s * 0.02); g.lineTo(s, s * 0.02); g.lineTo(s, s * 0.12); g.quadraticCurveTo(s * 0.5, s * (0.16 + v * 0.03), 0, s * 0.12); g.fill(); g.strokeStyle = 'rgba(120,50,60,.35)'; g.lineWidth = s * 0.04; for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(s * (0.24 + k * 0.27), s * (0.5 + ((k + v) % 2) * 0.24), s * 0.09, 0, 7); g.stroke(); } }
    if (bi === 4) { g.fillRect(0, s * 0.02, s, s * 0.07); g.fillStyle = 'rgba(255,245,200,.85)'; for (let k = 0; k < 3; k++) { const x = s * (0.2 + ((k * 41 + v * 29) % 62) / 100), y = s * (0.3 + ((k * 31 + v * 17) % 55) / 100), q = s * 0.035; g.fillRect(x - q / 2, y - q * 1.6, q, q * 3.2); g.fillRect(x - q * 1.6, y - q / 2, q * 3.2, q); } }
    if (brit) { g.strokeStyle = 'rgba(6,16,40,.85)'; g.lineWidth = s * 0.05; g.beginPath(); g.moveTo(s * 0.1, s * 0.35); g.lineTo(s * 0.35, s * 0.55); g.lineTo(s * 0.3, s * 0.9); g.moveTo(s * 0.35, s * 0.55); g.lineTo(s * 0.7, s * 0.42); g.lineTo(s * 0.92, s * 0.7); g.moveTo(s * 0.7, s * 0.42); g.lineTo(s * 0.78, s * 0.2); g.stroke(); }
  }
  function prep(w, theme) {
    const th = THEME[theme % 5], bi = theme % 5, s = S; spr = { ice: [], brit: [], th };
    for (let v = 0; v < 4; v++) for (const b of [0, 1]) { const k = mk(s, s); iceTile(k.getContext('2d'), s, th, v, b, bi); (b ? spr.brit : spr.ice).push(k); }
    bg = mk(cv.width, cv.height); const g = bg.getContext('2d'), G = g.createLinearGradient(0, 0, 0, bg.height); G.addColorStop(0, th.a); G.addColorStop(1, th.b); g.fillStyle = G; g.fillRect(0, 0, bg.width, bg.height);
    const BW = bg.width, BH = bg.height, R = n => hash(n + theme * 211 + 5);
    for (let L = 0; L < 3; L++) {
      const al = 0.035 + L * 0.02;
      if (bi === 0) { g.fillStyle = `rgba(190,225,255,${al})`; for (let n = 0; n < 15; n++) { const x = R(n + L * 40) * BW, wd = s * (0.6 + R(n + 7 + L * 9) * 1.6), h = BH * (0.12 + R(n * 3 + L) * 0.42), up = n % 2; g.beginPath(); g.moveTo(x - wd, up ? 0 : BH); g.lineTo(x + wd, up ? 0 : BH); g.lineTo(x + wd * 0.15, up ? h : BH - h); g.closePath(); g.fill(); } }
      if (bi === 1) for (let n = 0; n < 7; n++) { const x = R(n + L * 40) * BW, h = BH * (0.2 + R(n * 3 + L) * 0.5), q = s * (1.2 + R(n + L * 9) * 2.2); g.fillStyle = `rgba(190,255,170,${al * 0.9})`; g.beginPath(); g.moveTo(x - q * 0.16, BH); g.quadraticCurveTo(x - q * 0.05, BH - h * 0.5, x - q * 0.14, BH - h); g.lineTo(x + q * 0.14, BH - h); g.quadraticCurveTo(x + q * 0.2, BH - h * 0.4, x + q * 0.2, BH); g.fill(); g.fillStyle = `rgba(${n % 2 ? '230,140,255' : '255,200,120'},${al * 1.5})`; g.beginPath(); g.ellipse(x, BH - h, q, q * 0.55, 0, Math.PI, 0); g.quadraticCurveTo(x, BH - h + q * 0.24, x - q, BH - h); g.fill(); }
      if (bi === 2) for (let n = 0; n < 5; n++) { const x = R(n + L * 40) * BW, y = R(n * 5 + L) * BH, q = s * (1.3 + R(n + L * 9) * 2.6), t = 8 + (n % 3) * 2; g.fillStyle = `rgba(255,190,120,${al})`; g.beginPath(); for (let k = 0; k < t * 4; k++) { const a = k / (t * 4) * 6.2832, d = k % 4 < 2 ? q : q * 0.82; g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); } g.closePath(); g.moveTo(x + q * 0.42, y); g.arc(x, y, q * 0.42, 0, 6.2832, true); g.fill(); }
      if (bi === 3) { g.strokeStyle = `rgba(120,235,215,${al * 1.1})`; g.lineCap = 'round'; for (let n = 0; n < 10; n++) { const x = R(n + L * 40) * BW, h = BH * (0.2 + R(n * 3 + L) * 0.5); g.lineWidth = s * (0.2 + R(n) * 0.3); g.beginPath(); g.moveTo(x, BH); for (let k = 1; k < 7; k++) g.lineTo(x + Math.sin(k * 1.3 + n) * s * 0.5, BH - h * k / 6); g.stroke(); } if (L === 1) { g.fillStyle = 'rgba(200,250,255,.05)'; for (let n = 0; n < 4; n++) { const x = BW * (0.1 + n * 0.26); g.beginPath(); g.moveTo(x, 0); g.lineTo(x + s * 1.8, 0); g.lineTo(x - s * 1.5, BH); g.lineTo(x - s * 5, BH); g.fill(); } } }
      if (bi === 4) { g.fillStyle = `rgba(255,250,225,${0.25 + L * 0.2})`; for (let n = 0; n < 42; n++) { const q = s * (0.02 + R(n * 7 + L) * 0.05); g.fillRect(R(n + L * 90) * BW, R(n * 3 + L * 31) * BH, q, q); } if (L === 1) { const x = BW * 0.76, y = BH * 0.27, q = s * 2.1; g.fillStyle = 'rgba(180,150,255,.13)'; g.beginPath(); g.arc(x, y, q, 0, 7); g.fill(); g.strokeStyle = 'rgba(255,217,112,.16)'; g.lineWidth = s * 0.2; g.beginPath(); g.ellipse(x, y, q * 1.75, q * 0.42, -0.35, 0, 7); g.stroke(); g.strokeStyle = 'rgba(255,217,112,.12)'; g.lineWidth = s * 0.05; for (let n = 0; n < 6; n++) { g.beginPath(); g.moveTo(R(n) * BW * 0.6, R(n + 50) * BH); g.lineTo(R(n + 1) * BW * 0.6, R(n + 51) * BH); g.stroke(); } } }
    }
    for (let i = 0; i < W * H; i++) {
      const t = w.g[i], x = (i % W) * s, y = (i / W | 0) * s;
      if (hard(t)) {
        g.fillStyle = th.rock; g.fillRect(x, y, s + 0.6, s + 0.6); g.fillStyle = 'rgba(255,255,255,.07)'; g.beginPath(); g.moveTo(x + s * 0.1, y + s * 0.45); g.lineTo(x + s * (0.4 + hash(i) * 0.3), y + s * 0.3); g.lineTo(x + s * 0.8, y + s * 0.62); g.lineTo(x + s * 0.4, y + s * 0.85); g.fill();
        g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(x, y + s * 0.9, s + 0.6, s * 0.1);
        if (t === ROCK && (i < W || (!hard(w.g[i - W]) && w.g[i - W] !== ICE && w.g[i - W] !== BRIT))) { g.fillStyle = th.cap; g.beginPath(); g.moveTo(x, y); g.lineTo(x + s + 0.5, y); g.lineTo(x + s + 0.5, y + s * 0.13); g.quadraticCurveTo(x + s * 0.6, y + s * (0.2 + hash(i) * 0.14), x, y + s * 0.12); g.fill(); }
      } else if (t === LAD) ladder(g, x, y, s, th.wood, th.dark);
      else if (t === ROPE) {
        g.strokeStyle = th.rope; g.lineWidth = s * 0.07; g.beginPath(); g.moveTo(x, y + s * 0.13); g.lineTo(x + s + 0.5, y + s * 0.13); g.stroke();
        g.fillStyle = th.flag[i % 3]; g.beginPath(); g.moveTo(x + s * 0.32, y + s * 0.14); g.lineTo(x + s * 0.68, y + s * 0.14); g.lineTo(x + s * 0.5, y + s * 0.4); g.fill();
      }
    }
    dark = mk(cv.width / 4, cv.height / 4); dc = dark.getContext('2d');
  }
  function ladder(g, x, y, s, a, b) {
    g.strokeStyle = b; g.lineWidth = s * 0.13; g.beginPath(); for (let k = 0; k < 3; k++) { g.moveTo(x + s * 0.2, y + s * (0.17 + k * 0.33)); g.lineTo(x + s * 0.8, y + s * (0.17 + k * 0.33)); } g.stroke();
    g.strokeStyle = a; g.lineWidth = s * 0.1; g.beginPath(); g.moveTo(x + s * 0.2, y); g.lineTo(x + s * 0.2, y + s); g.moveTo(x + s * 0.8, y); g.lineTo(x + s * 0.8, y + s); g.stroke();
  }
  // a lantern-headed scavenger
  function hero(p, x, y, t, climbing, hang) {
    const s = S, col = p.frost ? '#9fe6ff' : COL[p.slot % 6]; c.save(); c.translate(x + s / 2, y + s);
    if (p.st === 0) { c.restore(); return; }
    if (p.sh > 0 && p.sh % 12 < 5) c.globalAlpha = 0.45;
    const run = p.mv === 1, ph = t * 0.36, sw = run ? Math.sin(ph) : 0; c.scale(p.dir < 0 ? -1.16 : 1.16, 1.16);
    c.lineCap = 'round'; c.strokeStyle = '#2a2036'; c.lineWidth = s * 0.11;
    c.beginPath(); // legs
    if (climbing) { const k = p.mv ? Math.sin(t * 0.3) * 0.07 : 0; c.moveTo(-s * 0.1, -s * 0.24); c.lineTo(-s * 0.13, -s * (0.05 + k)); c.moveTo(s * 0.1, -s * 0.24); c.lineTo(s * 0.13, -s * (0.05 - k)); }
    else if (p.fall) { c.moveTo(-s * 0.08, -s * 0.24); c.lineTo(-s * 0.2, -s * 0.1); c.moveTo(s * 0.08, -s * 0.24); c.lineTo(s * 0.2, -s * 0.12); }
    else { c.moveTo(-s * 0.07, -s * 0.24); c.lineTo(-s * 0.08 + sw * s * 0.17, -s * 0.05); c.moveTo(s * 0.07, -s * 0.24); c.lineTo(s * 0.08 - sw * s * 0.17, -s * 0.05); } c.stroke();
    const bob = run ? Math.abs(Math.cos(ph)) * s * 0.035 : Math.sin(t * 0.06 + p.slot) * s * 0.012; c.translate(0, -bob);
    // scarf tail
    if (!climbing) { c.strokeStyle = p.frost ? '#dff7ff' : '#f6efe0'; c.lineWidth = s * 0.09; c.beginPath(); c.moveTo(-s * 0.08, -s * 0.46); c.quadraticCurveTo(-s * 0.26, -s * (0.46 + sw * 0.04), -s * (run ? 0.44 : 0.27), -s * (run ? 0.42 + Math.sin(t * 0.4) * 0.06 : 0.28)); c.stroke(); }
    // coat
    c.fillStyle = col; c.beginPath(); c.moveTo(-s * 0.13, -s * 0.5); c.lineTo(s * 0.13, -s * 0.5); c.lineTo(s * 0.21, -s * 0.2); c.quadraticCurveTo(0, -s * 0.13, -s * 0.21, -s * 0.2); c.closePath(); c.fill(); c.fillStyle = 'rgba(0,0,0,.22)'; c.fillRect(-s * 0.19, -s * 0.31, s * 0.38, s * 0.045);
    // arms
    c.strokeStyle = col; c.lineWidth = s * 0.095; c.beginPath();
    if (hang || climbing) { const k = p.mv ? Math.sin(t * 0.3) * 0.09 : 0; c.moveTo(-s * 0.12, -s * 0.44); c.lineTo(-s * 0.23, -s * ((hang ? 0.86 : 0.66) + k * (hang ? 0.2 : 1))); c.moveTo(s * 0.12, -s * 0.44); c.lineTo(s * 0.23, -s * ((hang ? 0.86 : 0.66) - k * (hang ? 0.2 : 1))); }
    else if (p.lock > 0) { c.moveTo(s * 0.1, -s * 0.43); c.lineTo(s * 0.34, -s * 0.22); c.moveTo(-s * 0.05, -s * 0.43); c.lineTo(s * 0.3, -s * 0.18); }
    else { c.moveTo(s * 0.1, -s * 0.43); c.lineTo(s * 0.17 + sw * s * 0.1, -s * 0.28); } c.stroke();
    // lantern head
    const hy = -s * 0.7; c.fillStyle = '#2a2036'; rr(c, -s * 0.2, hy + s * 0.13, s * 0.4, s * 0.07, s * 0.03); c.fill(); c.beginPath(); c.moveTo(-s * 0.23, hy - s * 0.12); c.lineTo(0, hy - s * 0.27); c.lineTo(s * 0.23, hy - s * 0.12); c.closePath(); c.fill();
    const G = c.createRadialGradient(0, hy + s * 0.03, s * 0.02, 0, hy + s * 0.02, s * 0.22); G.addColorStop(0, '#fffbe6'); G.addColorStop(0.55, col); G.addColorStop(1, col); c.fillStyle = G; rr(c, -s * 0.18, hy - s * 0.12, s * 0.36, s * 0.26, s * 0.06); c.fill();
    if (!climbing) { c.fillStyle = '#1b1426'; const bl = (t + p.slot * 37) % 190 < 7; c.fillRect(s * 0.0, hy - s * 0.02, s * 0.05, bl ? s * 0.015 : s * 0.09); c.fillRect(s * 0.1, hy - s * 0.02, s * 0.05, bl ? s * 0.015 : s * 0.09); }
    if (p.frost) { c.fillStyle = '#e8fbff'; for (const k of [-1, 0, 1]) { c.beginPath(); c.moveTo(k * s * 0.13 - s * 0.06, hy - s * 0.15); c.lineTo(k * s * 0.19, hy - s * 0.42); c.lineTo(k * s * 0.13 + s * 0.06, hy - s * 0.15); c.fill(); } }
    c.restore();
    if (p.fast > 0 && run && !calm && t % 4 === 0) add(p.x + T / 2, p.y + T * 0.95, 1, '#ffd98a', 0.6);
  }
  // a scuttling heap of frost shards
  function foe(f, x, y, t, froze) {
    if (f.st !== 1) return; if (f.kind > 2) return foe2(f, x, y, t, froze); const s = S, tone = ['#cfeaff', '#9ff0e2', '#e0ccff'][f.kind % 3], deep = ['#3b6fb0', '#1f8a86', '#7650b8'][f.kind % 3];
    c.save(); c.translate(x + s / 2, y + s); if (f.lock > 40 && !f.trap) c.globalAlpha = 0.5; c.scale(f.dir < 0 ? -1.12 : 1.12, 1.12);
    const ph = froze ? 0 : t * 0.3 + f.id, m = f.mv && !froze ? 1 : 0.15, sh = f.trap > 130 ? Math.sin(t * 1.3) * s * 0.03 : 0; c.translate(sh, 0);
    c.strokeStyle = deep; c.lineWidth = s * 0.08; c.lineCap = 'round'; c.beginPath(); for (let k = 0; k < 4; k++) { const a = -0.24 + k * 0.16; c.moveTo(s * a, -s * 0.22); c.lineTo(s * (a + Math.sin(ph * 1.4 + k * 1.7) * 0.07 * m), -s * 0.03); } c.stroke();
    c.fillStyle = deep; c.beginPath(); c.ellipse(0, -s * 0.34, s * 0.34, s * 0.2, 0, 0, 7); c.fill();
    c.fillStyle = tone; for (const [a, h, w] of [[-0.3, 0.55, 0.12], [-0.17, 0.75, 0.13], [0.0, 0.86, 0.14], [0.15, 0.7, 0.12]]) { const q = Math.sin(ph + a * 9) * 0.02 * m; c.beginPath(); c.moveTo(s * (a - w), -s * 0.36); c.lineTo(s * (a - 0.07), -s * (h + q)); c.lineTo(s * (a + w), -s * 0.36); c.fill(); }
    c.fillStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.moveTo(-s * 0.05, -s * 0.4); c.lineTo(-s * 0.06, -s * 0.8); c.lineTo(s * 0.03, -s * 0.4); c.fill();
    c.fillStyle = '#0c1430'; c.beginPath(); c.ellipse(s * 0.17, -s * 0.33, s * 0.12, s * 0.09, 0, 0, 7); c.fill(); c.fillStyle = f.trap ? '#ffd1d1' : '#fff'; c.beginPath(); c.arc(s * 0.2, -s * 0.33, s * 0.045, 0, 7); c.fill();
    if (f.has) ember(0, -s * 0.98, s * 0.17, t); c.restore();
  }
  function eye(x, y, r, mad) { c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.fillStyle = '#0c1430'; c.beginPath(); c.arc(x + r * 0.35, y, r * 0.55, 0, 7); c.fill(); if (mad) { c.strokeStyle = '#0c1430'; c.lineWidth = r * 0.6; c.beginPath(); c.moveTo(x - r, y - r * 1.3); c.lineTo(x + r, y - r * 0.6); c.stroke(); } }
  function foe2(f, x, y, t, froze) {
    const s = S, k = f.kind; if (k === 6 && f.mk >= 0) { const mx = (f.mk % W + 0.5) * s, my = ((f.mk / W | 0) + 0.55) * s, q = 0.34 + 0.12 * Math.sin(t * 0.35); c.strokeStyle = '#ffe28a'; c.lineWidth = s * 0.08; c.beginPath(); c.arc(mx, my, s * q, 0, 7); c.stroke(); c.beginPath(); c.arc(mx, my, s * q * 0.45, 0, 7); c.stroke(); }
    c.save(); c.translate(x + s / 2, y + s); if (f.lock > 30 && !f.trap) c.globalAlpha = 0.5; c.scale(f.dir < 0 ? -1.1 : 1.1, 1.1); c.lineCap = 'round';
    const m = f.mv && !froze ? 1 : 0, ph = froze ? 0 : t * 0.25 + f.id * 2; if (f.trap > 130) c.translate(Math.sin(t * 1.3) * s * 0.03, 0);
    if (k === 3) { // puffcap: a sulking mushroom
      const b = Math.abs(Math.sin(ph)) * s * 0.05 * m; c.fillStyle = '#e9dfc8'; c.beginPath(); c.roundRect(-s * 0.15, -s * 0.42, s * 0.3, s * 0.36, s * 0.1); c.fill(); c.strokeStyle = '#b7a78b'; c.lineWidth = s * 0.09; c.beginPath(); c.moveTo(-s * 0.09, -s * 0.08); c.lineTo(-s * 0.13 + Math.sin(ph) * s * 0.06 * m, -s * 0.03); c.moveTo(s * 0.09, -s * 0.08); c.lineTo(s * 0.13 - Math.sin(ph) * s * 0.06 * m, -s * 0.03); c.stroke();
      c.fillStyle = '#c65bd8'; c.beginPath(); c.ellipse(0, -s * 0.44 - b, s * 0.42, s * 0.36, 0, Math.PI, 0); c.quadraticCurveTo(0, -s * 0.34 - b, -s * 0.42, -s * 0.44 - b); c.fill(); c.fillStyle = '#ffe6a8'; for (const [a, d, q] of [[-0.2, 0.58, 0.06], [0.05, 0.7, 0.07], [0.24, 0.55, 0.05]]) { c.beginPath(); c.arc(s * a, -s * d - b, s * q, 0, 7); c.fill(); } eye(s * 0.07, -s * 0.28, s * 0.055, true);
    } else if (k === 4) { // windup: a brass beetle with a key in its back
      const w = f.wind > 0 ? Math.sin(t * 1.6) * s * 0.03 : 0; c.translate(w, 0); if (f.ch > 0) { c.strokeStyle = 'rgba(255,220,160,.6)'; c.lineWidth = s * 0.05; c.beginPath(); for (const a of [0.2, 0.36, 0.52]) { c.moveTo(-s * 0.55, -s * a); c.lineTo(-s * 0.95, -s * a); } c.stroke(); }
      c.strokeStyle = '#5b3a22'; c.lineWidth = s * 0.08; c.beginPath(); for (let q = 0; q < 3; q++) { const a = -0.2 + q * 0.2; c.moveTo(s * a, -s * 0.18); c.lineTo(s * (a + Math.sin(ph * (f.ch ? 4 : 1.5) + q * 2) * 0.08 * m), -s * 0.03); } c.stroke();
      c.fillStyle = f.wind > 0 && t % 10 < 5 ? '#ffdf9a' : '#d79a3e'; c.beginPath(); c.ellipse(-s * 0.03, -s * 0.2, s * 0.36, s * 0.34, 0, Math.PI, 0); c.fill(); c.strokeStyle = '#8a5a20'; c.lineWidth = s * 0.04; c.beginPath(); c.moveTo(-s * 0.03, -s * 0.54); c.lineTo(-s * 0.03, -s * 0.2); c.stroke(); c.fillStyle = '#8a5a20'; c.beginPath(); c.arc(s * 0.32, -s * 0.24, s * 0.13, 0, 7); c.fill(); eye(s * 0.35, -s * 0.27, s * 0.06, f.wind > 0 || f.ch > 0);
      const kw = Math.cos(t * (f.wind > 0 ? 0.6 : 0.08)) * s * 0.15; c.strokeStyle = '#e9e4da'; c.lineWidth = s * 0.06; c.beginPath(); c.moveTo(-s * 0.12, -s * 0.52); c.lineTo(-s * 0.12, -s * 0.66); c.stroke(); c.beginPath(); c.ellipse(-s * 0.12 - kw / 2, -s * 0.72, Math.abs(kw / 2) + 1, s * 0.07, 0, 0, 7); c.ellipse(-s * 0.12 + kw / 2, -s * 0.72, Math.abs(kw / 2) + 1, s * 0.07, 0, 0, 7); c.stroke();
    } else if (k === 5) { // drifter: a slow glass bell trailing ribbons
      c.translate(0, -s * 0.12 + Math.sin(ph * 0.5) * s * 0.06); c.strokeStyle = 'rgba(160,245,255,.75)'; c.lineWidth = s * 0.05; for (let q = 0; q < 4; q++) { const a = -0.21 + q * 0.14; c.beginPath(); c.moveTo(s * a, -s * 0.4); c.quadraticCurveTo(s * (a + Math.sin(ph + q) * 0.1), -s * 0.22, s * (a + Math.sin(ph * 0.8 + q) * 0.07), -s * 0.02); c.stroke(); }
      c.fillStyle = 'rgba(90,205,225,.75)'; c.beginPath(); c.ellipse(0, -s * 0.42, s * 0.33, s * 0.38, 0, Math.PI, 0); c.quadraticCurveTo(0, -s * 0.3, -s * 0.33, -s * 0.42); c.fill(); c.fillStyle = 'rgba(255,255,255,.45)'; c.beginPath(); c.ellipse(-s * 0.13, -s * 0.6, s * 0.06, s * 0.11, 0.5, 0, 7); c.fill(); eye(s * 0.02, -s * 0.5, s * 0.055); eye(s * 0.17, -s * 0.5, s * 0.055);
    } else { // blinker: a folded scrap of night sky
      const q = f.mk >= 0 ? 0.75 + Math.sin(t * 0.9) * 0.2 : 1; c.globalAlpha *= q; c.fillStyle = '#17123d'; c.strokeStyle = '#ffd970'; c.lineWidth = s * 0.045; c.beginPath(); c.moveTo(0, -s * 0.88); c.quadraticCurveTo(s * 0.12, -s * 0.55, s * 0.36, -s * 0.5); c.quadraticCurveTo(s * 0.2, -s * 0.34, s * (0.26 + Math.sin(ph) * 0.03 * m), -s * 0.03); c.lineTo(0, -s * 0.12); c.lineTo(-s * (0.26 - Math.sin(ph) * 0.03 * m), -s * 0.03); c.quadraticCurveTo(-s * 0.2, -s * 0.34, -s * 0.36, -s * 0.5); c.quadraticCurveTo(-s * 0.12, -s * 0.55, 0, -s * 0.88); c.fill(); c.stroke(); eye(-s * 0.03, -s * 0.46, s * 0.06); eye(s * 0.13, -s * 0.46, s * 0.06);
    }
    if (f.has) ember(0, -s * 1.0, s * 0.17, t); c.restore();
  }
  // moving scenery: thorns, belts, steam, doorways and gates
  function scenery(w, i, g, x, y, s, t) {
    if (g === THORN) { c.strokeStyle = '#5c2741'; c.lineWidth = s * 0.09; c.lineCap = 'round'; c.beginPath(); c.moveTo(s * 0.04 + x, y + s * 0.98); c.quadraticCurveTo(x + s * 0.3, y + s * 0.35, x + s * 0.55, y + s * 0.75); c.quadraticCurveTo(x + s * 0.75, y + s * 1.0, x + s * 0.96, y + s * 0.5); c.stroke(); c.fillStyle = '#ff7f9c'; for (const [a, b, d] of [[0.16, 0.66, -0.5], [0.3, 0.5, 0], [0.46, 0.62, 0.4], [0.62, 0.8, -0.4], [0.8, 0.8, 0.3], [0.93, 0.56, 0]]) { c.beginPath(); c.moveTo(x + s * (a - 0.06), y + s * b); c.lineTo(x + s * (a + d * 0.2), y + s * (b - 0.3)); c.lineTo(x + s * (a + 0.06), y + s * b); c.fill(); } }
    if (g === BELTL || g === BELTR) { const d = g === BELTL ? -1 : 1, o = (t * 0.022 * d % 0.5 + 0.5) % 0.5; c.fillStyle = '#2b2530'; c.fillRect(x, y, s + 0.5, s * 0.3); c.save(); c.beginPath(); c.rect(x, y, s, s * 0.3); c.clip(); c.strokeStyle = '#ffc85a'; c.lineWidth = s * 0.07; c.beginPath(); for (let k = -1; k < 3; k++) { const a = x + s * (k * 0.5 + o); c.moveTo(a - d * s * 0.07, y + s * 0.05); c.lineTo(a + d * s * 0.07, y + s * 0.15); c.lineTo(a - d * s * 0.07, y + s * 0.25); } c.stroke(); c.restore(); c.fillStyle = '#8f8791'; for (const a of [0.25, 0.75]) { c.beginPath(); c.arc(x + s * a, y + s * 0.42, s * 0.1, 0, 7); c.fill(); } }
    if (g === VENT) {
      c.fillStyle = '#1b2430'; c.fillRect(x + s * 0.12, y, s * 0.76, s * 0.24); c.fillStyle = '#c9d3d8'; for (let k = 0; k < 4; k++) c.fillRect(x + s * (0.18 + k * 0.19), y, s * 0.07, s * 0.24);
      const q = ventPhase(w, i), on = q >= 185, warn = q > 140 && !on; if (on || warn) for (let k = 1; k < 3; k++) { const j = i - W * k; if (j < 0 || (w.g[j] !== THORN && solid(w, j % W, j / W | 0)) || (warn && k > 1)) break; const h = warn ? 0.35 : 1; for (let n = 0; n < (warn ? 3 : 7); n++) { const a = ((t * 0.035 + n * 0.143 + k * 0.4) % 1); c.fillStyle = `rgba(235,250,255,${(warn ? 0.35 : 0.6) * (1 - a * 0.5)})`; c.beginPath(); c.arc(x + s * (0.5 + Math.sin(n * 2.4 + t * 0.1) * 0.2), y - s * (k - 1) - s * a * h, s * (0.13 + a * 0.12), 0, 7); c.fill(); } }
    }
    if (g === PORT) { const cx = x + s / 2, cy = y + s * 0.5; c.fillStyle = '#120d30'; c.beginPath(); c.roundRect(x + s * 0.12, y + s * 0.02, s * 0.76, s * 0.98, [s * 0.38, s * 0.38, 0, 0]); c.fill(); c.strokeStyle = '#ffd970'; c.lineWidth = s * 0.07; c.stroke(); c.strokeStyle = '#a58bff'; c.lineWidth = s * 0.06; for (let k = 0; k < 3; k++) { c.beginPath(); c.arc(cx, cy + s * 0.08, s * (0.09 + k * 0.08), t * 0.06 + k * 2, t * 0.06 + k * 2 + 3.4); c.stroke(); } }
    if (g === GATE && !w.key) { c.strokeStyle = '#e8c35a'; c.lineWidth = s * 0.1; c.beginPath(); for (const a of [0.2, 0.5, 0.8]) { c.moveTo(x + s * a, y); c.lineTo(x + s * a, y + s); } c.moveTo(x + s * 0.05, y + s * 0.5); c.lineTo(x + s * 0.95, y + s * 0.5); c.stroke(); c.fillStyle = '#8a5a20'; c.beginPath(); c.arc(x + s * 0.5, y + s * 0.5, s * 0.14, 0, 7); c.fill(); }
  }
  function ember(x, y, r, t) {
    const k = 1 + Math.sin(t * 0.12 + x) * 0.08; c.fillStyle = 'rgba(255,150,40,.25)'; c.beginPath(); c.arc(x, y, r * 1.8 * k, 0, 7); c.fill();
    c.fillStyle = '#ff8a2a'; c.beginPath(); c.moveTo(x, y - r * 1.35 * k); c.quadraticCurveTo(x + r * 1.25, y - r * 0.1, x + r * 0.75, y + r * 0.7); c.quadraticCurveTo(x, y + r * 1.25, x - r * 0.75, y + r * 0.7); c.quadraticCurveTo(x - r * 1.05, y, x, y - r * 1.35 * k); c.fill();
    c.fillStyle = '#ffe9a3'; c.beginPath(); c.ellipse(x, y + r * 0.35, r * 0.4, r * 0.55 * k, 0, 0, 7); c.fill();
  }
  function item(k, x, y, t) {
    const s = S; y += Math.sin(t * 0.07 + x) * s * 0.04; c.fillStyle = 'rgba(255,255,255,.16)'; c.beginPath(); c.arc(x + s / 2, y + s * 0.6, s * 0.38, 0, 7); c.fill(); icon(c, k, x + s / 2, y + s * 0.6, s * 0.26);
  }
  function icon(g, k, x, y, r) {
    if ('smdtk'.includes(k)) return icon2(g, k, x, y, r);
    g.lineCap = 'round';
    if (k === 'b') { g.fillStyle = '#e2453a'; g.save(); g.translate(x, y); g.rotate(0.5); g.beginPath(); g.roundRect(-r * 0.32, -r * 0.6, r * 0.64, r * 1.6, r * 0.2); g.fill(); g.fillStyle = '#ffe28a'; g.beginPath(); g.arc(0, -r * 0.85, r * 0.4, 0, 7); g.fill(); g.restore(); }
    if (k === 'z') { g.fillStyle = '#e8c35a'; g.beginPath(); g.moveTo(x - r * 0.9, y + r * 0.6); g.quadraticCurveTo(x - r * 0.55, y + r * 0.2, x - r * 0.55, y - r * 0.3); g.arc(x, y - r * 0.3, r * 0.55, Math.PI, 0); g.quadraticCurveTo(x + r * 0.55, y + r * 0.2, x + r * 0.9, y + r * 0.6); g.fill(); g.beginPath(); g.arc(x, y + r * 0.8, r * 0.24, 0, 7); g.fill(); }
    if (k === 'w') { g.fillStyle = '#d0693d'; g.beginPath(); g.moveTo(x - r * 0.6, y - r * 0.9); g.lineTo(x + r * 0.1, y - r * 0.9); g.lineTo(x + r * 0.15, y + r * 0.1); g.quadraticCurveTo(x + r, y + r * 0.2, x + r * 0.95, y + r * 0.8); g.lineTo(x - r * 0.6, y + r * 0.8); g.fill(); g.fillStyle = '#fff3dc'; g.fillRect(x - r * 0.72, y - r, r * 0.95, r * 0.32); }
  }
  function icon2(g, k, x, y, r) {
    g.lineCap = 'round'; g.lineWidth = r * 0.25;
    if (k === 's') { g.fillStyle = 'rgba(150,225,255,.55)'; g.beginPath(); g.arc(x, y + r * 0.2, r * 0.9, Math.PI, 0); g.fill(); g.strokeStyle = '#e8fbff'; g.stroke(); g.fillStyle = '#c98b4e'; g.fillRect(x - r, y + r * 0.2, r * 2, r * 0.4); }
    if (k === 'm') { g.strokeStyle = '#e2453a'; g.lineWidth = r * 0.5; g.lineCap = 'butt'; g.beginPath(); g.arc(x, y - r * 0.1, r * 0.6, Math.PI, 0); g.stroke(); g.beginPath(); g.moveTo(x - r * 0.6, y - r * 0.1); g.lineTo(x - r * 0.6, y + r * 0.45); g.moveTo(x + r * 0.6, y - r * 0.1); g.lineTo(x + r * 0.6, y + r * 0.45); g.stroke(); g.strokeStyle = '#f4f4f4'; g.beginPath(); g.moveTo(x - r * 0.6, y + r * 0.45); g.lineTo(x - r * 0.6, y + r * 0.85); g.moveTo(x + r * 0.6, y + r * 0.45); g.lineTo(x + r * 0.6, y + r * 0.85); g.stroke(); }
    if (k === 'd') { g.strokeStyle = '#e8dfc4'; g.beginPath(); g.moveTo(x, y + r); g.lineTo(x, y + r * 0.2); g.stroke(); g.fillStyle = '#ffcf6a'; g.beginPath(); g.roundRect(x - r * 0.5, y - r * 0.7, r, r * 0.95, r * 0.2); g.fill(); g.fillStyle = '#2a2036'; g.beginPath(); g.moveTo(x - r * 0.7, y - r * 0.65); g.lineTo(x, y - r * 1.15); g.lineTo(x + r * 0.7, y - r * 0.65); g.fill(); }
    if (k === 't') { g.strokeStyle = '#d5d0c8'; g.beginPath(); g.arc(x, y + r * 0.5, r * 0.85, Math.PI, 0); g.stroke(); g.fillStyle = '#d5d0c8'; for (let q = 0; q < 5; q++) { const a = Math.PI + (q + 0.5) * Math.PI / 5; g.beginPath(); g.arc(x + Math.cos(a) * r * 0.55, y + r * 0.5 + Math.sin(a) * r * 0.55, r * 0.14, 0, 7); g.fill(); } g.fillRect(x - r, y + r * 0.5, r * 2, r * 0.25); }
    if (k === 'k') { g.strokeStyle = '#ffd970'; g.beginPath(); g.arc(x - r * 0.45, y, r * 0.4, 0, 7); g.stroke(); g.beginPath(); g.moveTo(x - r * 0.05, y); g.lineTo(x + r, y); g.moveTo(x + r * 0.55, y); g.lineTo(x + r * 0.55, y + r * 0.45); g.moveTo(x + r * 0.95, y); g.lineTo(x + r * 0.95, y + r * 0.4); g.stroke(); }
  }
  // small pictures for the field guide
  function portrait(k, what) {
    const g = k.getContext('2d'), oc = c, os = S; g.clearRect(0, 0, k.width, k.height); c = g; S = k.width * 0.72; const s = S, x = (k.width - s) / 2, y = k.height - s * 1.12, fw = { t: 200, key: false, g: [], hole: [] };
    if (typeof what === 'number') foe({ st: 1, kind: what, id: 0, dir: 1, mk: -1, mv: 0, trap: 0, lock: 0, wind: 0, ch: 0 }, x, y, 20, false); else if (what.length === 1) icon(g, what, k.width / 2, k.height / 2, k.width * 0.3);
    else scenery(Object.assign(fw, { t: 400 }), 60, { thorn: THORN, belt: BELTR, vent: VENT, port: PORT, gate: GATE }[what], x, what === 'vent' || what === 'belt' ? k.height * 0.55 : y, s, 20); c = oc; S = os;
  }
  function add(x, y, n, col, sp = 1, grav = 0.05) { // sim units in, stored in tiles
    if (calm) n = Math.ceil(n / 3); for (let k = 0; k < n && parts.length < 260; k++) { const a = Math.random() * 6.28, v = Math.random() * 0.075 * sp; parts.push([x / T, y / T, Math.cos(a) * v, Math.sin(a) * v - 0.03 * sp, 1, 0.02 + Math.random() * 0.03, col, 0.04 + Math.random() * 0.06, grav * 0.06]); }
  }
  function frame(w, V, t, theme, me) {
    const k = w.uid + '|' + theme + '|' + cv.width; if (k !== key) { prep(w, theme); key = k; }
    const s = S; c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1;
    if (shake > 0.2 && !calm) { c.translate((Math.random() - 0.5) * shake * dpr, (Math.random() - 0.5) * shake * dpr); shake *= 0.88; }
    c.drawImage(bg, 0, 0);
    const bi = theme % 5, rise = bi === 1 || bi === 3; c.globalAlpha = bi === 4 ? 0.35 + 0.2 * Math.sin(t * 0.05) : 0.5; c.fillStyle = spr.th.dust; for (const f of flakes) { if (!calm) { f[1] += (rise ? -0.007 : bi === 4 ? 0.0015 : 0.008) * f[2]; if (f[1] < 0) f[1] = H; f[0] += Math.sin(t * 0.01 + f[3]) * 0.004; if (f[1] > H) f[1] = 0; } const r = s * 0.05 * f[2]; c.fillRect(f[0] * s, f[1] * s, r, r); } c.globalAlpha = 1;
    for (let i = 0; i < W * H; i++) {
      const g = w.g[i]; if (g === AIR || g === ROCK || g === LAD || g === ROPE) continue; const x = (i % W) * s, y = (i / W | 0) * s;
      if (g > EXIT) { if (g !== VENT) scenery(w, i, g, x, y, s, t); continue; }
      if (g === EXIT) { if (w.open) { ladder(c, x, y, s, '#ffd27a', '#e08a33'); } continue; }
      const v = (hash(i) * 4) | 0, h = w.hole[i];
      if (!h) {
        c.drawImage(g === BRIT ? spr.brit[v] : spr.ice[v], x, y, s + 0.5, s + 0.5);
        if (g === FAKE) { c.fillStyle = 'rgba(5,14,36,.16)'; c.fillRect(x, y + s * 0.2, s, s * 0.8); c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(x + s * 0.7, y + s * 0.62, s * 0.08, s * 0.08); }
        if (g === BRIT && w.brit[i]) { c.fillStyle = `rgba(5,10,30,${Math.min(0.5, w.brit[i] * 0.02)})`; c.fillRect(x, y, s, s); }
      } else {
        const open = HOLE_T - h, k = open < 9 ? 1 - open / 9 : h < 75 ? 1 - h / 75 : 0;
        c.fillStyle = 'rgba(2,8,24,.35)'; c.fillRect(x, y, s, s);
        if (k > 0) { const q = Math.max(1, s * k); if (open < 9) c.drawImage(spr.ice[v], 0, spr.ice[v].height * (1 - k), spr.ice[v].width, Math.max(1, spr.ice[v].height * k), x, y + s - q, s + 0.5, q); else { const e = s * k / 2; c.globalAlpha = 0.85; c.drawImage(spr.ice[v], 0, 0, spr.ice[v].width / 2, spr.ice[v].height, x, y, e, s); c.drawImage(spr.ice[v], spr.ice[v].width / 2, 0, spr.ice[v].width / 2, spr.ice[v].height, x + s - e, y, e, s); c.globalAlpha = 1; } }
        c.strokeStyle = 'rgba(255,170,80,' + (open < 60 ? 0.8 * (1 - open / 60) : 0) + ')'; c.lineWidth = s * 0.06; c.strokeRect(x + s * 0.04, y + s * 0.04, s * 0.92, s * 0.92);
      }
    }
    // warm light around players and embers
    c.globalCompositeOperation = 'lighter'; for (const p of V.P) if (p.st === 1) { c.globalAlpha = 0.34 / Math.sqrt(1 + V.P.filter(q => q !== p && q.st === 1 && Math.abs(q.rx - p.rx) + Math.abs(q.ry - p.ry) < 4 * T).length * 2); c.drawImage(p.frost ? cool : warm, (p.rx / T + 0.5 - 3.4) * s, (p.ry / T + 0.4 - 3.4) * s, 6.8 * s, 6.8 * s); } c.globalAlpha = 0.3; for (let i = 0; i < W * H; i++) if (w.emb[i]) c.drawImage(warm, (i % W - 1.1) * s, ((i / W | 0) - 0.95) * s, 3.2 * s, 3.2 * s); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    for (let i = 0; i < W * H; i++) if (w.emb[i]) ember((i % W + 0.5) * s, ((i / W | 0) + 0.66) * s, s * 0.17, t);
    for (let i = 0; i < W * H; i++) if (w.g[i] === VENT) scenery(w, i, VENT, (i % W) * s, (i / W | 0) * s, s, t);
    for (const q of w.snares) icon(c, 't', (q.i % W + 0.5) * s, ((q.i / W | 0) + 0.78) * s, s * 0.24);
    if (w.decoy && (w.decoy.t > 60 || t % 10 < 6)) { const x = (w.decoy.i % W + 0.5) * s, y = ((w.decoy.i / W | 0) + 0.55) * s; c.globalAlpha = 0.5; c.drawImage(warm, x - 2 * s, y - 2 * s, 4 * s, 4 * s); c.globalAlpha = 1; icon(c, 'd', x, y, s * 0.4); }
    for (const q of w.items) item(q.k, (q.i % W) * s, (q.i / W | 0) * s, t);
    for (const f of V.F) foe(f, f.rx / T * s, f.ry / T * s, t, w.freeze > 0);
    for (const p of V.P) if (p.st === 1) { const i = ix(Math.max(0, Math.min(W - 1, Math.round(p.rx / T))), Math.max(0, Math.min(H - 1, Math.round(p.ry / T)))), g = w.g[i]; hero(p, p.rx / T * s, p.ry / T * s, t, (g === LAD || g === EXIT && w.open) && !solid(w, i % W, (i / W | 0)) && (p.mv === 2 || !solid(w, i % W, (i / W | 0) + 1)), g === ROPE && !p.fall); }
    for (const q of w.clouds) for (let n = 0; n < 9; n++) { c.fillStyle = `rgba(${n % 2 ? '214,150,235' : '190,220,130'},${0.3 * Math.min(1, q.t / 60)})`; c.beginPath(); c.arc((q.x / T + 0.5 + Math.sin(n * 2.1 + t * 0.012) * 0.9) * s, (q.y / T + 0.5 + Math.cos(n * 3.3 + t * 0.016) * 0.5) * s, s * (0.36 + (n % 3) * 0.1), 0, 7); c.fill(); }
    for (const p of V.P) if (p.st === 1) { const x = (p.rx / T + 0.5) * s, y = (p.ry / T + 0.45) * s; if (p.shd > 0 && (p.shd > 90 || t % 12 < 7)) { c.fillStyle = 'rgba(150,225,255,.2)'; c.strokeStyle = 'rgba(232,251,255,.9)'; c.lineWidth = s * 0.05; c.beginPath(); c.arc(x, y, s * 0.66, 0, 7); c.fill(); c.stroke(); } if (p.mag > 0) { c.strokeStyle = 'rgba(255,120,100,.55)'; c.lineWidth = s * 0.05; for (let k = 0; k < 2; k++) { const q = 1 - (t * 0.02 + k * 0.5) % 1; c.beginPath(); c.arc(x, y, s * 3.2 * q, 0, 7); c.stroke(); } } }
    // darkness with lights cut out
    const q = dark.width / W; dc.globalCompositeOperation = 'source-over'; dc.clearRect(0, 0, dark.width, dark.height); dc.fillStyle = 'rgba(3,8,26,.34)'; dc.fillRect(0, 0, dark.width, dark.height); dc.globalCompositeOperation = 'destination-out';
    const lit = (x, y, r) => dc.drawImage(glow, (x + 0.5 - r) * q, (y + 0.5 - r) * q, r * 2 * q, r * 2 * q);
    for (const p of V.P) if (p.st === 1) lit(p.rx / T, p.ry / T, 5.2); for (let i = 0; i < W * H; i++) if (w.emb[i]) lit(i % W, i / W | 0, 2.4); for (const f of V.F) if (f.st === 1) lit(f.rx / T, f.ry / T, 2);
    if (w.open) for (const e of w.L.exits) lit(e % W, 1, 5); c.imageSmoothingEnabled = true; c.drawImage(dark, 0, 0, cv.width, cv.height);
    if (w.freeze > 0) { c.fillStyle = 'rgba(160,215,255,' + 0.12 * Math.min(1, w.freeze / 60) + ')'; c.fillRect(0, 0, cv.width, cv.height); }
    for (let n = parts.length - 1; n >= 0; n--) { const p = parts[n]; p[0] += p[2]; p[1] += p[3]; p[3] += p[8]; p[4] -= p[5]; if (p[4] <= 0) { parts.splice(n, 1); continue; } c.globalAlpha = p[4]; c.fillStyle = p[6]; c.fillRect(p[0] * s, p[1] * s, p[7] * s, p[7] * s); } c.globalAlpha = 1;
    // name tags
    c.font = `700 ${Math.max(10 * dpr, s * 0.34)}px ui-rounded, system-ui, sans-serif`; c.textAlign = 'center'; c.lineJoin = 'round';
    const tags = [], fs = Math.max(10 * dpr, s * 0.34);
    for (const p of V.P) if (p.st === 1 && p.name && V.P.length > 1) { const tw = c.measureText(p.name).width, x = Math.min(cv.width - s, Math.max(s, (p.rx / T + 0.5) * s)), y0 = Math.max(s * 0.4, (p.ry / T - 0.1) * s); let y = y0; for (let k = 0; k < 6; k++) { const hit = tags.find(q => Math.abs(q[0] - x) < (q[2] + tw) / 2 + fs * 0.2 && Math.abs(q[1] - y) < fs); if (!hit) break; y = hit[1] - fs * 1.05; } tags.push([x, y, tw]); c.lineWidth = 3 * dpr; c.strokeStyle = 'rgba(4,10,28,.85)'; c.strokeText(p.name, x, y); c.fillStyle = p.frost ? '#cdf3ff' : COL[p.slot % 6]; c.fillText(p.name, x, y); if (p.slot === me) { c.beginPath(); c.moveTo(x - s * 0.13, y - s * 0.58); c.lineTo(x + s * 0.13, y - s * 0.58); c.lineTo(x, y - s * 0.38); c.fill(); } }
  }
  return { init, size, frame, add, icon, portrait, bump: v => { shake = Math.max(shake, v); }, reset: () => { parts = []; key = ''; }, get cw() { return cw; } };
})();
