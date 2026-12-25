// Thawbreakers simulation. Runs on the host, in tests, and (movement only) for client prediction.
const W = 28, H = 16, T = 60;
const AIR = 0, ICE = 1, ROCK = 2, LAD = 3, ROPE = 4, FAKE = 5, BRIT = 6, EXIT = 7, THORN = 8, BELTL = 9, BELTR = 10, VENT = 11, PORT = 12, GATE = 13;
const B = { L: 1, R: 2, U: 4, D: 8, DL: 16, DR: 32, USE: 64, OUT: 128 };
const EXIT_T = 45 * 60, HOLE_T = 380, DIG_LOCK = 9, FALL = 6;
const ix = (x, y) => y * W + x;

function parseLevel(rows) {
  const g = new Array(W * H).fill(AIR), ports = {}, half = {}, embers = [], items = [], spawns = [], foes = [], exits = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const c = (rows[y] || '')[x] || '.', i = ix(x, y);
    if (c === '#') g[i] = ICE; else if (c === '=') g[i] = ROCK; else if (c === 'H') g[i] = LAD;
    else if (c === '-') g[i] = ROPE; else if (c === 'x') g[i] = FAKE; else if (c === 'o') g[i] = BRIT;
    else if (c === 'C') { g[i] = EXIT; if (y === 0) exits.push(i); }
    else if (c === '^') g[i] = THORN; else if (c === '<') g[i] = BELTL; else if (c === '>') g[i] = BELTR; else if (c === 'v') g[i] = VENT; else if (c === 'G') g[i] = GATE;
    else if (c === '1' || c === '2') { g[i] = PORT; if (half[c] === undefined) half[c] = i; else { ports[i] = half[c]; ports[half[c]] = i; } }
    else if (c === '*') embers.push(i); else if (c === 'S') spawns.push(i); else if (c === 'E') foes.push(i);
    else if ('bzwsmdtk'.includes(c)) items.push({ i, k: c });
  }
  return { g, ports, embers, items, spawns, foes, exits };
}

function rnd(w) { // small seeded generator, state kept on the world
  let a = (w.seed = (w.seed + 0x6D2B79F5) | 0);
  a = Math.imul(a ^ (a >>> 15), 1 | a); a = (a + Math.imul(a ^ (a >>> 7), 61 | a)) ^ a;
  return ((a ^ (a >>> 14)) >>> 0) / 4294967296;
}

const hard = t => t === ROCK || t === BELTL || t === BELTR || t === VENT;
const solid = (w, x, y) => {
  if (x < 0 || x >= W || y < 0 || y >= H) return true;
  const i = y * W + x, t = w.g[i];
  return hard(t) || (t === GATE && !w.key) || ((t === ICE || t === BRIT) && !w.hole[i]);
};
const climb = (w, x, y) => {
  if (x < 0 || x >= W || y < 0 || y >= H) return false;
  const t = w.g[y * W + x]; return t === LAD || (t === EXIT && w.open);
};
const cellOf = p => ix(Math.round(p.x / T), Math.round(p.y / T));
const approach = (v, to, s) => v < to ? Math.min(to, v + s) : Math.max(to, v - s);

function canDig(w, cx, cy, d) {
  const x = cx + d, y = cy + 1;
  if (x < 0 || x >= W || y >= H) return false;
  const i = ix(x, y), t = w.g[i], up = w.g[i - W];
  if (up === THORN || up === PORT) return false;
  return (t === ICE || t === BRIT) && !w.hole[i] && !solid(w, x, cy) && !climb(w, x, cy);
}

// Moves one body by one tick. Used unchanged by host, clients and tests.
function stepBody(w, p, b) {
  p.dug = -1; p.mv = 0; p.tp = 0;
  if (!(b & B.U)) p.pl = 0;
  if (p.slow > 0) p.slow--; if (p.shd > 0) p.shd--; if (p.mag > 0) p.mag--;
  if (p.lock > 0) { p.lock--; return; }
  const sp = p.sp || (p.frost ? 5.3 : p.slow > 0 ? 2.8 : p.fast > 0 ? 6.6 : 5);
  if (p.fast > 0) p.fast--;
  const cx = Math.round(p.x / T), cy = Math.round(p.y / T), i = ix(cx, cy);
  const X = cx * T, Y = cy * T, ox = p.x - X, oy = p.y - Y;
  if (p.nf >= 0 && p.nf !== i && !p.out) p.nf = -1;
  if (p.out) { // climbing out of a hole
    p.x = approach(p.x, X, 5); p.y -= 3;
    if (p.y <= p.outY) { p.y = p.outY; p.out = 0; p.nf = ix(cx, Math.round(p.outY / T)); p.nfT = 70; }
    p.mv = 2; return;
  }
  if (p.nfT > 0 && --p.nfT === 0) p.nf = -1;
  const lad = climb(w, cx, cy), rope = w.g[i] === ROPE;
  const inHole = w.hole[i] > 0;
  // frost creatures (and frozen players) always wedge in a melted hole; lantern folk drop through
  const under = solid(w, cx, cy + 1) || climb(w, cx, cy + 1) || !!w.trap[ix(cx, cy + 1)] || (inHole && !!(p.foe || p.frost));
  if (!lad && p.nf !== i && (oy < 0 || (!under && !(rope && oy === 0)))) {
    p.fall = 1;
    if (ox !== 0) { p.x = approach(p.x, X, sp); p.mv = 1; return; }
    p.y = oy < 0 ? Math.min(Y, p.y + FALL) : p.y + FALL;
    return;
  }
  p.fall = 0;
  if (inHole && under && oy === 0) {
    p.trap++;
    const need = p.foe ? 190 : p.frost ? 120 : 100;
    if (p.trap > need && (p.foe || p.frost || (w.hop && (b & B.U))) && !solid(w, cx, cy - 1)) {
      p.out = 1; p.outY = Y - T; p.trap = 0; return;
    }
    if (p.foe || p.frost) { p.x = approach(p.x, X, sp); return; }
  } else p.trap = 0;
  if ((b & 48) && !p.frost && !p.foe && Math.abs(oy) < 16) {
    const d = (b & B.DL) ? -1 : 1;
    p.dir = d;
    if (canDig(w, cx, cy, d)) {
      p.x = X; p.y = Y; p.lock = DIG_LOCK; p.dug = ix(cx + d, cy + 1); w.hole[p.dug] = HOLE_T; return;
    }
  }
  // doorways link two places; moving belts carry whoever stands on them
  if ((b & B.U) && !p.pl && !p.foe && w.g[i] === PORT && w.L.ports[i] !== undefined && oy === 0 && Math.abs(ox) <= 22) {
    const to = w.L.ports[i]; p.x = (to % W) * T; p.y = ((to / W) | 0) * T; p.pl = 1; p.tp = 1; p.goal = -1; return;
  }
  const belt = !p.foe && !lad && oy === 0 && cy + 1 < H ? w.g[i + W] : 0;
  if (belt === BELTL || belt === BELTR) { const e = belt === BELTL ? -1 : 1; if (!solid(w, cx + e, cy)) p.x += e * 2.2; else if (ox * e < 0) p.x = approach(p.x, X, 2.2); }
  if (b & B.U) {
    if (oy > 0 || (lad && !solid(w, cx, cy - 1))) {
      const stop = !lad || solid(w, cx, cy - 1);
      p.y -= sp; if (oy > 0 && stop && p.y < Y) p.y = Y;
      p.x = approach(p.x, X, sp); p.mv = 2; return;
    }
  }
  if (b & B.D) {
    if (oy < 0) { p.y = Math.min(Y, p.y + sp); p.x = approach(p.x, X, sp); p.mv = 2; return; }
    if (!solid(w, cx, cy + 1) && !w.trap[ix(cx, cy + 1)]) { p.y += sp; p.x = approach(p.x, X, sp); p.mv = 2; return; }
  }
  const d = (b & B.R ? 1 : 0) - (b & B.L ? 1 : 0);
  if (d) {
    p.dir = d;
    if (Math.abs(oy) > 15) { p.y = approach(p.y, Y, sp); p.mv = 2; return; }
    p.y = approach(p.y, Y, sp);
    if (solid(w, cx + d, cy)) {
      if (ox * d < 0) { p.x = approach(p.x, X, sp); p.mv = 1; }
    } else { p.x += d * sp; p.mv = 1; }
  } else if (oy !== 0 && !lad) p.y = approach(p.y, Y, sp);
}

