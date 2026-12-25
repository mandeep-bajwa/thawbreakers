// Saved games. Kept in this browser; a short code moves one to another device.
const pairs = a => { const o = []; for (let i = 0; i < a.length; i++) if (a[i]) o.push(i, a[i]); return o; };
const KEEP = ['x', 'y', 'dir', 'st', 'lock', 'fast', 'trap', 'out', 'outY', 'nf', 'nfT', 'item', 'score', 'got', 'traps', 'falls', 'slow', 'shd', 'mag', 'home', 'wait'];
function freezeWorld(w, who) { // everything needed to carry on from this exact moment
  const own = []; for (let i = 0; i < W * H; i++) if (w.hole[i]) own.push(i, w.own[i]);
  return JSON.parse(JSON.stringify({ t: w.t, hearts: w.hearts, open: w.open, key: w.key, freeze: w.freeze, exitT: w.exitT, seed: w.seed, hole: pairs(w.hole), own, brit: pairs(w.brit), emb: pairs(w.emb), items: w.items, burn: w.burn, clouds: w.clouds, decoy: w.decoy, snares: w.snares,
    F: w.F.map(f => { const o = { ...f }; for (const k of ['px', 'py', 'rx', 'ry']) delete o[k]; return o; }),
    P: w.P.map(p => { const o = who(p); for (const k of KEEP) o[k] = p[k]; return o; }) }));
}
function thawWorld(w, s, who) {
  const fill = (a, l) => { a.fill(0); for (let i = 0; i < l.length; i += 2) a[l[i]] = l[i + 1]; };
  for (const k of ['hearts', 'open', 'key', 'freeze', 'exitT', 'seed', 'items', 'burn', 'clouds', 'decoy', 'snares']) w[k] = JSON.parse(JSON.stringify(s[k]));
  fill(w.hole, s.hole); fill(w.brit, s.brit); fill(w.emb, s.emb); w.own.fill(-1); for (let i = 0; i < s.own.length; i += 2) w.own[s.own[i]] = s.own[i + 1];
  for (const i of w.burn) w.g[i] = AIR;
  w.F = s.F.map(f => ({ ...f })); const left = s.P.slice();
  const match = (p, f) => { if (p.back) return; const q = who(p), i = left.findIndex(o => f(o, q)); if (i >= 0) { const o = left.splice(i, 1)[0]; for (const k of KEEP) p[k] = o[k]; p.sh = 130; p.goal = -1; p.back = 1; } };
  for (const f of [(o, q) => o.me && q.me, (o, q) => o.tok && o.tok === q.tok, (o, q) => o.name === q.name]) for (const p of w.P) match(p, f);
  for (const p of w.P) if (!p.back) p.sh = 130; // someone new starts fresh beside the entrance
  w.trap.fill(0); w.ver++; w.pre = 180; w.t = s.t - 180;
}
const Saves = {
  all: () => { const l = LS.get('saves', []); return Array.isArray(l) ? l.filter(s => s && s.id && Number.isInteger(s.level)).sort((a, b) => b.at - a.at) : []; },
  put(s) { // the autosave has its own place; saving a run again replaces that run's earlier save
    const l = Saves.all().filter(q => q.id !== s.id); if (s.id !== 'auto' && l.filter(q => q.id !== 'auto').length >= 8) return 'full';
    l.push(s); LS.set('saves', l); return Saves.all().some(q => q.id === s.id && q.at === s.at) ? 'ok' : 'failed';
  },
  del: id => LS.set('saves', Saves.all().filter(q => q.id !== id)),
  code: s => 'THAW1.' + btoa(unescape(encodeURIComponent(JSON.stringify({ l: s.level, d: s.depth, f: s.diff, b: LS.get('best', {}) })))).replace(/=+$/, ''),
  read(t) { // codes come from other people, so accept only known fields in known ranges
    const m = /THAW1\.([A-Za-z0-9+/]+)/.exec(String(t)); if (!m || m[1].length > 6000) return null;
    try {
      const o = JSON.parse(decodeURIComponent(escape(atob(m[1])))), n = (v, a, b) => Number.isInteger(v) && v >= a && v <= b; if (!n(o.l, 0, CAMPAIGN.length) || !n(o.d, 1, 9999) || !DIFF[o.f]) return null;
      const best = {}; if (o.b && typeof o.b === 'object') for (const k of Object.keys(o.b)) if (n(+k, 0, CAMPAIGN.length - 1) && n(o.b[k], 60, 1e7)) best[+k] = o.b[k];
      return { level: o.l, depth: o.d, diff: o.f, best };
    } catch (e) { return null; }
  }
};
