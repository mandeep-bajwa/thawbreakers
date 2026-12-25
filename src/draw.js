const COL = ['#ffb13b', '#ff6a5c', '#46e3a2', '#b993ff', '#ff8ccf', '#d9ee56'];
const THEME = [
  { a: '#0b1733', b: '#16305a', ice: ['#8fd4f2', '#4d9fcf', '#2b6ea3'], rock: '#3a4668', wood: '#c98b4e' },
  { a: '#071f2b', b: '#0f4a52', ice: ['#9cf0dc', '#4fb9ad', '#257f82'], rock: '#33505a', wood: '#d79a55' },
  { a: '#1a1136', b: '#3b2563', ice: ['#cdbcff', '#8d78d8', '#5b48a4'], rock: '#4a3f6b', wood: '#d6925c' },
  { a: '#1c1424', b: '#4d2536', ice: ['#c8def0', '#87a7c9', '#557099'], rock: '#51404f', wood: '#e0a25a' }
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
  function iceTile(g, s, th, v, brit) {
    const G = g.createLinearGradient(0, 0, 0, s); G.addColorStop(0, th.ice[0]); G.addColorStop(0.35, th.ice[1]); G.addColorStop(1, th.ice[2]);
    g.fillStyle = G; g.globalAlpha = brit ? 0.72 : 1; rr(g, s * 0.02, s * 0.02, s * 0.96, s * 0.96, s * 0.1); g.fill(); g.globalAlpha = 1;
    g.fillStyle = 'rgba(255,255,255,.14)'; g.beginPath(); const a = 0.2 + v * 0.13; g.moveTo(s * a, s * 0.3); g.lineTo(s * (a + 0.34), s * 0.24); g.lineTo(s * (a + 0.16), s * 0.94); g.lineTo(s * (a - 0.1), s * 0.94); g.fill();
    g.strokeStyle = 'rgba(8,20,48,.34)'; g.lineWidth = s * 0.035; g.beginPath(); g.moveTo(s * (0.55 + v * 0.08), s * 0.2); g.lineTo(s * (0.45 + v * 0.1), s * 0.6); g.lineTo(s * (0.6 + v * 0.06), s * 0.96); g.stroke();
    // snow cap
    g.fillStyle = '#f2fbff'; g.beginPath(); g.moveTo(0, s * 0.02); g.lineTo(s, s * 0.02); g.lineTo(s, s * 0.14); for (let k = 4; k >= 0; k--) g.quadraticCurveTo(s * (k * 0.2 + 0.1), s * (0.17 + ((k + v) % 3) * 0.05), s * k * 0.2, s * 0.13); g.fill();
    if (brit) { g.strokeStyle = 'rgba(6,16,40,.85)'; g.lineWidth = s * 0.05; g.beginPath(); g.moveTo(s * 0.1, s * 0.35); g.lineTo(s * 0.35, s * 0.55); g.lineTo(s * 0.3, s * 0.9); g.moveTo(s * 0.35, s * 0.55); g.lineTo(s * 0.7, s * 0.42); g.lineTo(s * 0.92, s * 0.7); g.moveTo(s * 0.7, s * 0.42); g.lineTo(s * 0.78, s * 0.2); g.stroke(); }
  }
  function prep(w, theme) {
    const th = THEME[theme % 4], s = S; spr = { ice: [], brit: [], th };
    for (let v = 0; v < 4; v++) for (const b of [0, 1]) { const k = mk(s, s); iceTile(k.getContext('2d'), s, th, v, b); (b ? spr.brit : spr.ice).push(k); }
    bg = mk(cv.width, cv.height); const g = bg.getContext('2d'), G = g.createLinearGradient(0, 0, 0, bg.height); G.addColorStop(0, th.a); G.addColorStop(1, th.b); g.fillStyle = G; g.fillRect(0, 0, bg.width, bg.height);
    for (let L = 0; L < 3; L++) { // hanging and standing icicles far behind
      g.fillStyle = `rgba(190,225,255,${0.03 + L * 0.018})`;
      for (let n = 0; n < 15; n++) { const x = hash(n + L * 40 + theme * 99) * bg.width, wd = s * (0.6 + hash(n + 7 + L * 9) * 1.6), h = bg.height * (0.12 + hash(n * 3 + L) * 0.42), up = n % 2; g.beginPath(); g.moveTo(x - wd, up ? 0 : bg.height); g.lineTo(x + wd, up ? 0 : bg.height); g.lineTo(x + wd * 0.15, up ? h : bg.height - h); g.closePath(); g.fill(); }
    }
    for (let i = 0; i < W * H; i++) {
      const t = w.g[i], x = (i % W) * s, y = (i / W | 0) * s;
      if (t === ROCK) {
        g.fillStyle = th.rock; g.fillRect(x, y, s + 0.6, s + 0.6); g.fillStyle = 'rgba(255,255,255,.07)'; g.beginPath(); g.moveTo(x + s * 0.1, y + s * 0.45); g.lineTo(x + s * (0.4 + hash(i) * 0.3), y + s * 0.3); g.lineTo(x + s * 0.8, y + s * 0.62); g.lineTo(x + s * 0.4, y + s * 0.85); g.fill();
        g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(x, y + s * 0.9, s + 0.6, s * 0.1);
        if (i < W || (w.g[i - W] !== ROCK && w.g[i - W] !== ICE)) { g.fillStyle = '#e9f5ff'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + s + 0.5, y); g.lineTo(x + s + 0.5, y + s * 0.13); g.quadraticCurveTo(x + s * 0.6, y + s * (0.2 + hash(i) * 0.14), x, y + s * 0.12); g.fill(); }
      } else if (t === LAD) ladder(g, x, y, s, th.wood, '#7c4d28');
      else if (t === ROPE) {
        g.strokeStyle = '#d9b26a'; g.lineWidth = s * 0.07; g.beginPath(); g.moveTo(x, y + s * 0.13); g.lineTo(x + s + 0.5, y + s * 0.13); g.stroke();
        g.fillStyle = ['#e2574c', '#f2f2f2', '#46b98a'][i % 3]; g.beginPath(); g.moveTo(x + s * 0.32, y + s * 0.14); g.lineTo(x + s * 0.68, y + s * 0.14); g.lineTo(x + s * 0.5, y + s * 0.4); g.fill();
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
    if (f.st !== 1) return; const s = S, tone = ['#cfeaff', '#9ff0e2', '#e0ccff'][f.kind % 3], deep = ['#3b6fb0', '#1f8a86', '#7650b8'][f.kind % 3];
    c.save(); c.translate(x + s / 2, y + s); if (f.lock > 40 && !f.trap) c.globalAlpha = 0.5; c.scale(f.dir < 0 ? -1.12 : 1.12, 1.12);
    const ph = froze ? 0 : t * 0.3 + f.id, m = f.mv && !froze ? 1 : 0.15, sh = f.trap > 130 ? Math.sin(t * 1.3) * s * 0.03 : 0; c.translate(sh, 0);
    c.strokeStyle = deep; c.lineWidth = s * 0.08; c.lineCap = 'round'; c.beginPath(); for (let k = 0; k < 4; k++) { const a = -0.24 + k * 0.16; c.moveTo(s * a, -s * 0.22); c.lineTo(s * (a + Math.sin(ph * 1.4 + k * 1.7) * 0.07 * m), -s * 0.03); } c.stroke();
    c.fillStyle = deep; c.beginPath(); c.ellipse(0, -s * 0.34, s * 0.34, s * 0.2, 0, 0, 7); c.fill();
    c.fillStyle = tone; for (const [a, h, w] of [[-0.3, 0.55, 0.12], [-0.17, 0.75, 0.13], [0.0, 0.86, 0.14], [0.15, 0.7, 0.12]]) { const q = Math.sin(ph + a * 9) * 0.02 * m; c.beginPath(); c.moveTo(s * (a - w), -s * 0.36); c.lineTo(s * (a - 0.07), -s * (h + q)); c.lineTo(s * (a + w), -s * 0.36); c.fill(); }
    c.fillStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.moveTo(-s * 0.05, -s * 0.4); c.lineTo(-s * 0.06, -s * 0.8); c.lineTo(s * 0.03, -s * 0.4); c.fill();
    c.fillStyle = '#0c1430'; c.beginPath(); c.ellipse(s * 0.17, -s * 0.33, s * 0.12, s * 0.09, 0, 0, 7); c.fill(); c.fillStyle = f.trap ? '#ffd1d1' : '#fff'; c.beginPath(); c.arc(s * 0.2, -s * 0.33, s * 0.045, 0, 7); c.fill();
    if (f.has) ember(-s * 0.12, -s * 0.3, s * 0.12, t); c.restore();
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
    g.lineCap = 'round';
    if (k === 'b') { g.fillStyle = '#e2453a'; g.save(); g.translate(x, y); g.rotate(0.5); g.beginPath(); g.roundRect(-r * 0.32, -r * 0.6, r * 0.64, r * 1.6, r * 0.2); g.fill(); g.fillStyle = '#ffe28a'; g.beginPath(); g.arc(0, -r * 0.85, r * 0.4, 0, 7); g.fill(); g.restore(); }
    if (k === 'z') { g.fillStyle = '#e8c35a'; g.beginPath(); g.moveTo(x - r * 0.9, y + r * 0.6); g.quadraticCurveTo(x - r * 0.55, y + r * 0.2, x - r * 0.55, y - r * 0.3); g.arc(x, y - r * 0.3, r * 0.55, Math.PI, 0); g.quadraticCurveTo(x + r * 0.55, y + r * 0.2, x + r * 0.9, y + r * 0.6); g.fill(); g.beginPath(); g.arc(x, y + r * 0.8, r * 0.24, 0, 7); g.fill(); }
    if (k === 'w') { g.fillStyle = '#d0693d'; g.beginPath(); g.moveTo(x - r * 0.6, y - r * 0.9); g.lineTo(x + r * 0.1, y - r * 0.9); g.lineTo(x + r * 0.15, y + r * 0.1); g.quadraticCurveTo(x + r, y + r * 0.2, x + r * 0.95, y + r * 0.8); g.lineTo(x - r * 0.6, y + r * 0.8); g.fill(); g.fillStyle = '#fff3dc'; g.fillRect(x - r * 0.72, y - r, r * 0.95, r * 0.32); }
  }
  function add(x, y, n, col, sp = 1, grav = 0.05) { // sim units in, stored in tiles
    if (calm) n = Math.ceil(n / 3); for (let k = 0; k < n && parts.length < 260; k++) { const a = Math.random() * 6.28, v = Math.random() * 0.075 * sp; parts.push([x / T, y / T, Math.cos(a) * v, Math.sin(a) * v - 0.03 * sp, 1, 0.02 + Math.random() * 0.03, col, 0.04 + Math.random() * 0.06, grav * 0.06]); }
  }
  function frame(w, V, t, theme, me) {
    const k = w.uid + '|' + theme + '|' + cv.width; if (k !== key) { prep(w, theme); key = k; }
    const s = S; c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1;
    if (shake > 0.2 && !calm) { c.translate((Math.random() - 0.5) * shake * dpr, (Math.random() - 0.5) * shake * dpr); shake *= 0.88; }
    c.drawImage(bg, 0, 0);
    c.fillStyle = 'rgba(235,247,255,.5)'; for (const f of flakes) { if (!calm) { f[1] += 0.008 * f[2]; f[0] += Math.sin(t * 0.01 + f[3]) * 0.004; if (f[1] > H) f[1] = 0; } const r = s * 0.05 * f[2]; c.fillRect(f[0] * s, f[1] * s, r, r); }
    for (let i = 0; i < W * H; i++) {
      const g = w.g[i]; if (g === AIR || g === ROCK || g === LAD || g === ROPE) continue; const x = (i % W) * s, y = (i / W | 0) * s;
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
    for (const q of w.items) item(q.k, (q.i % W) * s, (q.i / W | 0) * s, t);
    for (const f of V.F) foe(f, f.rx / T * s, f.ry / T * s, t, w.freeze > 0);
    for (const p of V.P) if (p.st === 1) { const i = ix(Math.max(0, Math.min(W - 1, Math.round(p.rx / T))), Math.max(0, Math.min(H - 1, Math.round(p.ry / T)))), g = w.g[i]; hero(p, p.rx / T * s, p.ry / T * s, t, (g === LAD || g === EXIT && w.open) && !solid(w, i % W, (i / W | 0)) && (p.mv === 2 || !solid(w, i % W, (i / W | 0) + 1)), g === ROPE && !p.fall); }
    // darkness with lights cut out
    const q = dark.width / W; dc.globalCompositeOperation = 'source-over'; dc.clearRect(0, 0, dark.width, dark.height); dc.fillStyle = 'rgba(3,8,26,.34)'; dc.fillRect(0, 0, dark.width, dark.height); dc.globalCompositeOperation = 'destination-out';
    const lit = (x, y, r) => dc.drawImage(glow, (x + 0.5 - r) * q, (y + 0.5 - r) * q, r * 2 * q, r * 2 * q);
    for (const p of V.P) if (p.st === 1) lit(p.rx / T, p.ry / T, 5.2); for (let i = 0; i < W * H; i++) if (w.emb[i]) lit(i % W, i / W | 0, 2.4); for (const f of V.F) if (f.st === 1) lit(f.rx / T, f.ry / T, 2);
    if (w.open) for (const e of w.L.exits) lit(e % W, 1, 5); c.imageSmoothingEnabled = true; c.drawImage(dark, 0, 0, cv.width, cv.height);
    if (w.freeze > 0) { c.fillStyle = 'rgba(160,215,255,' + 0.12 * Math.min(1, w.freeze / 60) + ')'; c.fillRect(0, 0, cv.width, cv.height); }
    for (let n = parts.length - 1; n >= 0; n--) { const p = parts[n]; p[0] += p[2]; p[1] += p[3]; p[3] += p[8]; p[4] -= p[5]; if (p[4] <= 0) { parts.splice(n, 1); continue; } c.globalAlpha = p[4]; c.fillStyle = p[6]; c.fillRect(p[0] * s, p[1] * s, p[7] * s, p[7] * s); } c.globalAlpha = 1;
    // name tags
    c.font = `700 ${Math.max(10 * dpr, s * 0.34)}px ui-rounded, system-ui, sans-serif`; c.textAlign = 'center'; c.lineJoin = 'round';
    for (const p of V.P) if (p.st === 1 && p.name && V.P.length > 1) { const x = Math.min(cv.width - s, Math.max(s, (p.rx / T + 0.5) * s)), y = Math.max(s * 0.4, (p.ry / T - 0.1) * s); c.lineWidth = 3 * dpr; c.strokeStyle = 'rgba(4,10,28,.85)'; c.strokeText(p.name, x, y); c.fillStyle = p.frost ? '#cdf3ff' : COL[p.slot % 6]; c.fillText(p.name, x, y); if (p.slot === me) { c.beginPath(); c.moveTo(x - s * 0.13, y - s * 0.58); c.lineTo(x + s * 0.13, y - s * 0.58); c.lineTo(x, y - s * 0.38); c.fill(); } }
  }
  return { init, size, frame, add, icon, bump: v => { shake = Math.max(shake, v); }, reset: () => { parts = []; key = ''; }, get cw() { return cw; } };
})();