// ---------- navigation ----------
// mode 0 = foe (ignores holes), 1 = live with digging, 2 = the untouched map with digging
function navSolid(w, x, y, mode) {
  if (x < 0 || x >= W || y < 0 || y >= H) return true;
  const i = y * W + x, t = w.g[i];
  return hard(t) || (t === GATE && !w.key) || ((t === ICE || t === BRIT) && !(mode === 1 && w.hole[i]));
}
function edges(w, i, mode, cb0) {
  const cb = mode ? (n, h) => { if (w.g[n] !== THORN) cb0(n, h); } : cb0; // thorns only stop lantern folk
  const x = i % W, y = (i / W) | 0, s = (a, b) => navSolid(w, a, b, mode);
  const lad = climb(w, x, y), floor = s(x, y + 1) || climb(w, x, y + 1) || (mode === 1 && w.trap[i + W]);
  if (!lad && !floor && w.g[i] !== ROPE) { cb(i + W, 'f'); return; }
  if (!s(x - 1, y)) cb(i - 1, 'l');
  if (!s(x + 1, y)) cb(i + 1, 'r');
  if (lad && !s(x, y - 1)) cb(i - W, 'u');
  if (!s(x, y + 1) && !(mode === 1 && w.trap[i + W])) cb(i + W, 'd');
  if (mode && w.g[i] === PORT && w.L.ports[i] !== undefined) cb(w.L.ports[i], 'p');
  if (mode) for (const d of [-1, 1]) {
    const a = x + d, j = ix(a, y + 1);
    if (a < 0 || a >= W || y + 2 >= H) continue;
    if ((w.g[j] === ICE || w.g[j] === BRIT) && s(a, y + 1) && !s(a, y) && !climb(w, a, y) && !s(a, y + 2) && w.g[j - W] !== THORN && w.g[j - W] !== PORT) cb(j, d < 0 ? 'q' : 'e');
  }
}
const _prev = new Int32Array(W * H), _how = new Array(W * H), _q = new Int32Array(W * H);
// Breadth-first search. Returns {to, step:[cell, how]} for the first goal found, else the reached cell nearest to `near`.
function route(w, from, mode, isGoal, avoid, near) {
  _prev.fill(-1); _prev[from] = from; let h = 0, t = 0, best = -1, bd = 1e9; _q[t++] = from;
  const back = to => { let c = to, n = 1; while (_prev[c] !== from) { c = _prev[c]; n++; } return { to, step: [c, _how[c]], n }; };
  while (h < t) {
    const c = _q[h++];
    if (c !== from && isGoal(c)) return back(c);
    if (near >= 0 && c !== from) { const dd = Math.abs(c % W - near % W) + 1.5 * Math.abs(((c / W) | 0) - ((near / W) | 0)); if (dd < bd) { bd = dd; best = c; } }
    edges(w, c, mode, (n, how) => { if (_prev[n] < 0 && !(avoid && avoid[n])) { _prev[n] = c; _how[n] = how; _q[t++] = n; } });
  }
  return best >= 0 ? Object.assign(back(best), { partial: true }) : null;
}
function reachable(w, from, mode) {
  const seen = new Uint8Array(W * H), q = [from]; seen[from] = 1;
  while (q.length) edges(w, q.pop(), mode, n => { if (!seen[n]) { seen[n] = 1; q.push(n); } });
  return seen;
}

// ---------- world ----------
const DIFF = { chill: { sp: 2.1, hearts: 6, foes: -1 }, normal: { sp: 2.8, hearts: 4, foes: 0 }, fierce: { sp: 3.5, hearts: 3, foes: 1 } };

function mkWorld(level, o) {
  const L = parseLevel(level.rows), d = DIFF[o.diff] || DIFF.normal, vs = o.mode !== 'coop';
  const w = {
    mode: o.mode, diff: o.diff || 'normal', teams: !!o.teams, L, g: L.g.slice(), hole: new Uint16Array(W * H), own: new Int8Array(W * H).fill(-1), brit: new Uint8Array(W * H),
    trap: new Uint8Array(W * H + W), emb: new Uint8Array(W * H), items: L.items.map(a => ({ ...a })), P: [], F: [], open: false, hop: vs,
    t: 0, pre: 150, seed: (o.seed | 0) || 1, ver: 1, ev: [], over: null, freeze: 0, exitT: 0, key: false, clouds: [], decoy: null, snares: [], burn: [], left: o.time ? o.time * 60 : (o.mode === 'rush' ? 150 : 120) * 60,
    hearts: d.hearts + Math.max(0, o.players.length - 1), total: 0
  };
  for (const i of L.embers) w.emb[i] = 1;
  w.total = L.embers.length;
  w.key = true; w.safe = reachable(w, L.spawns[0], 2); w.key = !L.items.some(a => a.k === 'k');
  if (vs) for (let i = 0; i < W * H; i++) if (w.g[i] === EXIT) w.g[i] = AIR;
  // give everyone a spot of their own beside the start
  const starts = L.spawns.slice(), clear = c => w.safe[c] && w.g[c] === AIR && !w.emb[c] && !starts.includes(c) && !w.items.some(a => a.i === c) && navSolid(w, c % W, ((c / W) | 0) + 1, 0) && (w.g[c + W] === ICE || w.g[c + W] === ROCK);
  for (let k = 0; starts.length < o.players.length && k < 40; k++) { const s = L.spawns[k % L.spawns.length], ring = 1 + ((k / L.spawns.length / 2) | 0), d = ((k / L.spawns.length) | 0) % 2 ? -ring : ring, x = s % W + d; if (x >= 0 && x < W && clear(s + d)) starts.push(s + d); }
  o.players.forEach((q, n) => {
    const p = { id: q.id, slot: q.slot, bot: !!q.bot, score: 0, got: 0, traps: 0, falls: 0, frost: 0, item: '', st: 1, sh: 150, wait: 0 };
    p.home = starts[n % starts.length]; resetBody(p, p.home); w.P.push(p);
  });
  if (o.mode === 'frost') {
    const n = w.P.length >= 5 ? 2 : 1, pool = w.P.slice();
    for (let k = 0; k < n && pool.length > 1; k++) pool.splice((rnd(w) * pool.length) | 0, 1)[0].frost = 1;
  } else {
    let fs = L.foes.slice(), n = fs.length + d.foes;
    if (o.mode === 'rush') n = Math.min(2 + d.foes, fs.length + 1);
    else if (w.P.length > 3) n++;
    n = Math.max(o.nofoes ? 0 : 1, n); if (o.nofoes || !fs.length) n = 0;
    for (let k = 0; k < n; k++) {
      const kind = level.mon ? level.mon[k % level.mon.length] : k % 3, bs = d.sp * [1, 0.92, 1, 0.74, 0.82, 0.62, 0.86][kind];
      const f = { id: k, foe: 1, kind, sp: bs, bs, home: fs[k % fs.length], st: 1, wait: 0, has: 0, goal: -1 };
      resetBody(f, f.home); if (k >= fs.length) f.lock = 90; w.F.push(f);
    }
  }
  return w;
}
function resetBody(p, i) {
  p.x = (i % W) * T; p.y = ((i / W) | 0) * T; p.dir = 1; p.lock = 0; p.fast = 0; p.trap = 0; p.out = 0; p.outY = 0;
  p.nf = -1; p.nfT = 0; p.fall = 0; p.mv = 0; p.dug = -1; p.goal = -1; p.pu = 0; p.blk = 0;
  p.slow = 0; p.shd = 0; p.mag = 0; p.pl = 0; p.tp = 0; p.wind = 0; p.ch = 0; p.rest = 0; p.bt = 0; p.mk = -1;
}
const emit = (w, k, x, y, a) => w.ev.push([k, Math.round(x), Math.round(y), a === undefined ? -1 : a]);

