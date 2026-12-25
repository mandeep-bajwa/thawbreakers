// Thawbreakers simulation. Runs on the host, in tests, and (movement only) for client prediction.
const W = 28, H = 16, T = 60;
const AIR = 0, ICE = 1, ROCK = 2, LAD = 3, ROPE = 4, FAKE = 5, BRIT = 6, EXIT = 7;
const B = { L: 1, R: 2, U: 4, D: 8, DL: 16, DR: 32, USE: 64, OUT: 128 };
const HOLE_T = 380, DIG_LOCK = 9, FALL = 6;
const ix = (x, y) => y * W + x;

function parseLevel(rows) {
  const g = new Array(W * H).fill(AIR), embers = [], items = [], spawns = [], foes = [], exits = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const c = (rows[y] || '')[x] || '.', i = ix(x, y);
    if (c === '#') g[i] = ICE; else if (c === '=') g[i] = ROCK; else if (c === 'H') g[i] = LAD;
    else if (c === '-') g[i] = ROPE; else if (c === 'x') g[i] = FAKE; else if (c === 'o') g[i] = BRIT;
    else if (c === 'C') { g[i] = EXIT; if (y === 0) exits.push(i); }
    else if (c === '*') embers.push(i); else if (c === 'S') spawns.push(i); else if (c === 'E') foes.push(i);
    else if ('bzw'.includes(c)) items.push({ i, k: c });
  }
  return { g, embers, items, spawns, foes, exits };
}

function rnd(w) { // small seeded generator, state kept on the world
  let a = (w.seed = (w.seed + 0x6D2B79F5) | 0);
  a = Math.imul(a ^ (a >>> 15), 1 | a); a = (a + Math.imul(a ^ (a >>> 7), 61 | a)) ^ a;
  return ((a ^ (a >>> 14)) >>> 0) / 4294967296;
}

const solid = (w, x, y) => {
  if (x < 0 || x >= W || y < 0 || y >= H) return true;
  const i = y * W + x, t = w.g[i];
  return t === ROCK || ((t === ICE || t === BRIT) && !w.hole[i]);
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
  const i = ix(x, y), t = w.g[i];
  return (t === ICE || t === BRIT) && !w.hole[i] && !solid(w, x, cy) && !climb(w, x, cy);
}

// Moves one body by one tick. Used unchanged by host, clients and tests.
function stepBody(w, p, b) {
  p.dug = -1; p.mv = 0;
  if (p.lock > 0) { p.lock--; return; }
  const sp = p.sp || (p.frost ? 5.3 : p.fast > 0 ? 6.6 : 5);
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
  return t === ROCK || ((t === ICE || t === BRIT) && !(mode === 1 && w.hole[i]));
}
function edges(w, i, mode, cb) {
  const x = i % W, y = (i / W) | 0, s = (a, b) => navSolid(w, a, b, mode);
  const lad = climb(w, x, y), floor = s(x, y + 1) || climb(w, x, y + 1) || (mode === 1 && w.trap[i + W]);
  if (!lad && !floor && w.g[i] !== ROPE) { cb(i + W, 'f'); return; }
  if (!s(x - 1, y)) cb(i - 1, 'l');
  if (!s(x + 1, y)) cb(i + 1, 'r');
  if (lad && !s(x, y - 1)) cb(i - W, 'u');
  if (!s(x, y + 1) && !(mode === 1 && w.trap[i + W])) cb(i + W, 'd');
  if (mode) for (const d of [-1, 1]) {
    const a = x + d, j = ix(a, y + 1);
    if (a < 0 || a >= W || y + 2 >= H) continue;
    if ((w.g[j] === ICE || w.g[j] === BRIT) && s(a, y + 1) && !s(a, y) && !climb(w, a, y) && !s(a, y + 2)) cb(j, d < 0 ? 'q' : 'e');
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
    t: 0, pre: 150, seed: (o.seed | 0) || 1, ver: 1, ev: [], over: null, freeze: 0, exitT: 0, left: o.time ? o.time * 60 : (o.mode === 'rush' ? 150 : 120) * 60,
    hearts: d.hearts + Math.max(0, o.players.length - 1), total: 0
  };
  for (const i of L.embers) w.emb[i] = 1;
  w.total = L.embers.length;
  if (vs) for (let i = 0; i < W * H; i++) if (w.g[i] === EXIT) w.g[i] = AIR;
  o.players.forEach((q, n) => {
    const p = { id: q.id, slot: q.slot, bot: !!q.bot, score: 0, got: 0, traps: 0, falls: 0, frost: 0, item: '', st: 1, sh: 150, wait: 0 };
    resetBody(p, L.spawns[n % L.spawns.length]); p.home = L.spawns[n % L.spawns.length]; w.P.push(p);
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
      const f = { id: k, foe: 1, kind: k % 3, sp: d.sp * (k % 3 === 1 ? 0.92 : 1), home: fs[k % fs.length], st: 1, wait: 0, has: 0, goal: -1 };
      resetBody(f, f.home); if (k >= fs.length) f.lock = 90; w.F.push(f);
    }
  }
  return w;
}
function resetBody(p, i) {
  p.x = (i % W) * T; p.y = ((i / W) | 0) * T; p.dir = 1; p.lock = 0; p.fast = 0; p.trap = 0; p.out = 0; p.outY = 0;
  p.nf = -1; p.nfT = 0; p.fall = 0; p.mv = 0; p.dug = -1; p.goal = -1; p.pu = 0; p.blk = 0;
}
const emit = (w, k, x, y, a) => w.ev.push([k, Math.round(x), Math.round(y), a === undefined ? -1 : a]);

