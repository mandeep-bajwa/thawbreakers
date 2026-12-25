const VER = 3, PRE = 'thawbreakers-v1-', $ = id => document.getElementById(id);
const LS = { get: (k, d) => { try { const v = localStorage.getItem('thaw.' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem('thaw.' + k, JSON.stringify(v)); } catch (e) {} } };
const MODES = { coop: ['Expedition', 'Work together, share hearts'], rush: ['Ember Rush', 'Most embers in 2:30 wins'], frost: ['Frostbite', 'Dodge whoever is frozen'] };
const DIFFS = { chill: ['Chill', 'Slow and fewer'], normal: ['Normal', 'A fair chase'], fierce: ['Fierce', 'Fast and more'] };
const local = ['localhost', '127.0.0.1'].includes(location.hostname);
let role = 'none', lob = null, w = null, meta = null, mySlot = 0, paused = false, uid = 0, acc = 0, last = 0, tk = 0, theme = 0, demo = null, set = LS.get('set', { s: true, m: true });
let peer = null, conns = new Map(), up = null, room = '', tok = LS.get('tok', ''), pend = [], seq = 0, buf = [], playT = 0, err = [0, 0], evq = [], sentVer = 0, pingAt = 0, rtt = 0, retry = 0, gone = false, lastMsg = 0, joinTimer = 0, outq = [];
if (!tok) { tok = Math.random().toString(36).slice(2) + Date.now().toString(36); LS.set('tok', tok); }
const clean = s => String(s || '').replace(/[\u0000-\u001f<>&"]/g, '').trim().slice(0, 14);
const show = id => { for (const k of ['home', 'lobby', 'end', 'pause', 'how', 'saves']) $(k).hidden = k !== id; };
const inGame = () => !!w && role !== 'none';

// ---------- input ----------
const keys = new Set(), latch = new Set(), order = {}; let ko = 0, touch = 0, tlatch = 0, padPrev = {};
const SETS = [{ KeyA: 1, KeyD: 2, KeyW: 4, KeyS: 8, KeyQ: 16, KeyE: 32, KeyF: 64 }, { ArrowLeft: 1, ArrowRight: 2, ArrowUp: 4, ArrowDown: 8, Comma: 16, Period: 32, Slash: 64 }];
const EXTRA = { KeyZ: 16, KeyX: 32, KeyC: 64, Space: 64, KeyR: 128 };
const typing = () => { const e = document.activeElement; return !!e && /INPUT|SELECT/.test(e.tagName) && e.offsetParent !== null; };
// name keys the same way on every keyboard: number pads with Num Lock off, and keyboards that send no key code
const codeOf = e => /^Arrow/.test(e.key) ? e.key : e.code || (e.key === ' ' ? 'Space' : e.key === ',' ? 'Comma' : e.key === '.' ? 'Period' : e.key === '/' ? 'Slash' : /^[a-z]$/i.test(e.key || '') ? 'Key' + e.key.toUpperCase() : e.key || '');
addEventListener('keydown', e => {
  if (typing()) { if (e.key === 'Enter') { if (document.activeElement.id === 'code') $('bjoin').click(); else document.activeElement.blur(); } return; }
  if (e.metaKey || e.ctrlKey || e.altKey) { keys.clear(); return; }
  Snd.init(); if (e.code === 'Escape' && inGame()) { togglePause(); return; }
  if (!inGame() || !$('pause').hidden || !$('end').hidden || !$('how').hidden) return;
  const k = codeOf(e); if (SETS[0][k] || SETS[1][k] || EXTRA[k]) { e.preventDefault(); if (!keys.has(k)) { keys.add(k); if (!e.repeat) latch.add(k); order[k] = ++ko; } }
});
let dropTouch = () => {};
const releaseAll = () => { keys.clear(); latch.clear(); dropTouch(); };
// while Cmd or the Windows key is down, browsers can swallow key-up events, so let go of everything
addEventListener('keyup', e => { keys.delete(codeOf(e)); keys.delete(e.code); if (/^(Meta|OS)/.test(e.code)) keys.clear(); });
addEventListener('blur', releaseAll); addEventListener('pagehide', releaseAll); document.addEventListener('visibilitychange', releaseAll);
const padOk = {};
function readPad(i) {
  const l = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : [], g = l[i]; if (!g) return 0;
  const a = g.axes, ok = padOk[g.id + '|' + g.index] = padOk[g.id + '|' + g.index] || {}; let r = 0;
  // some devices report a stick or button pushed while nobody touches it: ignore each one until it has been seen at rest
  const b = n => { const q = g.buttons[n], on = !!(q && q.pressed); if (!on) ok['b' + n] = 1; return on && ok['b' + n]; };
  const ax = n => { const v = a[n] || 0; if (Math.abs(v) < 0.25) ok['a' + n] = 1; return ok['a' + n] ? v : 0; };
  const x = ax(0), y = ax(1);
  if (x < -0.5 || b(14)) r |= 1; if (x > 0.5 || b(15)) r |= 2; if (y < -0.5 || b(12)) r |= 4; if (y > 0.5 || b(13)) r |= 8;
  if ([b(4), b(6), b(2)].some(Boolean)) r |= 16; if ([b(5), b(7), b(1)].some(Boolean)) r |= 32; if (b(0)) r |= 64; if (b(8)) r |= 128; return r;
}
let auto = null; // test runs only
function readInput(n, couch) { // n = 0 or 1 on this device
  if (auto && n === 0) { const me = w.P.find(p => p.slot === mySlot); if (!me) return 0; for (const k of PF) auto[k] = me[k]; auto.slot = me.slot; auto.seed = 1; return botMind(w, auto); }
  let b = 0; const maps = couch ? [SETS[n]] : [SETS[0], SETS[1], EXTRA]; let lr = [0, 0];
  for (const m of maps) for (const k in m) if (keys.has(k) || latch.has(k)) { b |= m[k]; if (m[k] === 1) lr[0] = Math.max(lr[0], order[k]); if (m[k] === 2) lr[1] = Math.max(lr[1], order[k]); if (!keys.has(k)) latch.delete(k); }
  if ((b & 3) === 3) b &= lr[0] > lr[1] ? ~2 : ~1;
  if (n === 0) { b |= touch | tlatch; tlatch = 0; }
  const pads = couch ? readPad(navigator.getGamepads && [...navigator.getGamepads()].filter(Boolean).length > 1 ? n : 1 - n) : readPad(0);
  return b | ((b & 15) ? pads & ~15 : pads); // keys and touch win over a controller's direction
}
// touch
const isTouch = matchMedia('(pointer: coarse)').matches; if (isTouch) document.body.classList.add('touch');
(() => {
  const st = $('stick'), ring = $('ring'), nub = ring.firstElementChild; let id = null, ox = 0, oy = 0;
  const mv = e => { let dx = e.clientX - ox, dy = e.clientY - oy; const d = Math.hypot(dx, dy); if (d > 46) { ox += dx * (1 - 46 / d); oy += dy * (1 - 46 / d); dx *= 46 / d; dy *= 46 / d; place(); } nub.style.transform = `translate(${dx}px,${dy}px)`; touch &= ~15; if (d > 13) { if (Math.abs(dx) > Math.abs(dy) * 0.5) touch |= dx < 0 ? 1 : 2; if (Math.abs(dy) > Math.abs(dx) * 0.8) touch |= dy < 0 ? 4 : 8; } };
  const place = () => { const r = st.getBoundingClientRect(); ring.style.left = ox - r.left + 'px'; ring.style.bottom = r.bottom - oy + 'px'; };
  st.addEventListener('pointerdown', e => { id = e.pointerId; touch &= ~15; try { st.setPointerCapture(id); } catch (x) {} ox = e.clientX; oy = e.clientY; place(); mv(e); Snd.init(); e.preventDefault(); });
  st.addEventListener('pointermove', e => { if (e.pointerId !== id) return; if (e.pointerType === 'mouse' && !e.buttons) end(e); else mv(e); });
  function end(e) { if (e && e.pointerId !== id) return; id = null; touch &= ~15; nub.style.transform = ''; ring.style.left = ''; ring.style.bottom = ''; }
  dropTouch = () => { end(); touch = 0; tlatch = 0; for (const q of ['bl', 'br', 'bu']) $(q).classList.remove('dn'); };
  // phones sometimes lose the finger-up event, so check which fingers are really still down
  const recount = e => { const on = [...e.touches].map(t => t.target); if (id !== null && !on.includes(st)) end(); for (const [q, bit] of [['bl', 16], ['br', 32], ['bu', 64]]) if (!on.includes($(q))) { touch &= ~bit; $(q).classList.remove('dn'); } };
  for (const k of ['touchend', 'touchcancel']) document.addEventListener(k, recount, { capture: true, passive: true });
  for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) st.addEventListener(k, end);
  for (const [q, bit] of [['bl', 16], ['br', 32], ['bu', 64]]) { const el = $(q); el.addEventListener('pointerdown', e => { touch |= bit; tlatch |= bit; el.classList.add('dn'); Snd.init(); e.preventDefault(); }); for (const k of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(k, () => { touch &= ~bit; el.classList.remove('dn'); }); }
  document.addEventListener('touchmove', e => { if (inGame() && !e.target.closest('.menu')) e.preventDefault(); }, { passive: false }); document.addEventListener('contextmenu', e => { if (!typing()) e.preventDefault(); }); document.addEventListener('dblclick', e => e.preventDefault());
})();

// ---------- lobby ----------
if (!LS.get('mig3', 0)) { // the campaign grew from 12 levels to 50, and two of them moved
  const b = LS.get('best', {}); if (b[10]) b[35] = b[10]; if (b[11]) b[49] = b[11]; delete b[10]; delete b[11]; LS.set('best', b); LS.set('next', Math.min(10, LS.get('next', 0))); LS.set('mig3', 1);
}
const newLobby = () => ({ mode: 'coop', diff: LS.get('diff', 'normal'), level: Math.min(LS.get('next', 0), CAMPAIGN.length), depth: LS.get('depth', 1), teams: false, players: [], playing: false, run: 'run' + Date.now().toString(36), load: null });
const freeSlot = () => { for (let i = 0; i < 6; i++) if (!lob.players.some(p => p.slot === i)) return i; return -1; };
const BOTS = ['Wick', 'Soot', 'Tinder', 'Cinder', 'Kindle', 'Flint'];
function startLocal(r) {
  Snd.init(); const nm = clean($('name').value) || 'Player'; LS.set('name', nm);
  bview = -1; role = r; lob = newLobby(); lob.players.push({ id: 'me', slot: 0, name: nm, on: true }); mySlot = 0; w = null; demo = null; uiLobby(); show('lobby');
}
// ---------- saving ----------
const whoIs = p => { const q = lob.players.find(a => a.slot === p.slot) || {}; return { me: q.id === 'me', tok: q.tok || '', name: p.name || q.name || '' }; };
const canSave = () => !!lob && lob.mode === 'coop' && (role === 'solo' || role === 'host');
function makeSave(id, atNext) {
  const live = w && !w.over && !atNext, s = { id, run: lob.run, at: Date.now(), role, diff: lob.diff, level: lob.level, depth: lob.depth, crew: lob.players.map(p => p.name) };
  if (live) { s.m = { name: meta.name, rows: meta.rows, theme: meta.theme, mon: meta.mon }; if (!w.pre) { s.snap = freezeWorld(w, whoIs); s.hearts = w.hearts; s.left = w.emb.reduce((a, b) => a + b, 0) + w.F.reduce((a, f) => a + (f.has ? 1 : 0), 0); } }
  return s;
}
let autoAt = 0;
function autosave(next) { if (canSave() && (w || next)) { autoAt = Date.now(); Saves.put(makeSave('auto', next)); } }
function saveNow() {
  if (!canSave() || !w) return; const r = Saves.put(makeSave(lob.run, false));
  $('psaved').textContent = r === 'ok' ? 'Saved. Find it under Saved games on the home screen.' : r === 'full' ? 'You have 8 saved games. Delete one first, from Saved games on the home screen.' : 'This browser wouldn\'t store the save. Private browsing can cause that.';
}
const saveTitle = s => s.level < CAMPAIGN.length ? `${s.level + 1}. ${CAMPAIGN[s.level].name}` : `Endless, depth ${s.depth}`;
const saveInfo = s => s.snap ? `Mid-level, ${s.hearts} heart${s.hearts === 1 ? '' : 's'}, ${s.left ? s.left + ' ember' + (s.left === 1 ? '' : 's') + ' left' : 'way out open'}` : 'Start of the level';
function loadSave(s, r) {
  if (r === 'host') host(); else startLocal('solo'); if (!lob) return;
  lob.mode = 'coop'; lob.diff = DIFF[s.diff] ? s.diff : 'normal'; lob.level = Math.max(0, Math.min(CAMPAIGN.length, s.level)); lob.depth = Math.max(1, s.depth | 0); if (s.run) lob.run = s.run; lob.load = s.m ? s : null; bview = -1;
  LS.set('next', Math.max(LS.get('next', 0), lob.level)); if (lob.level === CAMPAIGN.length) LS.set('depth', Math.max(LS.get('depth', 1), lob.depth)); uiLobby();
}
function uiHome() { const s = Saves.all()[0]; $('bcont').hidden = !s; if (s) { $('bcont').textContent = 'Continue: ' + saveTitle(s); $('bcont').onclick = () => { Snd.init(); loadSave(s, s.role === 'host' ? 'host' : 'solo'); }; } }
function uiSaves(msg) {
  const box = $('slist'), l = Saves.all(); box.textContent = ''; $('smsg').textContent = msg || (l.length ? '' : 'Nothing saved yet. Expeditions save themselves as you play.');
  for (const s of l) {
    const d = document.createElement('div'), t = document.createElement('b'), i = document.createElement('p'), r = document.createElement('div'); d.className = 'save'; r.className = 'row';
    t.textContent = saveTitle(s) + (s.id === 'auto' ? ' (autosave)' : ''); i.className = 'dim'; const when = new Date(s.at);
    i.textContent = `${saveInfo(s)}. ${DIFFS[s.diff] ? DIFFS[s.diff][0] : ''}. ${(s.crew || []).slice(0, 6).map(clean).join(', ')}. ${when.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}, ${when.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}`;
    const b = (x, c, f) => { const e = document.createElement('button'); e.textContent = x; e.className = c; e.onclick = () => f(e); r.append(e); };
    b('Play solo', '', () => loadSave(s, 'solo')); b('Host a room', 'go', () => loadSave(s, 'host'));
    b('Copy code', 'quiet', async () => { const c = Saves.code(s); $('scode').value = c; try { await navigator.clipboard.writeText(c); $('smsg').textContent = 'Code copied. Paste it under Saved games on the other device.'; } catch (e) { $('scode').focus(); $('scode').select(); $('smsg').textContent = 'Copy the code from the box below.'; } });
    b('Delete', 'quiet', e => { if (e.dataset.sure) { Saves.del(s.id); uiSaves('Deleted.'); uiHome(); } else { e.dataset.sure = 1; e.textContent = 'Really delete?'; } });
    d.append(t, i, r); box.append(d);
  }
}
function readCode() {
  const o = Saves.read($('scode').value); if (!o) { $('smsg').textContent = 'That doesn\'t look like a complete save code.'; return; }
  const b = LS.get('best', {}); for (const k in o.best) if (!b[k] || o.best[k] < b[k]) b[k] = o.best[k]; LS.set('best', b);
  const r = Saves.put({ id: 'run' + Date.now().toString(36), run: 'run' + Date.now().toString(36), at: Date.now(), role: 'solo', diff: o.diff, level: o.level, depth: o.depth, crew: [] }); $('scode').value = ''; uiSaves(r === 'ok' ? 'Added to your saved games.' : 'Couldn\'t add it. Delete a save and try again.'); uiHome();
}

function mapInfo() {
  if (lob.load && lob.mode === 'coop') return { ...lob.load.m, hint: '' };
  if (lob.mode !== 'coop') { const a = ARENAS[lob.level % ARENAS.length]; return { name: a.name, rows: a.rows, theme: lob.level % 5 }; }
  if (lob.level < CAMPAIGN.length) { const l = CAMPAIGN[lob.level]; return { name: `${lob.level + 1}. ${l.name}`, rows: l.rows, hint: l.hint, theme: l.biome, mon: l.mon }; }
  const g = genLevel(4242 + lob.depth * 31, lob.depth) || CAMPAIGN[10 + lob.depth % 40]; return { name: `Endless, depth ${lob.depth}`, rows: g.rows, hint: 'No two depths are alike.', theme: g.biome || 0, mon: g.mon };
}
function begin() {
  if (role === 'client') return; const m = mapInfo(), load = lob.mode === 'coop' ? lob.load : null; lob.load = null;
  if (lob.mode !== 'coop' && lob.players.length < 2) { while (lob.players.length < 4) addBot(); }
  lob.playing = true; meta = { name: m.name, rows: m.rows, hint: m.hint || '', theme: m.theme, mon: m.mon, mode: lob.mode, diff: lob.diff, teams: lob.teams && lob.mode === 'rush', seed: (Math.random() * 1e9) | 0, players: lob.players.map(p => ({ id: p.id, slot: p.slot, name: p.name, bot: !!p.bot || !p.on })) };
  setWorld(meta); if (meta.hint) { w.pre = 260; w.t = -110; } if (load && load.snap) { thawWorld(w, load.snap, whoIs); big(m.name, 'Picking up where you left off'); } autosave(); evq = []; paused = false; sendAll({ k: 'start', m: meta }); sendLobby();
}
function setWorld(m) {
  w = mkWorld({ rows: m.rows, mon: m.mon }, m); w.uid = ++uid; theme = m.theme; demo = null; acc = 0; seq = 0; pend = []; buf = []; err = [0, 0]; outq = []; sentVer = 0; playT = 0;
  for (const p of w.P) { const q = m.players.find(a => a.slot === p.slot); p.name = q ? q.name : ''; p.q = []; p.ack = 0; p.starve = 0; p.seen = 0; }
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  Draw.reset(); Snd.song(m.seed); show(''); $('hud').hidden = false; $('pad').hidden = !isTouch; layout(); lastBeep = 9; big(m.name, m.mode === 'coop' ? m.hint : MODES[m.mode][1]); hudKey = ''; $('toast').textContent = ''; releaseAll();
  try { if (navigator.wakeLock && !document.hidden) navigator.wakeLock.request('screen').catch(() => {}); } catch (e) {}
}
function addBot() { const s = freeSlot(); if (s >= 0) lob.players.push({ id: 'bot' + s, slot: s, name: BOTS[s], bot: true, on: true }); }
let bview = -1;
function uiLobby() {
  const host = role !== 'client', on = role !== 'solo'; $('share').hidden = !on; $('rcode').textContent = room || '.....'; $('binv').disabled = !room;
  const ul = $('plist'); ul.textContent = '';
  for (const p of lob.players.slice().sort((a, b) => a.slot - b.slot)) {
    const li = document.createElement('li'), d = document.createElement('i'), s = document.createElement('span'); d.className = 'dot'; d.style.background = COL[p.slot]; s.textContent = p.name + (p.slot === mySlot ? ' (you)' : p.bot ? ' (bot)' : !p.on ? ' (reconnecting)' : ''); li.append(d, s);
    if (host && p.id !== 'me') { const b = document.createElement('button'); b.className = 'quiet'; b.textContent = 'Remove'; b.onclick = () => { const c = conns.get(p.id); if (c) { tx(c, { k: 'no', why: 'The host removed you from the room.' }); setTimeout(() => c.close(), 300); conns.delete(p.id); } lob.players = lob.players.filter(q => q !== p); sync(); }; li.append(b); } ul.append(li);
  }
  $('hostadd').hidden = !host; $('opts').hidden = !host; $('bbot').disabled = freeSlot() < 0; $('bcouch').disabled = freeSlot() < 0 || lob.players.some(p => p.id === 'couch');
  const opts = (el, o, cur, cb) => { el.textContent = ''; for (const [k, a, b] of o) { const q = document.createElement('button'); q.setAttribute('aria-pressed', String(k === cur)); q.append(a); if (b) { const s = document.createElement('small'); s.textContent = b; q.append(s); } q.onclick = () => { Snd.play('ui'); cb(k); sync(); }; el.append(q); } };
  if (host) {
    opts($('modes'), Object.entries(MODES).map(([k, v]) => [k, ...v]), lob.mode, k => { if ((k === 'coop') !== (lob.mode === 'coop')) { lob.level = k === 'coop' ? Math.min(CAMPAIGN.length, LS.get('next', 0)) : 0; bview = -1; } lob.mode = k; });
    const best = LS.get('best', {}); $('lvh').textContent = lob.mode === 'coop' ? 'Level' : 'Arena';
    const co = lob.mode === 'coop', N = CAMPAIGN.length; $('biomes').hidden = !co; if (bview < 0) bview = Math.min(5, lob.level / 10 | 0);
    if (co) opts($('biomes'), THEME.map((t, b) => [b, t.name, `Levels ${b * 10 + 1} to ${b * 10 + 10}`]).concat([[5, 'Endless', 'Depth ' + lob.depth]]), bview, b => { bview = b; const n = LS.get('next', 0); lob.load = null; lob.level = b === 5 ? N : (n / 10 | 0) === b ? n : b * 10; });
    $('levels').hidden = co && bview === 5;
    opts($('levels'), co ? CAMPAIGN.map((l, i) => [i, `${i + 1}. ${l.name}`, best[i] ? 'Best ' + mmss(best[i]) : '']).slice(bview * 10, bview * 10 + 10) : ARENAS.map((l, i) => [i, l.name]), lob.level, k => { lob.level = k; lob.load = null; });
    opts($('diffs'), Object.entries(DIFFS).map(([k, v]) => [k, ...v]), lob.diff, k => { lob.diff = k; LS.set('diff', k); });
    $('teamrow').hidden = lob.mode !== 'rush'; opts($('teams'), [[false, 'Everyone for themselves'], [true, 'Two teams', 'Odd against even seats']], lob.teams, k => { lob.teams = k; });
  }
  $('resume').hidden = !(host && lob.load && lob.mode === 'coop'); if (lob.load) $('rtext').textContent = `Saved game: ${saveTitle(lob.load)}. ${saveInfo(lob.load)}.`;
  $('bstart').textContent = lob.load && lob.mode === 'coop' ? 'Continue' : 'Start'; $('bstart').hidden = !host; $('wait').textContent = host ? (lob.mode !== 'coop' && lob.players.length < 2 ? 'Bots will fill in if you start alone.' : '') : `Waiting for the host to start ${MODES[lob.mode][0]}.`;
}
function sync() { uiLobby(); sendLobby(); }
const mmss = t => { const s = Math.max(0, Math.ceil(t / 60)); return (s / 60 | 0) + ':' + String(s % 60).padStart(2, '0'); };

// ---------- network ----------
const LAG = local ? +(new URLSearchParams(location.search).get('lag') || 0) : 0;
const tx = (c, m) => { const go = () => { try { if (c.open) c.send(m); } catch (e) {} }; if (LAG) { m = JSON.parse(JSON.stringify(m)); const at = Math.max((c.due || 0), performance.now() + LAG * (0.7 + Math.random() * 0.6)); c.due = at + 0.01; setTimeout(go, at - performance.now()); } else go(); };
const sendAll = m => { for (const c of conns.values()) tx(c, m); };
const pubLobby = () => ({ mode: lob.mode, diff: lob.diff, level: lob.level, depth: lob.depth, teams: lob.teams, playing: lob.playing, players: lob.players.map(p => ({ slot: p.slot, name: p.name, bot: !!p.bot, on: p.on })) });
function sendLobby() { if (role === 'host') for (const [id, c] of conns) { const p = lob.players.find(q => q.id === id); if (p) tx(c, { k: 'lobby', l: pubLobby(), you: p.slot, room }); } }
function mkPeer(id) {
  const o = {}; const q = new URLSearchParams(location.search).get('ps');
  if (local && q) { o.host = 'localhost'; o.port = +q; o.path = '/'; o.config = { iceServers: [] }; }
  return id ? new Peer(id, o) : new Peer(o);
}
const newCode = () => Array.from({ length: 5 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ'[(Math.random() * 23) | 0]).join('');
function host(n = 0) {
  if (!n) startLocal('host'); const code = newCode(); const p = peer = mkPeer(PRE + code); room = ''; uiLobby();
  p.on('open', () => { if (peer !== p) return; room = code; uiLobby(); history.replaceState(null, '', location.pathname + location.search); });
  p.on('connection', c => { c.on('data', m => hostGot(c, m)); c.on('close', () => hostLost(c)); c.on('error', () => hostLost(c)); });
  p.on('disconnected', () => { if (peer === p && !p.destroyed) setTimeout(() => { if (peer === p && p.disconnected && !p.destroyed) try { p.reconnect(); } catch (e) {} }, 1500); });
  p.on('error', e => {
    if (peer !== p) return; if (e.type === 'unavailable-id' && !room && n < 5) { p.destroy(); host(n + 1); return; }
    if (!room) { p.destroy(); peer = null; toast('Online rooms need an internet connection. You can still play on this device.'); role = 'solo'; uiLobby(); }
  });
}
function hostGot(c, m) {
  if (role !== 'host' || !m || typeof m !== 'object') return;
  if (m.k === 'hi') {
    if (m.v !== VER) return tx(c, { k: 'no', why: 'Your game is a different version from the host\'s. Both of you should refresh.' });
    const t = String(m.tok || '').slice(0, 40); if (!t) return;
    let p = lob.players.find(q => q.tok === t);
    if (p) { const old = conns.get(p.id); if (old && old !== c) { conns.delete(p.id); try { old.close(); } catch (e) {} } p.on = true; p.name = clean(m.name) || p.name; }
    else {
      let s = freeSlot(); if (s < 0) { const b = lob.players.find(q => q.bot && !lob.playing); if (b) { lob.players = lob.players.filter(q => q !== b); s = b.slot; } }
      if (s < 0) return tx(c, { k: 'no', why: 'That room is full.' });
      p = { id: 'r' + (++uid) + Math.random().toString(36).slice(2, 7), slot: s, name: clean(m.name) || 'Player ' + (s + 1), tok: t, on: true }; lob.players.push(p);
    }
    c.pid = p.id; conns.set(p.id, c); c.seen = Date.now();
    if (w && lob.playing) { const q = w.P.find(a => a.id === p.id); if (q) { q.bot = false; q.q = []; q.ack = 0; q.seen = 0; } else toast(p.name + ' joins next round'); tx(c, { k: 'start', m: meta, late: 1 }); c.full = 1; }
    sync(); return;
  }
  const p = lob.players.find(q => q.id === c.pid); if (!p || conns.get(p.id) !== c) return; c.seen = Date.now();
  if (m.k === 'in' && w && Array.isArray(m.b) && m.b.length <= 64 && m.u === meta.seed) {
    const q = w.P.find(a => a.id === p.id); if (!q || q.bot) return; let s = m.s | 0;
    for (const b of m.b) { if (s > q.seen) { q.seen = s; q.q.push([s, b & 255]); } s++; } if (q.q.length > 90) q.q.splice(0, q.q.length - 30);
  } else if (m.k === 'ping') tx(c, { k: 'pong', t: m.t }); else if (m.k === 'bye') { lob.players = lob.players.filter(q => q !== p); conns.delete(p.id); takeOver(p); toast(p.name + ' left'); sync(); }
}
function takeOver(p) { const q = w && w.P.find(a => a.id === p.id); if (q) { q.bot = true; q.goal = -1; } }
function hostLost(c) {
  const p = lob && lob.players.find(q => q.id === c.pid); if (!p || conns.get(p.id) !== c) return; conns.delete(p.id); p.on = false; takeOver(p);
  toast(p.name + ' dropped. ' + (lob.playing ? 'A bot is filling in.' : '')); sync(); setTimeout(() => { if (lob && !p.on && !lob.playing) { lob.players = lob.players.filter(q => q !== p); sync(); } }, 45000);
}
function join(code, again) {
  code = String(code).toUpperCase().replace(/[^A-Z]/g, ''); if (code.length !== 5) { $('err').textContent = 'Room codes are five letters.'; return; }
  Snd.init(); const nm = clean($('name').value) || 'Player'; LS.set('name', nm); $('err').textContent = again ? '' : 'Joining ' + code + '...'; gone = false;
  if (peer) { const o = peer; peer = null; o.destroy(); } const p = peer = mkPeer();
  clearTimeout(joinTimer); joinTimer = setTimeout(() => { if (peer === p && !(up && up.open && lastMsg)) lost('Couldn\'t reach that room. Check the code and that the host still has the game open. Some work and school networks block this; mobile data usually works.'); }, 15000);
  lastMsg = 0; p.on('open', () => {
    if (peer !== p) return; const c = up = p.connect(PRE + code, { reliable: true });
    c.on('open', () => { room = code; tx(c, { k: 'hi', v: VER, name: nm, tok }); }); c.on('data', m => { if (up === c) clientGot(m); }); c.on('close', () => { if (up === c) lost(); });
  });
  p.on('error', e => { if (peer !== p) return; if (e.type === 'peer-unavailable') lost('No open room with that code. Ask the host to check it.'); else if (!lastMsg) lost('Couldn\'t connect. Check your internet and try again.'); });
}
function lost(why) {
  if (gone) return; clearTimeout(joinTimer); const was = role === 'client'; if (peer) { const o = peer; peer = null; up = null; o.destroy(); }
  if (was && retry < 4 && room) { retry++; toast('Connection lost. Trying to get back in...'); const r = room; setTimeout(() => { if (role === 'client' && !peer) join(r, true); }, 1200 * retry); return; }
  leave(true); $('err').textContent = was ? 'The connection to the host ended.' : (why || 'The connection closed.');
}
function clientGot(m) {
  lastMsg = Date.now(); if (!m) return;
  if (m.k === 'no') { gone = true; leave(true); $('err').textContent = String(m.why).slice(0, 160); return; }
  if (m.k === 'lobby') { retry = 0; clearTimeout(joinTimer); const first = role !== 'client'; role = 'client'; lob = m.l; mySlot = m.you; demo = null; $('err').textContent = ''; if (first) { w = null; history.replaceState(null, '', location.pathname + location.search + '#' + room); } if (!lob.playing) { w = null; $('hud').hidden = true; $('pad').hidden = true; big(''); show('lobby'); } uiLobby(); }
  if (m.k === 'start') { role = 'client'; meta = m.m; setWorld(meta); }
  if (m.k === 's' && w) gotSnap(m);
  if (m.k === 'pong') rtt = Math.round(performance.now() - m.t);
}
const PF = ['x', 'y', 'dir', 'st', 'mv', 'fall', 'lock', 'fast', 'trap', 'out', 'outY', 'nf', 'nfT', 'frost', 'sh', 'item', 'score', 'got', 'traps', 'falls', 'pu', 'slow', 'shd', 'mag', 'pl'];
const FF = ['x', 'y', 'dir', 'st', 'mv', 'fall', 'trap', 'has', 'kind', 'lock', 'out', 'id', 'wind', 'ch', 'mk'];
const pack = (o, f) => f.map(k => typeof o[k] === 'number' ? Math.round(o[k] * 100) / 100 : o[k]), unpack = (o, a, f) => { f.forEach((k, i) => { o[k] = a[i]; }); return o; };
function snapshot() {
  const hl = []; for (let i = 0; i < W * H; i++) if (w.hole[i]) hl.push(i, w.hole[i]);
  const br = []; for (let i = 0; i < W * H; i++) if (w.brit[i]) br.push(i, w.brit[i]);
  const s = { k: 's', u: meta.seed, t: w.t, pre: w.pre, left: w.left, h: w.hearts, o: w.open ? 1 : 0, fz: w.freeze, hl, br, P: w.P.map(p => pack(p, PF)), F: w.F.map(p => pack(p, FF)), ev: evq, pz: paused ? 1 : 0, over: w.over, ky: w.key ? 1 : 0, cl: w.clouds, xt: w.exitT, dc: w.decoy, sn: w.snares }; evq = [];
  const full = () => { const e = []; for (let i = 0; i < W * H; i++) if (w.emb[i]) e.push(i); return { em: e, it: w.items, bu: w.burn }; };
  const ch = sentVer !== w.ver, f = ch || [...conns.values()].some(c => c.full) ? full() : null; sentVer = w.ver;
  for (const [id, c] of conns) { const p = w.P.find(q => q.id === id); if (c.dataChannel && c.dataChannel.bufferedAmount > 200000) { c.full = 1; continue; } tx(c, { ...s, a: p ? p.ack : 0, ...(ch || c.full ? f : {}) }); c.full = 0; }
}
function gotSnap(s) {
  if (s.u !== meta.seed) return; const me = w.P.find(p => p.slot === mySlot), ox = me ? me.x + err[0] : 0, oy = me ? me.y + err[1] : 0;
  w.pre = s.pre; w.t = s.t; w.left = s.left; w.hearts = s.h; w.open = !!s.o; w.freeze = s.fz; w.key = !!s.ky; w.exitT = s.xt || 0; w.clouds = s.cl; w.decoy = s.dc; w.snares = s.sn; paused = !!s.pz;
  w.hole.fill(0); for (let i = 0; i < s.hl.length; i += 2) w.hole[s.hl[i]] = s.hl[i + 1]; w.brit.fill(0); for (let i = 0; i < s.br.length; i += 2) w.brit[s.br[i]] = s.br[i + 1];
  if (s.em) { w.emb.fill(0); for (const i of s.em) w.emb[i] = 1; w.items = s.it; for (const i of s.bu) w.g[i] = AIR; }
  const P = s.P.map(a => unpack({}, a, PF)), F = s.F.map(a => unpack({}, a, FF)); buf.push({ t: s.t, P, F }); if (buf.length > 40) buf.shift(); if (Math.abs(playT - (s.t - 6)) > 24) playT = s.t - 6;
  w.P.forEach((p, i) => { if (P[i]) Object.assign(p, P[i]); }); w.F = F.map((f, i) => Object.assign(w.F[i] || { foe: 1 }, f));
  w.trap.fill(0); for (const f of w.F) if (f.st === 1 && f.trap) w.trap[cellOf(f)] = 1; for (const p of w.P) if (p.st === 1 && p.frost && p.trap) w.trap[cellOf(p)] = 1;
  pend = pend.filter(a => a[0] > s.a);
  if (me && me.st === 1 && !w.pre && !paused) { for (const a of pend) { stepBody(w, me, a[1]); me.pu = a[1] & 64 ? 1 : 0; } err = [ox - me.x, oy - me.y]; const q = Math.hypot(...err); stats.n++; if (q > 3) stats.off++; if (q > 1.6 * T) { stats.jump++; err = [0, 0]; } } else { err = [0, 0]; }
  for (const e of s.ev) onEvent(e); if (s.over && !w.over) { w.over = s.over; finish(); }
}
function leave(quiet) {
  if (w && !w.over) autosave();
  if (!quiet && up && up.open) tx(up, { k: 'bye' }); if (role === 'host') sendAll({ k: 'no', why: 'The host closed the room.' }); gone = true;
  const o = peer; peer = null; up = null; conns = new Map(); if (o) setTimeout(() => o.destroy(), 250); role = 'none'; w = null; lob = null; room = ''; retry = 0; paused = false; clearTimeout(endTimer);
  history.replaceState(null, '', location.pathname + location.search); $('hud').hidden = true; $('pad').hidden = true; big(''); Snd.stop(); show('home'); uiHome(); startDemo();
}

// ---------- feedback ----------
const stats = { n: 0, off: 0, jump: 0 }; let carryTold = false, hudKey = '', lastBeep = 9, endTimer = 0;
function big(a, b) { const e = $('big'); e.textContent = a || ''; if (b) { const s = document.createElement('small'); s.textContent = b; e.append(s); } }
function toast(t, ms = 3500) { const d = document.createElement('div'); d.textContent = t; const b = $('toast'); b.append(d); b.append(document.createElement('br')); while (b.children.length > 6) b.firstChild.remove(); setTimeout(() => { if (d.nextSibling) d.nextSibling.remove(); d.remove(); }, ms); }
const nameOf = s => { const p = w && w.P.find(q => q.slot === s); return p ? p.name || 'Someone' : 'Someone'; };
function onEvent(e, quiet) {
  const [k, x, y, a] = e, cx = x + T / 2, cy = y + T / 2, S1 = quiet ? () => {} : Snd.play;
  if (k === 'd') { S1('dig'); Draw.add(cx, cy, 14, '#d5f3ff', 1); Draw.add(cx, cy, 6, '#ffb45a', 1.2); }
  else if (k === 'e') { S1('ember'); Draw.add(cx, cy, 10, '#ffc766', 1.1, -0.02); } else if (k === 'i') S1('item'); else if (k === 'r') { S1('freeze'); Draw.add(cx, y, 4, '#ffffff', 0.5); }
  else if (k === 'x') { S1('hurt'); Draw.add(cx, cy, 26, COL[a] || '#fff', 1.8); if (a === mySlot && !quiet) Draw.bump(9); } else if (k === 's') { S1('shatter'); Draw.add(cx, cy, 28, '#cfeaff', 2); } else if (k === 't') S1('trap'); else if (k === 'l') { S1('ember'); Draw.add(cx, cy, 12, '#ffc766', 1.2, -0.02); }
  else if (k === 'n') Draw.add(cx, cy, 12, '#bfe2ff', 1); else if (k === 'b') Draw.add(cx, cy, 14, '#ffe4a8', 1, -0.03);
  else if (k === 'ub') { S1('boom'); Draw.add(cx, cy, 50, '#ffae4a', 3); if (!quiet) Draw.bump(12); } else if (k === 'uz') S1('bell'); else if (k === 'us') S1('bell'); else if (k === 'um' || k === 'ud') S1('item'); else if (k === 'ut') S1('trap');
  else if (k === 'h') { S1('shatter'); Draw.add(cx, cy, 24, '#c8f3ff', 2); } else if (k === 'p') { S1('exit'); Draw.add(cx, cy, 20, '#c9b8ff', 1.4, -0.02); } else if (k === 'q') { S1('puff'); Draw.add(cx, cy, 18, '#d99be8', 1.2, -0.01); }
  else if (k === 'a') S1('windup'); else if (k === 'v') { S1('blink'); Draw.add(cx, cy, 20, '#ffe28a', 1.6); } else if (k === 'f') Draw.add(cx, cy, 16, '#ff9a5a', 1.6); else if (k === 'j') { S1('trap'); Draw.add(cx, cy, 14, '#e9e4da', 1.4); } else if (k === 'uw') S1('boots');
  else if (quiet) return; else if (k === 'y') { S1('open'); toast(`${nameOf(a)} found the key. The gates are open!`); } else if (k === 'o') { S1('open'); toast('The way out is open. Climb a golden ladder!'); }
  else if (k === 'w') { S1('exit'); Draw.add(cx, cy, 20, '#ffe08a', 1.6, -0.03); if (w.P.length > 1) toast(nameOf(a) + ' got out'); } else if (k === 'g') { S1('go'); big('Go!'); setTimeout(() => { if (w && !w.over && w.t < 330) big(''); }, 700); }
  else if (k === 'k') toast(`${nameOf(x)} ${y === undefined ? '' : a ? 'iced over ' : 'got '}${nameOf(y)}`); else if (k === 'c') { S1('hurt'); toast(`${nameOf(x)} passed the frost to ${nameOf(y)}`); if (y === mySlot) { Draw.bump(8); big('You\'re frozen!', 'Catch someone to thaw'); setTimeout(() => { if (w && !w.over) big(''); }, 1600); } }
}
function hud() {
  const me = w.P.find(p => p.slot === mySlot); let n = 0; for (let i = 0; i < W * H; i++) n += w.emb[i]; const held = w.F.reduce((a, f) => a + (f.has ? 1 : 0), 0); n += held;
  if (w.mode === 'coop' && !w.open && !w.over && held && n === held && w.told !== 2) { w.told = 2; toast(`${held === 1 ? 'A creature has the last ember' : 'Creatures have the last embers'}. Melt the ice in front of it so it falls in, then grab the ember above the hole.`, 9000); }
  else if (w.mode === 'coop' && held && !w.told && !carryTold) { w.told = 1; carryTold = true; toast('A creature picked up an ember. Trap it in a hole to make it drop it.', 6000); }
  const st = w.mode === 'coop' ? `\u2665 ${w.hearts}   ${w.open ? 'Climb out!' + (w.exitT ? ` ${mmss(EXIT_T - w.exitT)} left` : '') : n + ' ember' + (n === 1 ? '' : 's') + ' left' + (held ? ` (${held} carried)` : '') + (w.key ? '' : ', find the key')}   ${mmss(Math.max(0, w.t - 150))}` : mmss(w.left);
  const it = me && me.item, tm = w.teams ? [0, 1].map(t => w.P.filter(p => p.slot % 2 === t).reduce((a, p) => a + p.score, 0)) : null;
  const k = st + it + (w.mode === 'coop' && w.P.length < 2 ? '' : w.P.map(p => p.score + ',' + p.frost + p.st + p.name).join()) + (role === 'client' ? rtt > 250 : ''); if (k === hudKey) return; hudKey = k;
  $('stat').textContent = st + (it ? '   Item: ' + ({ b: 'flare', z: 'bell', w: 'boots', s: 'glass dome', m: 'magnet', d: 'decoy', t: 'snare' })[it] : '') + (role === 'client' && rtt > 250 ? '   Slow connection' : '');
  const sc = $('scores'); sc.textContent = ''; sc.hidden = w.P.length < 2;
  if (tm) { const s = document.createElement('span'); s.textContent = `Amber side ${tm[0]} : ${tm[1]} Coral side`; sc.append(s); }
  for (const p of w.P) { const s = document.createElement('span'), i = document.createElement('i'); i.style.background = p.frost ? '#cdf3ff' : COL[p.slot]; s.append(i, `${p.name} ${p.score}`); s.style.opacity = p.st === 0 ? 0.5 : 1; sc.append(s); }
  const u = $('bui').getContext('2d'); u.clearRect(0, 0, 96, 96); if (it) Draw.icon(u, it, 48, 48, 26); $('bu').style.opacity = it ? 1 : 0.35;
}
function finish() {
  const o = w.over, co = w.mode === 'coop'; big(''); Snd.play(o.win ? 'win' : 'lose'); if (role !== 'client') lob.playing = false;
  if (co && o.win && role !== 'client') { const t = o.t - 150; if (lob.level < CAMPAIGN.length) { const b = LS.get('best', {}); if (!b[lob.level] || t < b[lob.level]) b[lob.level] = t; LS.set('best', b); LS.set('next', Math.max(LS.get('next', 0), Math.min(CAMPAIGN.length, lob.level + 1))); } else LS.set('depth', lob.depth + 1);
    const l0 = lob.level, d0 = lob.depth; if (lob.level < CAMPAIGN.length) lob.level++; else lob.depth++; autosave(true); lob.level = l0; lob.depth = d0; }
  const wid = w.uid; clearTimeout(endTimer); endTimer = setTimeout(() => {
    if (!w || w.uid !== wid) return; $('pad').hidden = true; const s = w.P.slice().sort((a, b) => b.score - a.score); let t;
    if (co) t = o.win ? `Level cleared in ${mmss(o.t - 150)}` : 'The cold wins this one';
    else if (w.teams) { const q = [0, 1].map(z => w.P.filter(p => p.slot % 2 === z).reduce((a, p) => a + p.score, 0)); t = q[0] === q[1] ? 'A tie!' : (q[0] > q[1] ? 'Amber' : 'Coral') + ' side wins'; } else t = s.length > 1 && s[0].score === s[1].score ? 'A tie!' : s[0].name + ' wins';
    $('endt').textContent = t; const tb = document.createElement('table'), row = (l, h) => { const r = document.createElement('tr'); for (const q of l) { const d = document.createElement(h ? 'th' : 'td'); d.append(q); r.append(d); } tb.append(r); };
    row(['Player', co ? 'Embers' : 'Score', co ? 'Shattered' : 'Trapped', 'Falls'], 1); for (const p of s) { const n = document.createElement('span'), i = document.createElement('i'); i.className = 'dot'; i.style.background = COL[p.slot]; n.append(i, p.name || 'Player'); row([n, String(p.score), String(p.traps), String(p.falls)]); }
    $('endb').textContent = ''; $('endb').append(tb); const h = role !== 'client'; for (const q of ['elob', 'eagain', 'enext']) $(q).hidden = !h; if (h) $('enext').textContent = co ? 'Next level' : 'Next arena'; if (co && !o.win) $('enext').hidden = true; $('eagain').className = co && !o.win ? 'go' : ''; $('endw').textContent = h ? '' : 'Waiting for the host to pick what\'s next.'; show('end');
  }, 1300);
}
function togglePause() {
  if (!inGame() || !$('end').hidden) return; const open = $('pause').hidden; releaseAll(); if (open) { show('pause'); const h = role !== 'client'; $('pt').textContent = h ? 'Paused' : 'Menu'; $('prestart').hidden = $('plobby').hidden = !h; $('psave').hidden = !(canSave() && !w.over); $('psaved').textContent = h || w.mode !== 'coop' ? '' : 'The host can save this game.'; if (h) paused = true; } else { show(''); if (role !== 'client') paused = false; } if (role === 'host') snapshot();
}
function toLobby() { if (role === 'client') return; if (w && !w.over) autosave(); bview = -1; clearTimeout(endTimer); w = null; paused = false; lob.playing = false; lob.players = lob.players.filter(p => p.on); $('hud').hidden = true; $('pad').hidden = true; big(''); Snd.stop(); show('lobby'); sync(); }

// ---------- loop ----------
const save = l => { for (const p of l) { p.px = p.x; p.py = p.y; } };
function simTick() {
  if (demo && !w) { save(demo.P); save(demo.F); stepWorld(demo, () => []); for (const e of demo.ev) onEvent(e, true); demo.ev.length = 0; if (demo.over || demo.t > 60 * 100) startDemo(); return; }
  if (!w) return;
  if (role === 'client') return clientTick();
  if (paused) { if (role === 'host' && ++tk % 12 === 0) snapshot(); return; }
  save(w.P); save(w.F); const couch = lob.players.some(p => p.id === 'couch'), mine = { me: readInput(0, couch) }; if (couch) mine.couch = readInput(1, true);
  for (const p of w.P) if (p.q.length && (w.pre || p.st !== 1 || w.over)) { p.ack = p.q[p.q.length - 1][0]; p.q.length = 0; }
  stepWorld(w, p => {
    if (p.id in mine) return [mine[p.id]];
    if (!p.q.length) return ++p.starve > 24 ? [0] : []; p.starve = 0; const n = p.q.length > 9 ? 2 : 1, r = []; for (let k = 0; k < n && p.q.length; k++) { const a = p.q.shift(); p.ack = a[0]; r.push(a[1]); } return r;
  });
  if (w.pre) { const s = Math.ceil(w.pre / 50); if (s !== lastBeep && s <= 3) { lastBeep = s; Snd.play('beep'); } }
  for (const e of w.ev) { onEvent(e); if (role === 'host') evq.push(e); } w.ev.length = 0;
  if (w.over && !w.done) { w.done = 1; finish(); if (role === 'host') snapshot(); }
  if (role === 'host' && ++tk % 3 === 0) snapshot();
}
function clientTick() {
  const me = w.P.find(p => p.slot === mySlot); if (paused || w.over) return;
  const b = readInput(0, false); playT++; const want = buf.length ? buf[buf.length - 1].t - 6 : playT; playT += Math.max(-1, Math.min(1, (want - playT) * 0.06)); if (w.t % 1 === 0) err = [err[0] * 0.82, err[1] * 0.82];
  if (!me) return; save([me]);
  for (let i = 0; i < W * H; i++) if (w.hole[i] > 1) w.hole[i]--;
  seq++; if (!w.pre && me.st === 1) { stepBody(w, me, b); if (me.dug >= 0) Snd.play('dig'); pend.push([seq, b]); if (pend.length > 120) pend.shift(); } if (w.pre) { const s = Math.ceil(w.pre / 50); if (s !== lastBeep && s <= 3) { lastBeep = s; Snd.play('beep'); } }
  outq.push(b); if (outq.length >= 2 && up) { tx(up, { k: 'in', u: meta.seed, s: seq - outq.length + 1, b: outq }); outq = []; }
}
function view(al) {
  const v = w || demo; if (!v) return null;
  if (role !== 'client') { for (const p of v.P.concat(v.F)) { const j = p.px === undefined || Math.abs(p.x - p.px) + Math.abs(p.y - p.py) > T; p.rx = j ? p.x : p.px + (p.x - p.px) * al; p.ry = j ? p.y : p.py + (p.y - p.py) * al; } return v; }
  let a = buf[0], b = buf[0]; for (const s of buf) { if (s.t <= playT) a = s; b = s; if (s.t > playT) break; } const f = a && b && b.t > a.t ? Math.max(0, Math.min(1, (playT - a.t) / (b.t - a.t))) : 0;
  const mix = (A, B) => A.map((p, i) => { const q = B[i] || p, j = Math.abs(p.x - q.x) + Math.abs(p.y - q.y) > 1.5 * T; return { ...p, rx: j ? q.x : p.x + (q.x - p.x) * f, ry: j ? q.y : p.y + (q.y - p.y) * f }; });
  if (!a) { for (const p of v.P.concat(v.F)) { p.rx = p.x; p.ry = p.y; } return v; }
  const P = mix(a.P, b.P).map((p, i) => { const m = w.P[i]; if (m && m.slot === mySlot) { const j = m.px === undefined || Math.abs(m.x - m.px) + Math.abs(m.y - m.py) > T; m.rx = (j ? m.x : m.px + (m.x - m.px) * al) + err[0]; m.ry = (j ? m.y : m.py + (m.y - m.py) * al) + err[1]; return m; } return Object.assign(p, { slot: m.slot, name: m.name }); });
  return { P, F: mix(a.F, b.F) };
}
const STEP = 1000 / 60; let ft = 0;
function advance(now) { let d = now - last; last = now; if (d > 2500) d = 2500; if (d > 200 && role !== 'host') d = STEP; acc += d; let n = 0; while (acc >= STEP && n++ < 160) { acc -= STEP; simTick(); } }
function loop(now) { requestAnimationFrame(loop); if (document.hidden) return; advance(now); ft++; const v = view(Math.min(1, acc / STEP)); if (v) Draw.frame(w || demo, v, w ? (paused ? w.t : ft) : ft, theme, w ? mySlot : -1); if (w) hud(); }
// keep hosting when the tab is in the background
try { const wk = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),33)'], { type: 'text/javascript' }))); wk.onmessage = () => { if (document.hidden && role === 'host') advance(performance.now()); }; } catch (e) {}
document.addEventListener('visibilitychange', () => { if (document.hidden && w && !w.over) autosave(); }); // phones may close a hidden page without warning
setInterval(() => {
  if (w && !w.over && !w.pre && !paused && Date.now() - autoAt > 10000) autosave();
  if (role === 'client' && up) { tx(up, { k: 'ping', t: performance.now() }); if (lastMsg && Date.now() - lastMsg > 9000) { lastMsg = Date.now(); lost(); } }
  if (role === 'host') for (const c of [...conns.values()]) if (c.seen && Date.now() - c.seen > 12000) { hostLost(c); try { c.close(); } catch (e) {} }
}, 2000);
function startDemo() { const a = ARENAS[(Math.random() * ARENAS.length) | 0]; theme = (Math.random() * 5) | 0; demo = mkWorld(a, { mode: 'rush', diff: 'normal', seed: (Math.random() * 1e9) | 0, players: [0, 1, 2, 3].map(i => ({ id: i, slot: i, bot: 1 })) }); demo.pre = 0; demo.uid = ++uid; }
function layout() {
  const z = Math.max(1, Math.min(2.6, innerWidth / 1400, innerHeight / 760)); document.documentElement.style.setProperty('--z', z.toFixed(2)); document.documentElement.style.setProperty('--zw', Math.max(1, Math.min(z, innerHeight / 900)).toFixed(2)); // bigger text on big screens
 const r = $('stage').getBoundingClientRect(); Draw.size(r.width, r.height); }

// ---------- buttons ----------
$('bhost').onclick = () => host(); $('bsolo').onclick = () => startLocal('solo'); $('bjoin').onclick = () => join($('code').value); $('bstart').onclick = begin; $('bleave').onclick = () => leave(); $('bbot').onclick = () => { addBot(); sync(); };
$('bcouch').onclick = () => { const s = freeSlot(); if (s >= 0) lob.players.push({ id: 'couch', slot: s, name: 'Player ' + (s + 1), on: true }); sync(); };
$('psave').onclick = saveNow; $('bsaves').onclick = () => { uiSaves(); show('saves'); }; $('savesx').onclick = () => show('home'); $('sread').onclick = readCode; $('rover').onclick = () => { lob.load = null; sync(); };
$('bmenu').onclick = togglePause; $('presume').onclick = togglePause; $('prestart').onclick = () => begin(); $('plobby').onclick = toLobby; $('elob').onclick = toLobby; $('pleave').onclick = () => leave(); $('eagain').onclick = () => begin();
$('enext').onclick = () => { if (lob.mode !== 'coop') lob.level = (lob.level + 1) % ARENAS.length; else if (lob.level < CAMPAIGN.length) lob.level++; else lob.depth++; begin(); };
let howFrom = 'home';
const GUIDE = [['Creatures', [[0, 'Shiverling', 'Chases the closest player. Some try to cut you off.'], [3, 'Puffcap', 'Slow, but leaves spore clouds that slow you too.'], [4, 'Windup', 'Charges when it sees you on its floor. Melt a hole in its path.'], [5, 'Drifter', 'Floats over holes. The flash of melting stuns it.'], [6, 'Blinker', 'Marks where you stand with a ring, then appears there.']]],
  ['Obstacles', [['thorn', 'Thorns', 'They hurt you, not creatures. A flare burns them.'], ['belt', 'Belts', 'Carry you along. You can run against them.'], ['vent', 'Steam', 'Bursts on a beat. Wait, then run.'], ['gate', 'Gates', 'One key opens them all.'], ['port', 'Doorways', 'Press up to step through to the other one.']]],
  ['Items', [['b', 'Flare', 'Melts everything around you.'], ['z', 'Bell', 'Stops all the creatures.'], ['w', 'Boots', 'Makes you quick.'], ['s', 'Glass dome', 'Absorbs one hit.'], ['t', 'Snare', 'Holds the next creature that steps on it.'], ['m', 'Magnet', 'Pulls in nearby embers.'], ['d', 'Decoy', 'Creatures chase it instead of you.']]]];
for (const [h, l] of GUIDE) { const t = document.createElement('h3'), d = document.createElement('div'); t.textContent = h; d.className = 'guide'; for (const [k, n, x] of l) { const e = document.createElement('div'), v = document.createElement('canvas'), q = document.createElement('p'), b = document.createElement('b'); v.width = v.height = 96; b.textContent = n + '. '; q.append(b, x); e.append(v, q); d.append(e); Draw.portrait(v, k); } $('guide').append(t, d); }
$('bhow').onclick = () => { howFrom = 'home'; show('how'); }; $('phow').onclick = () => { howFrom = 'pause'; show('how'); }; $('howx').onclick = () => show(howFrom);
$('binv').onclick = async () => { const u = location.href.split('#')[0].split('?')[0] + '#' + room; try { if (navigator.share && isTouch) { await navigator.share({ title: 'Thawbreakers', text: 'Join my Thawbreakers room: ' + room, url: u }); return; } } catch (e) { if (e.name === 'AbortError') return; } try { await navigator.clipboard.writeText(u); toast('Invite link copied'); } catch (e) { prompt('Copy this link', u); } };
const sndUi = () => { Snd.set(set.s, set.m); LS.set('set', set); document.querySelectorAll('.snd').forEach(b => { b.textContent = 'Sound ' + (set.s ? 'on' : 'off'); }); document.querySelectorAll('.mus').forEach(b => { b.textContent = 'Music ' + (set.m ? 'on' : 'off'); }); };
document.querySelectorAll('.snd').forEach(b => { b.onclick = () => { set.s = !set.s; sndUi(); }; }); document.querySelectorAll('.mus').forEach(b => { b.onclick = () => { set.m = !set.m; sndUi(); }; });
addEventListener('pointerdown', () => Snd.init(), { capture: true }); addEventListener('resize', layout); addEventListener('orientationchange', () => setTimeout(layout, 250)); addEventListener('pagehide', () => { if (w && !w.over) autosave(); if (role === 'host') sendAll({ k: 'no', why: 'The host closed the room.' }); else if (up) tx(up, { k: 'bye' }); });
addEventListener('beforeunload', e => { if (role === 'host' && conns.size && w) e.preventDefault(); });
uiHome(); $('name').value = LS.get('name', ''); Draw.init($('cv')); layout(); sndUi(); startDemo(); const hc = location.hash.slice(1).toUpperCase(); if (/^[A-Z]{5}$/.test(hc)) { $('code').value = hc; $('err').textContent = 'You\'re invited to room ' + hc + '. Enter your name and press Join.'; }
last = performance.now(); requestAnimationFrame(loop);
if (local) window.__T = { get w() { return w; }, get role() { return role; }, get room() { return room; }, get lob() { return lob; }, get err() { return err; }, get pend() { return pend; }, get slot() { return mySlot; }, get buf() { return buf; }, set auto(v) { auto = v ? { goal: -1, gt: 0, how: '' } : null; }, stats, begin, cut: () => up && up.close(), cellOf, botMind };