function dropEmber(w, i, n) { // scatter n embers near cell i, only where someone can stand and reach them
  let put = 0; const seen = reachable(w, i, 0), c = [];
  for (let j = 0; j < W * H; j++) if (seen[j] && w.safe[j] && w.g[j] !== THORN && w.g[j] !== PORT && !w.emb[j] && !w.hole[j] && !navSolid(w, j % W, (j / W) | 0, 0) && ((j / W) | 0) < H - 1 && navSolid(w, j % W, ((j / W) | 0) + 1, 0))
    c.push([Math.abs(j % W - i % W) + 2 * Math.abs(((j / W) | 0) - ((i / W) | 0)), j]);
  c.sort((a, b) => a[0] - b[0]);
  for (const [, j] of c) { if (put >= n) break; w.emb[j] = 1; put++; }
  if (put) w.ver++;
  return put;
}

function hurt(w, p, why, by) {
  if (p.st !== 1) return;
  if (p.shd > 0 && why !== 'ice' && why !== 'out') { p.shd = 0; p.sh = 100; emit(w, 'h', p.x, p.y, p.slot); return; }
  p.falls++; emit(w, 'x', p.x, p.y, p.slot);
  const killer = by >= 0 ? w.P.find(q => q.slot === by) : null;
  if (killer && killer !== p && w.mode !== 'coop') { killer.traps++; w.ev.push(['k', by, p.slot, why === 'ice' ? 1 : 0]); }
  p.st = 0; p.wait = 130; p.item = p.item; p.trap = 0; p.out = 0;
  if (w.mode === 'coop') {
    w.hearts--; w.ver++;
    if (w.hearts < 0) { w.hearts = 0; }
  } else if (w.mode === 'rush') {
    const lose = Math.ceil(p.score * 0.4); p.score -= lose;
    if (lose) dropEmber(w, cellOf(p), Math.min(lose, 8));
  }
}

function makeHole(w, i, by) {
  if (w.g[i] !== ICE && w.g[i] !== BRIT) return;
  if (!w.hole[i]) emit(w, 'd', (i % W) * T, ((i / W) | 0) * T, by);
  w.hole[i] = HOLE_T; w.own[i] = by; startle(w, i);
}
// drifters hate the flash of melting: it stuns them for a moment
function startle(w, i) { for (const f of w.F) if (f.kind === 5 && f.st === 1 && Math.hypot(f.x - (i % W) * T, f.y - ((i / W) | 0) * T) < 2.8 * T) { f.lock = Math.max(f.lock, 130); emit(w, 't', f.x, f.y); } }
function grab(w, p, i) {
  w.emb[i] = 0; w.ver++; p.score++; p.got++; emit(w, 'e', (i % W) * T, ((i / W) | 0) * T, p.slot);
  if (w.mode === 'frost') p.score += 2;
}
// steam vents: on for 75 ticks out of every 260, each with its own beat
const ventPhase = (w, i) => (w.t + i * 53) % 260;
const ventOn = (w, i, ahead) => { const q = (ventPhase(w, i) + (ahead || 0)) % 260; return q >= 185; };
function hot(w, c, ahead) { for (let k = 1; k < 3; k++) { const j = c + W * k; if (j >= W * H) return false; if (w.g[j] === VENT) return ventOn(w, j, ahead); if (solid(w, j % W, (j / W) | 0)) return false; } return false; }

function useItem(w, p) {
  const k = p.item; if (!k) return; p.item = '';
  emit(w, 'u' + k, p.x, p.y, p.slot);
  if (k === 'w') p.fast = 480;
  if (k === 's') p.shd = 900;
  if (k === 'm') p.mag = 420;
  if (k === 'd') w.decoy = { i: cellOf(p), t: 420 };
  if (k === 't') w.snares.push({ i: cellOf(p), o: p.slot });
  if (k === 'z') {
    w.freeze = 300;
    if (w.mode !== 'coop') for (const q of w.P) if (q !== p && q.st === 1 && !(w.teams && q.slot % 2 === p.slot % 2)) q.lock = Math.max(q.lock, 110);
  }
  if (k === 'b') {
    const cx = Math.round(p.x / T), cy = Math.round(p.y / T);
    for (let y = cy - 2; y <= cy + 2; y++) for (let x = cx - 3; x <= cx + 3; x++) {
      if (x < 0 || x >= W || y < 0 || y >= H || (x === cx && y > cy) || (x - cx) ** 2 + (y - cy) ** 2 > 10) continue;
      if (!solid(w, x, y)) continue;
      const above = y > 0 && climb(w, x, y - 1); if (!above) makeHole(w, ix(x, y), p.slot);
    }
    for (let i = 0; i < W * H; i++) if (w.g[i] === THORN && Math.hypot(i % W - cx, ((i / W) | 0) - cy) < 3.4) { w.g[i] = AIR; w.burn.push(i); w.ver++; emit(w, 'f', (i % W) * T, ((i / W) | 0) * T, i); }
    const push = q => { if (q !== p && q.st === 1 && Math.hypot(q.x - p.x, q.y - p.y) < 3.2 * T) q.lock = Math.max(q.lock, 80); };
    w.F.forEach(push); if (w.mode !== 'coop') w.P.forEach(push);
  }
}