function dropEmber(w, i, n) { // scatter n embers near cell i, only where someone can stand and reach them
  let put = 0; const seen = reachable(w, i, 0), c = [];
  for (let j = 0; j < W * H; j++) if (seen[j] && !w.emb[j] && !w.hole[j] && !navSolid(w, j % W, (j / W) | 0, 0) && ((j / W) | 0) < H - 1 && navSolid(w, j % W, ((j / W) | 0) + 1, 0))
    c.push([Math.abs(j % W - i % W) + 2 * Math.abs(((j / W) | 0) - ((i / W) | 0)), j]);
  c.sort((a, b) => a[0] - b[0]);
  for (const [, j] of c) { if (put >= n) break; w.emb[j] = 1; put++; }
  if (put) w.ver++;
  return put;
}

function hurt(w, p, why, by) {
  if (p.st !== 1) return;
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
  w.hole[i] = HOLE_T; w.own[i] = by;
}

function useItem(w, p) {
  const k = p.item; if (!k) return; p.item = '';
  emit(w, 'u' + k, p.x, p.y, p.slot);
  if (k === 'w') p.fast = 480;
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
    const push = q => { if (q !== p && q.st === 1 && Math.hypot(q.x - p.x, q.y - p.y) < 3.2 * T) q.lock = Math.max(q.lock, 80); };
    w.F.forEach(push); if (w.mode !== 'coop') w.P.forEach(push);
  }
}

