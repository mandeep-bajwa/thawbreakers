// All sound is synthesised here; the tune is generated from a seed, so every level has its own.
const Snd = (() => {
  let ac = null, out, mus, sfxOn = true, musOn = true, seq = null, nextT = 0, step = 0, noiseBuf;
  const init = () => {
    if (ac) { if (ac.state !== 'running') ac.resume().catch(() => {}); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    ac = new C(); const comp = ac.createDynamicsCompressor(); comp.connect(ac.destination);
    out = ac.createGain(); out.gain.value = 0.5; out.connect(comp);
    mus = ac.createGain(); mus.gain.value = musOn ? 0.16 : 0; mus.connect(comp);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 0.5, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    setInterval(tick, 90);
  };
  const tone = (f0, f1, dur, type, vol, when = 0, dst = out) => {
    const t = ac.currentTime + when, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dst); o.start(t); o.stop(t + dur + 0.02);
  };
  const hiss = (dur, freq, q, vol, when = 0) => {
    const t = ac.currentTime + when, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuf; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(out); s.start(t); s.stop(t + dur);
  };
  const fx = {
    dig: () => { hiss(0.22, 2600, 0.8, 0.35); tone(300, 90, 0.16, 'triangle', 0.18); },
    ember: () => { tone(740, 760, 0.09, 'sine', 0.22); tone(1110, 1130, 0.16, 'sine', 0.2, 0.06); },
    item: () => [520, 660, 880].forEach((f, i) => tone(f, f, 0.12, 'triangle', 0.2, i * 0.06)),
    freeze: () => hiss(0.12, 5200, 3, 0.08),
    trap: () => { tone(420, 140, 0.25, 'square', 0.08); hiss(0.15, 1500, 1, 0.15); },
    shatter: () => { hiss(0.3, 4200, 1.5, 0.35); [2100, 2700, 1800].forEach((f, i) => tone(f, f * 0.7, 0.18, 'sine', 0.08, i * 0.03)); },
    hurt: () => { tone(380, 70, 0.45, 'sawtooth', 0.14); hiss(0.3, 700, 0.7, 0.2); },
    open: () => [392, 494, 587, 784, 988].forEach((f, i) => tone(f, f, 0.35, 'triangle', 0.18, i * 0.09)),
    exit: () => [660, 880, 1320].forEach((f, i) => tone(f, f, 0.2, 'sine', 0.2, i * 0.07)),
    win: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, f, 0.3, 'triangle', 0.2, i * 0.12)),
    lose: () => [440, 415, 370, 294].forEach((f, i) => tone(f, f * 0.98, 0.4, 'triangle', 0.18, i * 0.2)),
    boom: () => { hiss(0.45, 320, 0.5, 0.7); tone(140, 35, 0.4, 'sine', 0.5); },
    bell: () => [880, 1318, 1760].forEach(f => tone(f, f, 1.1, 'sine', 0.13)),
    puff: () => { hiss(0.35, 500, 0.6, 0.22); tone(180, 120, 0.25, 'sine', 0.15); }, windup: () => [300, 360, 430].forEach((f, i) => tone(f, f, 0.05, 'square', 0.06, i * 0.09)), blink: () => tone(1400, 300, 0.22, 'sine', 0.16),
    boots: () => tone(260, 1040, 0.3, 'triangle', 0.2),
    beep: () => tone(500, 500, 0.1, 'triangle', 0.18), go: () => tone(900, 900, 0.3, 'triangle', 0.22), ui: () => tone(620, 700, 0.05, 'sine', 0.1)
  };
  const song = seed => {
    let a = seed | 0; const r = () => { a = Math.imul(a ^ 0x5bd1e995, 0x2545F491) + 0x9E3779B9 | 0; return ((a ^ a >>> 15) >>> 0) / 4294967296; };
    const root = 110 * Math.pow(2, Math.floor(r() * 6) / 12), sc = r() < 0.5 ? [0, 3, 5, 7, 10] : [0, 2, 3, 7, 9];
    const bars = [0, [5, 3, 8][r() * 3 | 0], [3, 7, 10][r() * 3 | 0], 7], mot = Array.from({ length: 16 }, () => r() < 0.55 ? (r() * 9 | 0) : -1), mot2 = Array.from({ length: 16 }, () => r() < 0.4 ? (r() * 9 | 0) : -1);
    seq = { root, sc, bars, mot, mot2, dt: 60 / (104 + r() * 26) / 4 }; step = 0;
  };
  const tick = () => {
    if (!ac || !seq || !musOn || ac.state !== 'running' || document.hidden) return;
    if (nextT < ac.currentTime) nextT = ac.currentTime + 0.05;
    while (nextT < ac.currentTime + 0.25) {
      const s = step % 16, bar = (step >> 4) % 8, w = nextT - ac.currentTime, tr = seq.bars[bar % 4], hz = n => seq.root * Math.pow(2, n / 12);
      const m = (bar < 4 ? seq.mot : seq.mot2)[s];
      if (m >= 0) tone(hz(24 + seq.sc[m % 5] + 12 * (m / 5 | 0) + (tr % 5 === 0 ? 0 : 0)), hz(24 + seq.sc[m % 5] + 12 * (m / 5 | 0)), 0.28, 'triangle', 0.35, w, mus);
      if (s % 4 === 0) tone(hz(tr), hz(tr), 0.32, 'sine', s === 0 ? 0.9 : 0.55, w, mus);
      if (s % 8 === 4) tone(hz(12 + tr), hz(12 + tr), 0.12, 'square', 0.08, w, mus);
      if (s === 0 && bar % 2 === 0) [0, 3, 7].forEach(n => tone(hz(12 + tr + n), hz(12 + tr + n), 1.6, 'sine', 0.16, w, mus));
      nextT += seq.dt; step++;
    }
  };
  return {
    init, song, play: k => { if (ac && sfxOn && ac.state === 'running' && fx[k]) fx[k](); },
    set: (s, m) => { sfxOn = s; musOn = m; if (mus) mus.gain.value = m ? 0.16 : 0; }, stop: () => { seq = null; }
  };
})();