// ---------- minds ----------
const prey = w => w.decoy ? [{ x: (w.decoy.i % W) * T, y: ((w.decoy.i / W) | 0) * T, dir: 0, st: 1 }] : w.P.filter(p => p.st === 1 && p.sh <= 0);
function nearest(l, f) { let b = null, d = 1e9; for (const p of l) { const q = Math.abs(p.x - f.x) + Math.abs(p.y - f.y); if (q < d) { d = q; b = p; } } return b; }
// Drifters float through open air, straight at whoever is closest.
function drift(w, f) {
  const gx = (f.goal % W) * T, gy = ((f.goal / W) | 0) * T;
  if (f.goal >= 0 && Math.abs(f.x - gx) <= f.sp && Math.abs(f.y - gy) <= f.sp) { f.x = gx; f.y = gy; f.goal = -1; }
  if (f.goal < 0) {
    const c = cellOf(f), t = nearest(prey(w), f), to = t ? cellOf(t) : -1; _prev.fill(-1); _prev[c] = c; let h = 0, q = 0, hit = -1; _q[q++] = c;
    while (h < q && hit < 0) { const i = _q[h++], x = i % W, y = (i / W) | 0; if (i === to) { hit = i; break; } for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!navSolid(w, x + a, y + b, 0) && _prev[ix(x + a, y + b)] < 0) { _prev[ix(x + a, y + b)] = i; _q[q++] = ix(x + a, y + b); } }
    if (hit >= 0 && hit !== c) { while (_prev[hit] !== c) hit = _prev[hit]; f.goal = hit; } else if (hit < 0 && q > 1) f.goal = _q[1 + ((rnd(w) * Math.min(4, q - 1)) | 0)];
    if (f.goal >= 0 && Math.abs(f.goal % W - c % W) + Math.abs(((f.goal / W) | 0) - ((c / W) | 0)) !== 1) f.goal = -1;
  }
  if (f.goal >= 0) { const a = (f.goal % W) * T, b = ((f.goal / W) | 0) * T; if (a !== f.x) f.dir = a < f.x ? -1 : 1; f.x = approach(f.x, a, f.sp); f.y = approach(f.y, b, f.sp); f.mv = 1; }
}
// Habits of the later creatures. Returns input bits to force, or -1 to let the ordinary chase decide.
function habit(w, f) {
  if (f.kind === 3 && !f.trap && ++f.bt > 330) { f.bt = 0; w.clouds.push({ x: f.x, y: f.y, t: 270 }); emit(w, 'q', f.x, f.y); }
  if (f.kind === 4) {
    f.sp = f.bs; if (f.trap || f.fall || f.out) { f.ch = f.wind = 0; return -1; }
    if (f.wind > 0) { if (--f.wind === 0) f.ch = 58; f.goal = -1; f.mv = 0; return 0; }
    if (f.ch > 0) { f.ch--; f.sp = 6.3; f.goal = -1; const cx = Math.round(f.x / T), cy = Math.round(f.y / T); if (solid(w, cx + f.dir, cy) && (f.x - cx * T) * f.dir >= 0) f.ch = 0; if (!f.ch) f.rest = 110; return f.dir < 0 ? B.L : B.R; }
    if (f.rest > 0) f.rest--;
    else for (const p of prey(w)) {
      const dx = p.x - f.x, cy = Math.round(f.y / T); if (Math.abs(p.y - f.y) > 12 || Math.abs(dx) > 7 * T || Math.abs(dx) < 1.6 * T) continue;
      const d = Math.sign(dx); let ok = true; for (let x = Math.round(f.x / T); x !== Math.round(p.x / T); x += d) if (solid(w, x, cy)) ok = false;
      if (ok) { f.dir = d; f.wind = 36; emit(w, 'a', f.x, f.y); return 0; }
    }
  }
  if (f.kind === 6) {
    if (f.trap || f.out) { f.bt = 0; f.mk = -1; return -1; } f.bt++;
    if (f.bt === 390) { const t = nearest(prey(w), f), c = t ? cellOf(t) : -1; if (c >= 0 && navSolid(w, c % W, ((c / W) | 0) + 1, 0) && !w.hole[c + W] && !w.hole[c]) f.mk = c; else f.bt = 330; }
    if (f.bt >= 460) { if (f.mk >= 0) { const c = f.mk; emit(w, 'v', f.x, f.y); resetBody(f, c); f.lock = 34; emit(w, 'v', f.x, f.y); } f.bt = 0; f.mk = -1; return 0; }
  }
  return -1;
}
function foeMind(w, f) {
  if (f.fall || f.out || f.trap) { f.goal = -1; return 0; }
  const c = cellOf(f), gx = (f.goal % W) * T, gy = ((f.goal / W) | 0) * T;
  if (f.goal >= 0) {
    if (Math.abs(f.x - gx) <= f.sp && Math.abs(f.y - gy) <= f.sp) { f.x = gx; f.y = gy; f.last = f.from; f.goal = -1; }
    else if (Math.abs(f.goal % W - c % W) + Math.abs(((f.goal / W) | 0) - ((c / W) | 0)) > 1) f.goal = -1;
  }
  if (f.goal < 0) {
    const cx = c % W, cy = (c / W) | 0;
    if (f.x !== cx * T || f.y !== cy * T) { f.goal = c; f.from = c; return bitsTo(f, c); }
    const alive = prey(w);
    let r = null;
    if (alive.length) {
      const at = new Set(alive.map(cellOf));
      const wander = f.kind === 2 && !alive.some(p => Math.abs(p.x - f.x) + Math.abs(p.y - f.y) < 8 * T);
      if (f.kind === 1) alive.forEach(p => { // cutter: aims ahead of its prey
        let q = cellOf(p); const far = Math.abs(p.x - f.x) + Math.abs(p.y - f.y) > 5 * T;
        for (let k = 0; far && k < 3; k++) { const n = q + p.dir; if (((n / W) | 0) !== ((q / W) | 0) || navSolid(w, n % W, (n / W) | 0, 0)) break; q = n; }
        at.add(q);
      });
      let near = -1, nd = 1e9;
      for (const p of alive) { const dd = Math.abs(p.x - f.x) + Math.abs(p.y - f.y); if (dd < nd) { nd = dd; near = cellOf(p); } }
      if (!wander && !at.has(c)) r = route(w, c, 0, i => at.has(i), null, near);
      else if (!wander) { const p = alive.find(q => cellOf(q) === c); if (p) return (p.x < f.x ? B.L : p.x > f.x ? B.R : 0) | (p.y < f.y ? B.U : p.y > f.y ? B.D : 0); }
    }
    if (r) f.goal = r.step[0];
    else {
      const o = []; edges(w, c, 0, n => o.push(n));
      const fresh = o.filter(n => n !== f.last); const l = fresh.length ? fresh : o;
      if (l.length) f.goal = l[(rnd(w) * l.length) | 0];
    }
    f.from = c;
    // foes queue instead of overlapping, for a while
    if (f.goal >= 0 && f.blk < 45 && w.F.some(o => o !== f && o.st === 1 && !o.trap && cellOf(o) === f.goal)) { f.blk++; f.goal = -1; return 0; }
    f.blk = Math.max(0, f.blk - 5);
  }
  return f.goal >= 0 ? bitsTo(f, f.goal) : 0;
}
function bitsTo(e, i) {
  const gx = (i % W) * T, gy = ((i / W) | 0) * T;
  return (gx < e.x ? B.L : gx > e.x ? B.R : 0) | (gy < e.y ? B.U : gy > e.y ? B.D : 0);
}