// ---------- minds ----------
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
    const alive = w.P.filter(p => p.st === 1 && p.sh <= 0);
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
  const threats = w.F.filter(f => f.st === 1 && !f.trap && !w.freeze).concat(p.frost ? [] : w.P.filter(q => q.frost && q.st === 1 && !q.trap));
  // trap a chaser that is closing in on the same floor
  if (!p.frost && p.sh < 40) for (const f of threats) {
    const fy = Math.round(f.y / T), dx = f.x / T - p.x / T, d = Math.sign(dx);
    if (fy === cy && Math.abs(dx) < 4 && Math.abs(dx) > 1.55 && canDig(w, cx, cy, d)) {
      let clear = true; for (let x = cx + d; x !== Math.round(f.x / T); x += d) if (solid(w, x, cy)) clear = false;
      if (clear) { p.goal = -1; return d < 0 ? B.DL : B.DR; }
    }
  }
  if (p.item && ((p.item === 'w') || threats.some(f => Math.abs(f.x - p.x) + Math.abs(f.y - p.y) < 2.4 * T)) && !p.pu) return B.USE;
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
  if ((b & B.USE) && !p.pu) useItem(w, p);
  p.pu = b & B.USE ? 1 : 0;
  if ((b & B.OUT) && w.mode === 'coop' && !w.pre) hurt(w, p, 'out', -1);
  if (w.pre || p.st !== 1) return;
  const i = cellOf(p);
  if (w.emb[i] && !p.frost && Math.abs(p.x - (i % W) * T) < 26 && Math.abs(p.y - ((i / W) | 0) * T) < 26) {
    w.emb[i] = 0; w.ver++; p.score++; p.got++; emit(w, 'e', (i % W) * T, ((i / W) | 0) * T, p.slot);
    if (w.mode === 'frost') p.score += 2;
  }
  if (!p.item) { const k = w.items.findIndex(t => t.i === i); if (k >= 0) { p.item = w.items[k].k; w.items.splice(k, 1); w.ver++; emit(w, 'i', p.x, p.y, p.slot); } }
}
function makeHole2(w, p) { w.own[p.dug] = p.slot; emit(w, 'd', (p.dug % W) * T, ((p.dug / W) | 0) * T, p.slot); }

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
    // brittle ice gives way under weight
    if (p.st === 1 && !p.fall) {
      const c = cellOf(p), u = c + W;
      if (u < W * H && w.g[u] === BRIT && !w.hole[u] && Math.abs(p.y - ((c / W) | 0) * T) < 4 && ++w.brit[u] > 26) makeHole(w, u, -1);
    }
  }
  if (w.freeze > 0) w.freeze--;
  else for (const f of w.F) {
    if (f.st === 0) { if (--f.wait <= 0) { const L = w.L.foes; resetBody(f, L[(rnd(w) * L.length) | 0]); f.st = 1; f.lock = 50; emit(w, 'n', f.x, f.y); } continue; }
    if (f.lock) { f.lock--; continue; }
    const was = f.trap; stepBody(w, f, foeMind(w, f));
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
      if (out) { w.exitT++; if (out === w.P.length || !humansLeft || w.exitT > 15 * 60) w.over = { win: 1, t: w.t }; }
    }
    if (!w.over && w.hearts <= 0 && !w.P.some(p => p.st === 1 || p.st === 2)) w.over = { win: 0, t: w.t };
  } else {
    if (w.t % (w.mode === 'rush' ? 45 : 120) === 0) {
      let n = 0; for (let i = 0; i < W * H; i++) n += w.emb[i];
      const want = Math.min(w.total, w.mode === 'rush' ? 10 + w.P.length * 2 : 8);
      if (n < want) { const c = w.L.embers.filter(i => !w.emb[i] && !w.P.some(p => cellOf(p) === i)); if (c.length) { w.emb[c[(rnd(w) * c.length) | 0]] = 1; w.ver++; } }
    }
    if (w.t % 540 === 0 && w.items.length < 3) {
      const c = w.L.embers.filter(i => !w.emb[i] && !w.items.some(t => t.i === i)); if (c.length) { w.items.push({ i: c[(rnd(w) * c.length) | 0], k: 'bzw'[(rnd(w) * 3) | 0] }); w.ver++; }
    }
    if (--w.left <= 0) w.over = { win: 1, t: w.t };
  }
}

// ---------- level checks and the endless generator ----------
function checkLevel(rows) {
  const bad = []; if (rows.length !== H) bad.push('rows ' + rows.length);
  rows.forEach((r, y) => { if (r.length !== W) bad.push('row ' + y + ' is ' + r.length); });
  const w = mkWorld({ rows }, { mode: 'coop', players: [{ id: 0, slot: 0 }] });
  if (!w.L.spawns.length || !w.L.embers.length || !w.L.exits.length) return bad.concat('missing spawn, ember or exit');
  const R = reachable(w, w.L.spawns[0], 2);
  for (const s of w.L.spawns.concat(w.L.foes)) if (navSolid(w, s % W, (s / W) | 0, 2)) bad.push('spawn inside wall');
  for (const e of w.L.embers) if (!R[e]) bad.push('ember unreachable ' + e % W + ',' + ((e / W) | 0));
  let stuck = 0; const seen = new Set();
  const w2 = Object.assign({}, w, { open: true });
  if (!w.L.exits.some(e => reachable(w2, w.L.spawns[0], 2)[e])) bad.push('exit unreachable');
  for (let i = 0; i < W * H; i++) if (R[i] && !bad.length) { const r = reachable(w, i, 2), r2 = reachable(w2, i, 2); if (w.L.embers.some(e => !r[e]) || !w.L.exits.some(e => r2[e])) { stuck++; seen.add((i % W) + ',' + ((i / W) | 0)); } }
  return Object.assign(bad, { stuck, stuckAt: [...seen].slice(0, 12) });
}

