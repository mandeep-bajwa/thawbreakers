const S = require('../src/sim.js'), { ARENAS } = require('../src/levels.js'), { CAMPAIGN: LEVELS } = require('../src/campaign.js');
const play = (rows, o, max = 60 * 240) => {
  const w = S.mkWorld(rows.rows ? rows : { rows }, { mode: 'coop', diff: 'normal', seed: 5, players: [{ id: 0, slot: 0, bot: 1 }], ...o });
  let n = 0; while (!w.over && n++ < max) { S.stepWorld(w, () => []); w.ev.length = 0; } return w;
};
for (const [i, l] of LEVELS.entries()) {
  const c = S.checkLevel(l.rows);
  let line = `${i + 1} ${l.name}: ${c.length ? 'BAD ' + c.join('; ') : 'ok'} stuck=${c.stuck} ${c.stuckAt || ''}`;
  if (!c.length) {
    const a = play(l, { nofoes: 1 });
    line += ` | alone: ${a.over && a.over.win ? (a.t / 60 | 0) + 's' : 'FAIL left=' + a.emb.reduce((x, y) => x + y, 0) + ' at ' + S.cellOf(a.P[0]) % 28 + ',' + (S.cellOf(a.P[0]) / 28 | 0)}`;
    let win = 0; const N = 10; for (let s = 1; s <= N; s++) { const g = play(l, { seed: s * 77 }); if (g.over && g.over.win) win++; }
    line += ` | with foes ${win}/${N}`;
  }
  console.log(line);
}
for (const l of ARENAS) {
  const bad = l.rows.filter(r => r.length !== 28).length || l.rows.length !== 16;
  const w = S.mkWorld(l, { mode: 'rush', players: [{ id: 0, slot: 0 }] });
  const un = new Set(); for (const s of w.L.spawns) { const R = S.reachable(w, s, 2); w.L.embers.forEach(e => { if (!R[e]) un.add(e % 28 + ',' + (e / 28 | 0)); }); }
  const g = play(l, { mode: 'rush', players: [0, 1, 2, 3].map(i => ({ id: i, slot: i, bot: 1 })) });
  const f = play(l, { mode: 'frost', players: [0, 1, 2, 3].map(i => ({ id: i, slot: i, bot: 1 })) });
  console.log(l.name, bad ? 'BAD SIZE' : 'ok', 'unreachable', [...un], 'rush', g.P.map(p => p.score + '/' + p.falls), 'frost', f.P.map(p => p.score + '/' + p.falls));
}
let t = Date.now(), ok = 0, win = 0; for (let d = 1; d <= 30; d++) { const l = S.genLevel(1234 + d, d); if (l) { ok++; const a = play(l, { nofoes: 1 }); if (a.over && a.over.win) win++; else console.log('gen fail', d); } }
console.log('generated', ok, '/30 bot cleared', win, 'ms', Date.now() - t);
for (const l of ARENAS) { const w = S.mkWorld(l, { mode: 'rush', players: [{ id: 0, slot: 0 }] }), st = []; const R = S.reachable(w, w.L.spawns[0], 2);
  for (let i = 0; i < 448; i++) if (R[i] && !w.L.spawns.concat(w.L.embers).every(e => S.reachable(w, i, 2)[e])) st.push(i % 28 + ',' + (i / 28 | 0)); console.log(l.name, 'dead ends:', st.join(' ') || 'none'); }