function botMind(w, p) {
  if (p.st !== 1 || p.lock || p.fall || p.out) { if (p.fall) p.goal = -1; return 0; }
  if (w.hop && p.trap) return p.trap > 100 ? B.U : 0;
  const c = cellOf(p), cx = c % W, cy = (c / W) | 0, sp = p.fast ? 6.6 : p.frost ? 5.3 : 5;
  const threats = w.F.filter(f => f.st === 1 && !f.trap && !w.freeze && !(f.lock > 30)).concat(p.frost ? [] : w.P.filter(q => q.frost && q.st === 1 && !q.trap));
  // trap a chaser that is closing in on the same floor
  if (!p.frost && p.sh < 40) for (const f of threats) {
    const fy = Math.round(f.y / T), dx = f.x / T - p.x / T, d = Math.sign(dx);
    if (fy === cy && Math.abs(dx) < 4 && Math.abs(dx) > 1.55 && canDig(w, cx, cy, d)) {
      let clear = true; for (let x = cx + d; x !== Math.round(f.x / T); x += d) if (solid(w, x, cy)) clear = false;
      if (clear) { p.goal = -1; return d < 0 ? B.DL : B.DR; }
    }
  }
  if (p.item && (('wm'.includes(p.item)) || threats.some(f => Math.abs(f.x - p.x) + Math.abs(f.y - p.y) < 2.4 * T)) && !p.pu) return B.USE;
  const G = p.goal >= 0 ? [(p.goal % W) * T, ((p.goal / W) | 0) * T] : null;
  if (G) {
    if (Math.abs(p.x - G[0]) <= sp && Math.abs(p.y - G[1]) <= sp) { p.x = G[0]; p.y = G[1]; p.goal = -1; }
    else if (Math.abs(p.goal % W - cx) + Math.abs(((p.goal / W) | 0) - cy) > 1 || --p.gt < 0) p.goal = -1;
  }
  if (p.goal < 0) {
    if (p.x !== cx * T || p.y !== cy * T) { p.goal = c; p.gt = 40; p.how = ''; return bitsTo(p, c); }
    const bad = new Uint8Array(W * H);
    for (const f of threats) {
      const fx = Math.round(f.x / T), fy = Math.round(f.y / T);
      for (let y = fy - 1; y <= fy + 1; y++) for (let x = fx - 2; x <= fx + 2; x++) if (x >= 0 && x < W && y >= 0 && y < H && ix(x, y) !== c) bad[ix(x, y)] = 1;
    }
    let goal;
    if (p.frost) { const at = new Set(w.P.filter(q => !q.frost && q.st === 1 && q.sh <= 0).map(cellOf)); goal = i => at.has(i); }
    else if (w.open) goal = i => i < W && w.g[i] === EXIT;
    else { // leave an ember to a nearer teammate
      const others = w.P.filter(q => q !== p && q.st === 1 && !q.frost && w.mode === 'coop');
      const mine = i => !others.some(q => Math.abs(q.x / T - i % W) + 2 * Math.abs(q.y / T - ((i / W) | 0)) + 2 < Math.abs(cx - i % W) + 2 * Math.abs(cy - ((i / W) | 0)));
      goal = i => w.emb[i] && mine(i);
      if (!route(w, c, 1, goal, bad, -1)) goal = i => w.emb[i] || w.items.some(t => t.i === i);
    }
    let r = route(w, c, 1, goal, bad, -1) || route(w, c, 1, goal, null, -1);
    if (!r || (threats.length && bad[r.step[0]])) { // run away
      let best = null, bs = -1;
      edges(w, c, 1, (n, how) => {
        if (how === 'q' || how === 'e') return;
        const m = Math.min(...threats.map(f => Math.abs(f.x / T - n % W) + 1.5 * Math.abs(f.y / T - ((n / W) | 0))), 99) + rnd(w) * 0.4;
        if (m > bs) { bs = m; best = [n, how]; }
      });
      if (best && (threats.length || rnd(w) < 0.05)) r = { step: best }; else if (!r) return 0;
    }
    p.goal = r.step[0]; p.how = r.step[1]; p.gt = 60;
  }
  if (p.how === 'p') { p.goal = -1; p.how = ''; return p.x === cx * T ? B.U : 0; }
  if (p.goal !== c && !hot(w, c, 0) && p.x === cx * T && (hot(w, p.goal, 0) || hot(w, p.goal, 34))) { p.gt = 60; return 0; } // wait for the steam
  if (p.how === 'q' || p.how === 'e') {
    const d = p.how === 'q' ? -1 : 1, hx = cx + d;
    if (p.goal === ix(hx, cy + 1) && !w.hole[p.goal]) return d < 0 ? B.DL : B.DR;
    p.goal = ix(hx, cy); p.how = ''; p.gt = 40;
  }
  return bitsTo(p, p.goal);
}

// ---------- one tick ----------
function applyInput(w, p, b) { // everything a player's own input does; safe to call 0..n times per tick
  if (p.st !== 1) return;
  stepBody(w, p, b);
  if (p.dug >= 0) { makeHole2(w, p); }
  if (p.tp) emit(w, 'p', p.x, p.y, p.slot);
  if ((b & B.USE) && !p.pu) useItem(w, p);
  p.pu = b & B.USE ? 1 : 0;
  if ((b & B.OUT) && w.mode === 'coop' && !w.pre) hurt(w, p, 'out', -1);
  if (w.pre || p.st !== 1) return;
  const i = cellOf(p);
  if (w.emb[i] && !p.frost && Math.abs(p.x - (i % W) * T) < 26 && Math.abs(p.y - ((i / W) | 0) * T) < 26) {
    grab(w, p, i);
  }
  if (p.mag > 0 && !p.frost && w.t % 5 === 0) for (let j = 0; j < W * H; j++) if (w.emb[j] && Math.hypot((j % W) * T - p.x, ((j / W) | 0) * T - p.y) < 3.3 * T) { grab(w, p, j); break; }
  const kk = w.items.findIndex(t => t.i === i && t.k === 'k'); if (kk >= 0) { w.items.splice(kk, 1); w.key = true; w.ver++; emit(w, 'y', p.x, p.y, p.slot); }
  if (!p.item) { const k = w.items.findIndex(t => t.i === i && t.k !== 'k'); if (k >= 0) { p.item = w.items[k].k; w.items.splice(k, 1); w.ver++; emit(w, 'i', p.x, p.y, p.slot); } }
}
function makeHole2(w, p) { startle(w, p.dug); w.own[p.dug] = p.slot; emit(w, 'd', (p.dug % W) * T, ((p.dug / W) | 0) * T, p.slot); }