function genLevel(seed, depth) {
  for (let tryN = 0; tryN < 400; tryN++) {
    const w = { seed: (seed * 7919 + tryN * 104729 + 13) | 0 }, r = n => (rnd(w) * n) | 0, m = [];
    for (let y = 0; y < H; y++) m.push(new Array(W).fill('.'));
    const floors = r(2) ? [3, 6, 9, 12] : [4, 8, 12];
    for (const y of floors) {
      let x = 0; while (x < W) {
        const len = 3 + r(9), k = rnd(w), c = k < 0.66 ? '#' : k < 0.78 ? '=' : k < 0.86 && depth > 1 ? 'o' : '.';
        for (let a = 0; a < len && x < W; a++, x++) m[y][x] = c === '.' && rnd(w) < 0.02 ? 'x' : c;
      }
    }
    for (let x = 0; x < W; x++) m[H - 1][x] = '=';
    const lv = floors.concat(H - 1);
    for (let k = 0; k < lv.length - 1; k++) for (let n = 2 + r(2); n--;) { const x = 1 + r(W - 2); for (let y = lv[k]; y < lv[k + 1]; y++) m[y][x] = 'H'; }
    for (const y of floors) for (let x = 1; x < W - 1; x++) if (m[y][x] === '.' && m[y][x - 1] !== '.' && m[y][x - 1] !== '-') { // rope across a gap
      let e = x; while (e < W && m[y][e] === '.') e++;
      if (e < W && rnd(w) < 0.75 && m[y - 1]) for (let a = x - 1; a <= e; a++) if (m[y - 1][a] === '.') m[y - 1][a] = '-';
    }
    const top = floors[0], ex = 1 + r(W - 2);
    if (m[top][ex] === '.' || m[top][ex] === 'H' || m[top][ex] === 'x') continue;
    for (let y = 0; y < top; y++) m[y][ex] = 'C';
    const stand = [];
    for (let y = 1; y < H - 1; y++) for (let x = 0; x < W; x++) if (m[y][x] === '.' && '#=o'.includes(m[y + 1][x])) stand.push([x, y]);
    const take = f => { const l = stand.filter(f); if (!l.length) return null; const c = l[r(l.length)]; stand.splice(stand.indexOf(c), 1); return c; };
    const base = m.map(q => q.join('')), s = take(c => c[1] === H - 2); if (!s) continue;
    const probe = base.slice(); const pw = mkWorld({ rows: probe.map((q, y) => y === s[1] ? q.slice(0, s[0]) + 'S' + q.slice(s[0] + 1) : q) }, { mode: 'coop', players: [{ id: 0, slot: 0 }], nofoes: 1 });
    const R = reachable(pw, ix(s[0], s[1]), 2);
    m[s[1]][s[0]] = 'S';
    let ok = true; const nE = 9 + Math.min(9, depth) + r(4);
    for (let n = 0; n < nE; n++) { const c = take(c => R[ix(c[0], c[1])]); if (!c) { ok = false; break; } m[c[1]][c[0]] = '*'; }
    for (let n = Math.min(5, 2 + (depth >> 2)); ok && n--;) { const c = take(c => c[1] < 9 && R[ix(c[0], c[1])]); if (!c) { ok = false; break; } m[c[1]][c[0]] = 'E'; }
    if (!ok) continue;
    const it = take(c => R[ix(c[0], c[1])]); if (it) m[it[1]][it[0]] = 'bzw'[r(3)];
    const rows = m.map(q => q.join('')), c = checkLevel(rows);
    if (!c.length && c.stuck === 0) return { name: 'Deep ' + depth, rows };
  }
  return null;
}
if (typeof module !== 'undefined') module.exports = { W, H, T, B, ICE, ROCK, LAD, ROPE, FAKE, BRIT, EXIT, HOLE_T, mkWorld, stepWorld, stepBody, checkLevel, genLevel, reachable, cellOf, solid, climb, resetBody, parseLevel, applyInput, edges, route };