function stepWorld(w, input) { // input(p) => array of input bitmasks to apply to p this tick
  if (w.over) { w.t++; return; }
  if (w.pre > 0) { w.pre--; w.t++; if (!w.pre) w.ev.push(['g', 0, 0, 0]); return; }
  w.t++;
  // refreeze
  for (let i = 0; i < W * H; i++) if (w.hole[i] && --w.hole[i] === 0) {
    const by = w.own[i]; w.own[i] = -1; w.brit[i] = 0; w.ev.push(['r', (i % W) * T, ((i / W) | 0) * T, -1]);
    for (const p of w.P) if (p.st === 1 && cellOf(p) === i) hurt(w, p, 'ice', by);
    for (const f of w.F) if (f.st === 1 && cellOf(f) === i) {
      emit(w, 's', f.x, f.y, by); f.st = 0; f.wait = 160;
      const k = w.P.find(p => p.slot === by); if (k) { k.traps++; if (w.mode === 'rush') k.score += 2; }
    }
  }
  w.trap.fill(0);
  for (const f of w.F) if (f.st === 1 && f.trap) w.trap[cellOf(f)] = 1;
  for (const p of w.P) if (p.st === 1 && p.frost && p.trap) w.trap[cellOf(p)] = 1;
  for (const p of w.P) {
    if (p.st === 0) {
      if (--p.wait <= 0 && !(w.mode === 'coop' && w.hearts <= 0)) {
        let h = p.home; const spots = w.L.spawns;
        if (w.mode !== 'coop') { let bd = -1; for (const s of spots) { const m = Math.min(99, ...w.F.concat(w.P.filter(q => q !== p)).filter(q => q.st === 1).map(q => Math.abs(q.x / T - s % W) + Math.abs(q.y / T - ((s / W) | 0)))); if (m > bd) { bd = m; h = s; } } }
        resetBody(p, h); p.st = 1; p.sh = 140; emit(w, 'b', p.x, p.y, p.slot);
      }
      continue;
    }
    if (p.st !== 1) continue;
    if (p.sh > 0) p.sh--;
    for (const b of p.bot ? [botMind(w, p)] : input(p)) applyInput(w, p, b);
    if (p.st === 1) {
      const c = cellOf(p);
      if (p.sh <= 0 && ((w.g[c] === THORN && Math.abs(p.x - (c % W) * T) < 24 && Math.abs(p.y - ((c / W) | 0) * T) < 30) || hot(w, c, 0))) hurt(w, p, 'trap', -1);
      if (!p.frost) for (const q of w.clouds) if (Math.abs(q.x - p.x) < 1.4 * T && Math.abs(q.y - p.y) < 1.1 * T) p.slow = Math.max(p.slow, 24);
    }
    // brittle ice gives way under weight
    if (p.st === 1 && !p.fall) {
      const c = cellOf(p), u = c + W;
      if (u < W * H && w.g[u] === BRIT && !w.hole[u] && Math.abs(p.y - ((c / W) | 0) * T) < 4 && ++w.brit[u] > 26) makeHole(w, u, -1);
    }
  }
  for (let k = w.clouds.length - 1; k >= 0; k--) if (--w.clouds[k].t <= 0) w.clouds.splice(k, 1);
  if (w.decoy && --w.decoy.t <= 0) w.decoy = null;
  for (let k = w.snares.length - 1; k >= 0; k--) {
    const q = w.snares[k], v = w.F.concat(w.mode === 'coop' ? [] : w.P.filter(p => p.slot !== q.o && !(w.teams && p.slot % 2 === q.o % 2))).find(f => f.st === 1 && !(f.lock > 0) && !f.trap && cellOf(f) === q.i);
    if (!v) continue; w.snares.splice(k, 1); v.lock = v.foe ? 280 : 120; v.ch = 0; v.wind = 0; emit(w, 'j', v.x, v.y); if (v.has) { v.has = 0; v.full = 500; dropEmber(w, cellOf(v), 1); }
  }
  if (w.freeze > 0) w.freeze--;
  else for (const f of w.F) {
    if (f.st === 0) { if (--f.wait <= 0) { const L = w.L.foes; resetBody(f, L[(rnd(w) * L.length) | 0]); f.st = 1; f.lock = 50; emit(w, 'n', f.x, f.y); } continue; }
    if (f.lock) { f.lock--; continue; }
    if (f.kind === 5) { drift(w, f); continue; }
    const was = f.trap, hb = habit(w, f); if (f.lock) continue;
    if (!(f.wind > 0)) stepBody(w, f, hb >= 0 ? hb : foeMind(w, f));
    if (!was && f.trap) emit(w, 't', f.x, f.y);
    const c = cellOf(f);
    if (f.has && (f.trap || w.L.embers.length === 0)) { const up = c - W; if (up >= 0 && !w.emb[up] && !solid(w, up % W, (up / W) | 0)) { w.emb[up] = 1; f.has = 0; w.ver++; } else if (dropEmber(w, Math.max(0, up), 1)) f.has = 0; if (!f.has) { f.full = 360; emit(w, 'l', f.x, f.y - T); } }
    else if (f.full > 0) f.full--;
    else if (w.mode === 'coop' && !f.has && !f.trap && !f.fall && w.emb[c] && f.pick !== c && !w.hole[c + W]) { f.pick = c; if (rnd(w) < 0.22) { w.emb[c] = 0; f.has = 1; w.ver++; } }
    else if (!w.emb[c]) f.pick = -1;
  }
  // a foe that shattered while carrying gives its ember back
  for (const f of w.F) if (f.st === 0 && f.has) { f.has = 0; if (!dropEmber(w, cellOf(f) - W, 1)) dropEmber(w, w.P[0].home, 1); }
  // contact
  const hit = (a, b) => Math.abs(a.x - b.x) < 34 && Math.abs(a.y - b.y) < 40;
  if (!w.freeze) for (const f of w.F) if (f.st === 1 && !f.trap && !f.out && !(f.lock > 0)) for (const p of w.P) if (p.st === 1 && p.sh <= 0 && hit(f, p)) hurt(w, p, 'foe', -1);
  if (w.mode === 'frost') {
    for (const f of w.P) if (f.frost && f.st === 1 && !f.trap && !f.lock && f.sh <= 0) for (const p of w.P) if (!p.frost && p.st === 1 && p.sh <= 0 && f.frost && hit(f, p)) {
      if (p.shd > 0) { p.shd = 0; p.sh = 100; emit(w, 'h', p.x, p.y, p.slot); continue; }
      f.frost = 0; f.sh = 120; f.traps++; f.score += 5; p.frost = 1; p.lock = 100; p.sh = 100; p.falls++; p.item = ''; p.goal = -1; f.goal = -1; w.ev.push(['c', f.slot, p.slot, 0]); break;
    }
    for (const p of w.P) if (!p.frost && p.st === 1 && w.t % 60 === 0) p.score++;
  }
  // rules
  if (w.mode === 'coop') {
    if (!w.open) {
      let n = 0; for (let i = 0; i < W * H; i++) n += w.emb[i];
      if (!n && !w.F.some(f => f.has)) { w.open = true; w.ver++; w.ev.push(['o', 0, 0, 0]); }
    } else {
      for (const p of w.P) if (p.st === 1 && cellOf(p) < W && w.g[cellOf(p)] === EXIT && p.y <= 6) { p.st = 2; emit(w, 'w', p.x, p.y, p.slot); }
      const out = w.P.filter(p => p.st === 2).length, humansLeft = w.P.some(p => p.st !== 2 && !p.bot);
      if (out) { w.exitT++; const noneComing = w.hearts <= 0 && w.P.every(p => p.st !== 1); // whoever is left has no hearts to return with
        if (out === w.P.length || !humansLeft || noneComing || w.exitT > EXIT_T) w.over = { win: 1, t: w.t }; }
    }
    if (!w.over && w.hearts <= 0 && !w.P.some(p => p.st === 1 || p.st === 2)) w.over = { win: 0, t: w.t };
  } else {
    if (w.t % (w.mode === 'rush' ? 45 : 120) === 0) {
      let n = 0; for (let i = 0; i < W * H; i++) n += w.emb[i];
      const want = Math.min(w.total, w.mode === 'rush' ? 10 + w.P.length * 2 : 8);
      if (n < want) { const c = w.L.embers.filter(i => !w.emb[i] && !w.P.some(p => cellOf(p) === i)); if (c.length) { w.emb[c[(rnd(w) * c.length) | 0]] = 1; w.ver++; } }
    }
    if (w.t % 540 === 0 && w.items.length < 3) {
      const c = w.L.embers.filter(i => !w.emb[i] && !w.items.some(t => t.i === i)); if (c.length) { w.items.push({ i: c[(rnd(w) * c.length) | 0], k: 'bzwsmdt'[(rnd(w) * 7) | 0] }); w.ver++; }
    }
    if (--w.left <= 0) w.over = { win: 1, t: w.t };
  }
}

// ---------- level checks and the endless generator ----------
// every cell from which all of the targets can be reached (searches backwards from each target)
function canReach(w, targets) {
  const back = Array.from({ length: W * H }, () => []); for (let i = 0; i < W * H; i++) if (!navSolid(w, i % W, (i / W) | 0, 2) || w.g[i] === ICE || w.g[i] === BRIT) edges(w, i, 2, n => back[n].push(i));
  const ok = new Uint8Array(W * H).fill(1);
  for (const t of targets) { const seen = new Uint8Array(W * H), q = [].concat(t); for (const a of q) seen[a] = 1; while (q.length) for (const n of back[q.pop()]) if (!seen[n]) { seen[n] = 1; q.push(n); } for (let i = 0; i < W * H; i++) ok[i] &= seen[i]; }
  return ok;
}
function checkLevel(rows) {
  const bad = []; if (rows.length !== H) bad.push('rows ' + rows.length);
  rows.forEach((r, y) => { if (r.length !== W) bad.push('row ' + y + ' is ' + r.length); });
  const w = mkWorld({ rows }, { mode: 'coop', nofoes: 1, players: [{ id: 0, slot: 0 }] }), L = w.L;
  if (!L.spawns.length || !L.embers.length || !L.exits.length) return bad.concat('missing spawn, ember or exit');
  const all = (R, l) => l.every(e => R[e]); let stuck = 0; const seen = new Set();
  const note = i => { stuck++; seen.add((i % W) + ',' + ((i / W) | 0)); };
  const key = L.items.filter(a => a.k === 'k').map(a => a.i);
  if (key.length) { // before the key is found: it must be reachable from anywhere you can get to
    w.key = false; const R = reachable(w, L.spawns[0], 2); if (!all(R, key)) bad.push('key unreachable'); if (all(R, L.embers)) bad.push('gate guards nothing');
    if (!bad.length) { const ok = canReach(w, key); for (let i = 0; i < W * H; i++) if (R[i] && !ok[i]) note(i); }
  } else if (L.g.includes(GATE)) bad.push('gate without key');
  w.key = true; const R = reachable(w, L.spawns[0], 2), w2 = Object.assign({}, w, { open: true });
  for (const s of L.spawns.concat(L.foes)) if (navSolid(w, s % W, (s / W) | 0, 2)) bad.push('spawn inside wall');
  for (const e of L.embers) if (!R[e]) bad.push('ember unreachable ' + e % W + ',' + ((e / W) | 0));
  if (!L.exits.some(e => reachable(w2, L.spawns[0], 2)[e])) bad.push('exit unreachable');
  if (!bad.length) { const ok = canReach(w, L.embers), out = canReach(w2, [L.exits.slice()]); for (let i = 0; i < W * H; i++) if (R[i] && (!ok[i] || !out[i])) note(i); }
  return Object.assign(bad, { stuck, stuckAt: [...seen].slice(0, 12) });
}

const good = rows => { const c = checkLevel(rows); return !c.length && c.stuck === 0; };
// Builds a level that is proven finishable. o: biome, style, obs {thorn, belt, vent, port, gate}, items, foes, embers, mon
function genLevel(seed, depth, o) {
  if (!o) { // endless: a new biome every ten depths, with everything mixed in
    const b = ((depth - 1) / 10 | 0) % 5, k = 1 + (depth % 3), pool = [[0, 1, 2], [3, 0, 1], [4, 3, 0], [5, 4, 1], [6, 5, 4]][b];
    o = { biome: b, style: depth % 5, obs: { thorn: b > 0 || depth > 5 ? k : 0, belt: (depth + b) % 3 === 0 ? 2 : 0, vent: depth % 4 === 1 && depth > 1 ? 2 : 0, port: depth % 4 === 2 ? 1 : 0, gate: depth % 5 === 3 ? 1 : 0 }, items: 'bzwsmdt', foes: Math.min(4, 2 + (depth >> 3)), mon: pool };
  }
  const obs = o.obs || {};
  for (let tryN = 0; tryN < 700; tryN++) {
    const w = { seed: (seed * 7919 + tryN * 104729 + 13) | 0 }, r = n => (rnd(w) * n) | 0, m = [], st = o.style || 0, ch = (y, x) => (m[y] || [])[x];
    for (let y = 0; y < H; y++) m.push(new Array(W).fill('.'));
    const F = [[[3, 6, 9, 12], [4, 8, 12]], [[3, 6, 9, 12], [4, 7, 10, 13]], [[4, 8, 12], [3, 7, 11]], [[3, 6, 9, 12], [4, 8, 12]], [[3, 6, 9, 12], [3, 7, 11]]][st];
    const floors = F[r(2)], brit = depth > 3 && rnd(w) < 0.5 ? 0.1 : 0;
    for (const y of floors) {
      let x = 0; while (x < W) {
        const isl = st === 1, gap = rnd(w) < (isl ? 0.42 : 0.2), len = gap ? 2 + r(isl ? 3 : 4) : (isl ? 3 : 4) + r(isl ? 4 : 9), k = rnd(w), c = gap ? '.' : k < 0.78 - brit ? '#' : k < 0.78 ? 'o' : '=';
        for (let a = 0; a < len && x < W; a++, x++) m[y][x] = c;
      }
    }
    if (st === 2) { const a = 7 + r(5), b = 17 + r(5); for (const c of [a, b]) for (let y = floors[0]; y < H - 1; y++) for (let k = 0; k < 2; k++) m[y][c + k] = '.'; } // towers split by shafts
    if (st === 4) { const cx = 9 + r(8); for (let k = 0; k < floors.length; k++) for (let x = 0; x < W; x++) if (Math.abs(x - cx - 2) < 3 && k % 2) m[floors[k]][x] = '.'; } // a hollow middle
    for (let x = 0; x < W; x++) m[H - 1][x] = '=';
    const lv = floors.concat(H - 1);
    for (let k = 0; k < lv.length - 1; k++) for (let n = 2 + r(2); n--;) { const x = 1 + r(W - 2); for (let y = lv[k]; y < lv[k + 1]; y++) m[y][x] = 'H'; }
    if (st === 3) for (let k = 0; k < lv.length - 1; k++) { const x = 6 + r(16); if (![-1, 0, 1].some(a => ch(lv[k] + 1, x + a) === 'H' || ch(lv[k], x + a) === 'H')) for (let y = lv[k] + 1; y < lv[k + 1]; y++) m[y][x] = '='; } // walled halls
    for (const y of floors) for (let x = 1; x < W - 1; x++) if (m[y][x] === '.' && m[y][x - 1] !== '.' && m[y][x - 1] !== '-') { let e = x; while (e < W && m[y][e] === '.') e++; if (e < W && rnd(w) < 0.8) for (let a = x - 1; a <= e; a++) if (m[y - 1][a] === '.') m[y - 1][a] = '-'; }
    const top = floors[0], ex = 1 + r(W - 2); if ('.Hx'.includes(m[top][ex])) continue; for (let y = 0; y < top; y++) m[y][ex] = 'C';
    // a locked vault with embers inside
    let vault = null;
    if (obs.gate) {
      const k = r(lv.length - 1), y0 = lv[k], y1 = lv[k + 1], left = r(2), x0 = left ? 0 : W - 6; let ok = true;
      for (let y = y0; y <= y1; y++) for (let x = x0; x < x0 + 6; x++) if ('HC'.includes(m[y][x])) ok = false;
      if (!ok || y0 >= H - 2) continue;
      for (let x = x0; x < x0 + 6; x++) { m[y0][x] = '='; m[y1][x] = '='; for (let y = y0 + 1; y < y1; y++) m[y][x] = '.'; }
      const gx = left ? x0 + 5 : x0; for (let y = y0 + 1; y < y1; y++) m[y][gx] = 'G';
      vault = [1, 2, 3].map(a => [left ? a : x0 + 1 + a, y1 - 1]); vault.forEach(([x, y]) => { m[y][x] = '*'; });
    }
    let stand = []; for (let y = 1; y < H - 1; y++) for (let x = 0; x < W; x++) if (m[y][x] === '.' && '#=o'.includes(m[y + 1][x])) stand.push([x, y]);
    const take = f => { const l = stand.filter(f); if (!l.length) return null; const c = l[r(l.length)]; stand.splice(stand.indexOf(c), 1); return c; };
    const s = take(c => c[1] === H - 2); if (!s) continue; m[s[1]][s[0]] = 'S';
    const rows = () => m.map(q => q.join(''));
    const pw = mkWorld({ rows: rows() }, { mode: 'coop', players: [{ id: 0, slot: 0 }], nofoes: 1 }); pw.key = false; const R0 = reachable(pw, ix(s[0], s[1]), 2);
    let ok = true; const put = (c, k) => { if (!c) ok = false; else m[c[1]][c[0]] = k; };
    if (vault) put(take(c => R0[ix(c[0], c[1])] && Math.abs(c[0] - vault[0][0]) > 8), 'k');
    const nE = o.embers || 9 + Math.min(7, depth >> 1) + r(3), far = []; for (let n = 0; ok && n < nE; n++) { const c = take(c => R0[ix(c[0], c[1])] && !far.some(q => q[1] === c[1] && Math.abs(q[0] - c[0]) < 2)); if (c) far.push(c); put(c, '*'); }
    for (let n = o.foes === undefined ? 2 : o.foes; ok && n--;) put(take(c => c[1] < 10 && R0[ix(c[0], c[1])] && Math.abs(c[0] - s[0]) + 2 * Math.abs(c[1] - s[1]) > 10), 'E');
    for (let n = 1 + r(2); ok && n--;) put(take(c => R0[ix(c[0], c[1])]), (o.items || 'bzw')[r((o.items || 'bzw').length)]);
    if (o.must && ok) put(take(c => R0[ix(c[0], c[1])] && c[1] > 7), o.must);
    if (!ok || !good(rows())) continue;
    // obstacles go in one at a time and stay only if the level is still fair
    const attempt = (n, f) => { let left = n; for (let t = 0; left > 0 && t < 26; t++) { const was = m.map(q => q.slice()); if (f() && good(rows())) left--; else for (let y = 0; y < H; y++) m[y] = was[y]; } return left === 0; };
    const any = f => { const l = []; for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (m[y][x] === '.' && '#=o'.includes(m[y + 1][x]) && Math.abs(x - s[0]) + 3 * Math.abs(y - s[1]) > 3 && f(x, y)) l.push([x, y]); return l.length ? l[r(l.length)] : null; };
    if (obs.belt && !attempt(obs.belt, () => { const c = any((x, y) => x < W - 6 && [0, 1, 2, 3].every(a => '#=o'.includes(m[y + 1][x + a]) && !'HGC'.includes(m[y][x + a]))); if (!c) return false; const k = r(2) ? '<' : '>', n = 4 + r(3); for (let a = 0; a < n && '#=o'.includes(ch(c[1] + 1, c[0] + a) || '?'); a++) m[c[1] + 1][c[0] + a] = k; return true; })) continue;
    if (obs.vent && !attempt(obs.vent, () => { const c = any((x, y) => '#='.includes(m[y + 1][x]) && ![-1, 1].some(a => 'HvS'.includes(ch(y, x + a) || '.') || ch(y + 1, x + a) === 'v')); if (!c) return false; m[c[1] + 1][c[0]] = 'v'; return true; })) continue;
    if (obs.port && !attempt(1, () => { const a = any(x => x < 12), b = any((x, y) => x > 15 && Math.abs(y - (a || [0, 0])[1]) > 2); if (!a || !b) return false; m[a[1]][a[0]] = '1'; m[b[1]][b[0]] = '1'; return true; })) continue;
    if (obs.thorn && !attempt(obs.thorn, () => { const c = any((x, y) => !'HSE1'.includes(m[y][x - 1]) && !'HSE1'.includes(m[y][x + 1])); if (!c) return false; m[c[1]][c[0]] = '^'; return true; })) continue;
    return { name: 'Deep ' + depth, rows: rows(), biome: o.biome || 0, mon: o.mon };
  }
  return null;
}
if (typeof module !== 'undefined') module.exports = { W, H, T, B, ICE, ROCK, LAD, ROPE, FAKE, BRIT, EXIT, THORN, PORT, GATE, HOLE_T, mkWorld, stepWorld, stepBody, checkLevel, genLevel, reachable, cellOf, solid, climb, resetBody, parseLevel, applyInput, edges, route };
