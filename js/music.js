/* Background music, made live in the browser (no audio files, nothing copied).
   Several original "songs" in different styles (stadium house, funk, afro, synth-pop, lo-fi, a driving quiz beat, half-time).
   Each song has parts that change every few bars (intro → verse → chorus → break → drop) with fills and risers,
   and the melody is new every part. The mood follows the lesson:
   lobby / title / activity: a groove song · questions: a driving beat (a different one every question, faster near the end)
   teaching slides and the film: soft lo-fi · podium / end: party · reveal: quiet.
   M key or the ♪ button: on / off (remembered). N key (or right-click ♪): next song. */
(function () {
  let ac, out, bus, verb, dly, on = localStorage.getItem('tri-music') !== 'off', mood = 'off', song = null, step = 0, bar = 0, next = 0, noise;
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const VOL = { groove: .5, calm: .26, tense: .44, hurry: .5, party: .58 };
  // coach 16.12: a bit quieter. Four levels (− / + keys, or the ♪ button cycles), default the second
  const LEVELS = [.2, .4, .65, 1]; let lvl = Math.min(3, Math.max(0, +(localStorage.getItem('tri-vol') ?? 1)));
  const Q = { m: [0, 3, 7, 10], M: [0, 4, 7, 11], d: [0, 4, 7, 10], s: [0, 5, 7, 10] };
  const PENTA = [0, 3, 5, 7, 10], MAJP = [0, 2, 4, 7, 9];

  // ---------- the songs ----------
  // A / B: chord roots (semitones from the key) + quality, one chord per bar.
  const SONGS = {
    stadium: { bpm: 124, key: 45, A: [[0, 'm'], [8, 'M'], [3, 'M'], [10, 'M']], B: [[5, 'm'], [3, 'M'], [8, 'M'], [10, 'd']], drums: 'house', bass: 'octave', top: 'stab', lead: 'saw', scale: PENTA },
    funk:    { bpm: 108, key: 40, A: [[0, 'm'], [0, 'm'], [5, 'd'], [5, 'd']], B: [[3, 'M'], [5, 'd'], [7, 'm'], [10, 'd']], drums: 'funk', bass: 'funk', top: 'clav', lead: 'square', scale: PENTA, swing: .08 },
    afro:    { bpm: 112, key: 43, A: [[0, 'M'], [5, 'M'], [7, 'd'], [5, 'M']], B: [[9, 'm'], [5, 'M'], [0, 'M'], [7, 'd']], drums: 'afro', bass: 'afro', top: 'bell', lead: 'pluck', scale: MAJP, swing: .06 },
    synth:   { bpm: 116, key: 41, A: [[0, 'm'], [3, 'M'], [10, 'M'], [8, 'M']], B: [[8, 'M'], [10, 'M'], [0, 'm'], [7, 'm']], drums: 'house', bass: 'pulse', top: 'arp', lead: 'saw', scale: PENTA },
    drive:   { bpm: 128, key: 45, A: [[0, 'm'], [0, 'm'], [8, 'M'], [10, 'M']], B: [[5, 'm'], [8, 'M'], [10, 'M'], [7, 'd']], drums: 'drive', bass: 'pulse', top: 'arp', lead: 'square', scale: PENTA },
    drive2:  { bpm: 132, key: 38, A: [[0, 'm'], [10, 'M'], [8, 'M'], [10, 'M']], B: [[3, 'M'], [10, 'M'], [5, 'm'], [7, 'd']], drums: 'drive', bass: 'octave', top: 'stab', lead: 'saw', scale: PENTA },
    trap:    { bpm: 140, key: 42, A: [[0, 'm'], [0, 'm'], [8, 'M'], [7, 'd']], B: [[3, 'M'], [10, 'M'], [8, 'M'], [7, 'd']], drums: 'trap', bass: 'sub', top: 'bell', lead: 'pluck', scale: PENTA },
    lofi:    { bpm: 82, key: 41, A: [[0, 'M'], [9, 'm'], [2, 'm'], [7, 'd']], B: [[5, 'M'], [4, 'm'], [2, 'm'], [7, 'd']], drums: 'lofi', bass: 'walk', top: 'keys', lead: 'bell', scale: MAJP, swing: .14 },
    lofi2:   { bpm: 76, key: 44, A: [[0, 'm'], [5, 'm'], [10, 'd'], [3, 'M']], B: [[8, 'M'], [7, 'm'], [5, 'm'], [7, 'd']], drums: 'lofi', bass: 'walk', top: 'keys', lead: 'pluck', scale: PENTA, swing: .14 },
  };
  const POOL = { groove: ['stadium', 'funk', 'afro', 'synth'], party: ['stadium', 'afro', 'funk', 'synth'], tense: ['drive', 'trap', 'drive2'], calm: ['lofi', 'lofi2'] };
  const turn = {}; const pickSong = (m) => { const k = m === 'hurry' ? 'tense' : m, p = POOL[k]; turn[k] = ((turn[k] ?? Math.floor(Math.random() * p.length)) + 1) % p.length; return p[turn[k]]; };
  // parts: [name, bars]. Each part turns layers on/off (k kick, d drums, b bass, c chords, l melody, x extra).
  const FORM = [['intro', 4], ['A', 8], ['B', 8], ['drop', 8], ['break', 4], ['A', 8], ['drop', 8], ['B', 8]];
  const LAYERS = { intro: { k: 0, d: 1, b: 0, c: 1, l: 0 }, A: { k: 1, d: 1, b: 1, c: 1, l: 0 }, B: { k: 1, d: 1, b: 1, c: 1, l: 1 }, drop: { k: 1, d: 1, b: 1, c: 1, l: 1, x: 1 }, break: { k: 0, d: 0, b: 0, c: 1, l: 1 } };
  const FORM_LEN = FORM.reduce((s, f) => s + f[1], 0);
  function partOf(b) { let n = b % FORM_LEN; for (let i = 0; i < FORM.length; i++) { if (n < FORM[i][1]) return { name: FORM[i][0], i, at: n, len: FORM[i][1] }; n -= FORM[i][1]; } }
  const rnd = (n) => { const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); };

  // ---------- sound makers ----------
  function init() {
    if (ac) return;
    ac = new AudioContext();
    out = ac.createGain(); out.gain.value = 0;
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4; comp.attack.value = .004; comp.release.value = .2;
    bus = ac.createGain(); bus.connect(out); out.connect(comp); comp.connect(ac.destination);
    noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // a small room + an echo, so it sounds like a record and not a toy
    verb = ac.createConvolver(); const L = ac.sampleRate * 1.8, ir = ac.createBuffer(2, L, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const x = ir.getChannelData(c); for (let i = 0; i < L; i++) x[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / L, 3); }
    verb.buffer = ir; const vg = ac.createGain(); vg.gain.value = .32; verb.connect(vg); vg.connect(out);
    dly = ac.createDelay(1); dly.delayTime.value = .33; const fb = ac.createGain(), dl = ac.createBiquadFilter(); fb.gain.value = .3; dl.type = 'lowpass'; dl.frequency.value = 2600;
    dly.connect(dl); dl.connect(fb); fb.connect(dly); const dg = ac.createGain(); dg.gain.value = .3; dl.connect(dg); dg.connect(out);
  }
  function env(g, t, a, peak, dec) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec); }
  function voice(type, f, t, dur, peak, o = {}) {
    const g = ac.createGain(), oscs = [];
    (o.det || [0]).forEach((c) => { const x = ac.createOscillator(); x.type = type; x.frequency.setValueAtTime(f, t); x.detune.value = c; oscs.push(x); });
    const f0 = ac.createBiquadFilter(); f0.type = 'lowpass'; f0.Q.value = o.q || .8;
    f0.frequency.setValueAtTime(o.cut || 8000, t); if (o.sweep) f0.frequency.exponentialRampToValueAtTime(o.sweep, t + Math.min(dur, .4));
    oscs.forEach((x) => x.connect(f0)); f0.connect(g); env(g, t, o.a || .005, peak / oscs.length ** .5, dur);
    g.connect(bus);
    if (o.verb) { const s = ac.createGain(); s.gain.value = o.verb; g.connect(s); s.connect(verb); }
    if (o.echo) { const s = ac.createGain(); s.gain.value = o.echo; g.connect(s); s.connect(dly); }
    oscs.forEach((x) => { x.start(t); x.stop(t + (o.a || .005) + dur + .05); });
  }
  function hiss(t, dur, peak, type, freq, o = {}) {
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise;
    f.type = type; f.frequency.setValueAtTime(freq, t); if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + dur); f.Q.value = o.q || .7;
    s.connect(f); f.connect(g); g.connect(bus); if (o.verb) { const v = ac.createGain(); v.gain.value = o.verb; g.connect(v); v.connect(verb); }
    if (o.swell) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + dur); g.gain.linearRampToValueAtTime(0, t + dur + .02); }
    else env(g, t, o.a || .001, peak, dur);
    s.start(t, Math.random() * .4); s.stop(t + dur + .1);
  }
  const D = {
    kick: (t, v = 1) => { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(44, t + .12); o.connect(g); g.connect(bus); env(g, t, .002, .95 * v, .26); o.start(t); o.stop(t + .35); hiss(t, .012, .25 * v, 'highpass', 3000); },
    k808: (t, f, len) => { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(f * 2.2, t); o.frequency.exponentialRampToValueAtTime(f, t + .06); o.connect(g); g.connect(bus); env(g, t, .003, .8, len); o.start(t); o.stop(t + len + .1); },
    snare: (t, v = 1) => { hiss(t, .16, .32 * v, 'bandpass', 1900, { q: .6, verb: .25 }); voice('triangle', 190, t, .09, .22 * v); },
    clap: (t, v = 1) => { [0, .011, .022].forEach((d) => hiss(t + d, .09, .26 * v, 'bandpass', 1300, { q: 1, verb: .35 })); },
    hat: (t, v = 1) => hiss(t, .035, .13 * v, 'highpass', 8000),
    ohat: (t, v = 1) => hiss(t, .22, .1 * v, 'highpass', 7000),
    shk: (t, v = 1) => hiss(t, .05, .06 * v, 'bandpass', 6500, { q: 1.4, a: .012 }),
    rim: (t, v = 1) => { voice('square', 1700, t, .025, .07 * v, { cut: 3000 }); hiss(t, .02, .08 * v, 'bandpass', 2500); },
    tom: (t, f, v = 1) => { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(f * 1.5, t); o.frequency.exponentialRampToValueAtTime(f, t + .1); o.connect(g); g.connect(bus); env(g, t, .003, .4 * v, .22); o.start(t); o.stop(t + .3); },
    crash: (t) => hiss(t, 1.4, .12, 'highpass', 5000, { verb: .4 }),
    riser: (t, len) => hiss(t, len, .16, 'bandpass', 400, { to: 7000, swell: 1, q: 2 }),
    vinyl: (t) => { if (Math.random() < .35) hiss(t + Math.random() * .2, .006, .05, 'highpass', 2500); },
  };

  // ---------- one 16th note ----------
  function play(s, t, dur) {
    const S = SONGS[song]; if (!S) return;
    const pt = partOf(bar), Ly = LAYERS[pt.name], prog = pt.name === 'B' || pt.name === 'break' ? S.B : S.A;
    const ch = prog[bar % prog.length], root = S.key + ch[0], tones = Q[ch[1]].map((x) => root + 12 + x);
    const last = pt.at === pt.len - 1, hurry = mood === 'hurry';
    if (S.swing && s % 2) t += S.swing * dur * 4;
    // drums
    const dk = S.drums;
    if (Ly.d) {
      if (last && s >= 12 && dk !== 'lofi') { D.snare(t, .5 + (s - 12) * .15); if (s >= 14) D.tom(t, 110 - (s - 14) * 30); }
      else if (dk === 'house' || dk === 'drive') {
        if (Ly.k && s % 4 === 0) D.kick(t);
        if (s === 4 || s === 12) (dk === 'house' ? D.clap : D.snare)(t);
        if (s % 4 === 2) D.ohat(t, .8); else if (dk === 'drive' || Ly.x || hurry) D.hat(t, s % 2 ? .5 : .8);
        if (dk === 'house') D.shk(t, s % 2 ? .5 : 1);
        if (hurry && s % 2 === 1) D.hat(t + dur / 2, .4);
      } else if (dk === 'funk') {
        if (Ly.k && [0, 3, 10].includes(s)) D.kick(t, s ? .8 : 1);
        if (Ly.k && s === 7 && bar % 2) D.kick(t, .6);
        if (s === 4 || s === 12) D.snare(t); if (s === 7 || s === 15) D.snare(t, .22);
        D.hat(t, s % 4 === 0 ? 1 : s % 2 ? .4 : .7); if (s === 14 && bar % 2) D.ohat(t, .7);
      } else if (dk === 'afro') {
        if (Ly.k && [0, 6, 10].includes(s)) D.kick(t, .9);
        if ([3, 7, 11, 14].includes(s)) D.rim(t, .9); if (s === 12) D.clap(t, .8);
        D.shk(t, [0, 3, 6, 8, 11, 14].includes(s) ? 1.2 : .5);
        if (Ly.x && [5, 9, 13].includes(s)) D.tom(t, s === 9 ? 140 : 180, .5);
        if (s % 4 === 2) D.hat(t, .5);
      } else if (dk === 'trap') {
        if (Ly.k && (s === 0 || s === 7 || (s === 10 && bar % 2))) D.k808(t, hz(root - 12), .6);
        if (s === 8) D.clap(t); if (s === 8 && Ly.x) D.snare(t, .6);
        if (s % 2 === 0) D.hat(t, .7);
        if ((s === 12 || s === 14) && (bar % 2 || Ly.x)) [0, 1, 2].forEach((k) => D.hat(t + k * dur / 3, .45));
        if (s === 6 && bar % 4 === 3) [0, 1, 2, 3].forEach((k) => D.hat(t + k * dur / 4, .4));
      } else if (dk === 'lofi') {
        if (Ly.k && (s === 0 || s === 7 || (s === 10 && bar % 2))) D.kick(t, .7);
        if (s === 4 || s === 12) D.snare(t, .45);
        if (s % 2 === 0) D.hat(t, s % 4 ? .35 : .55);
        D.vinyl(t);
      }
      if (s === 0 && pt.at === 0 && (pt.name === 'drop' || pt.name === 'A') && dk !== 'lofi') D.crash(t);
    }
    if (pt.name === 'break' && pt.at === pt.len - 2 && s === 0 && dk !== 'lofi') D.riser(t, dur * 32);
    // bass
    if (Ly.b) {
      const bs = S.bass, B = (m, len, pk = .3, cut = 700) => voice('sawtooth', hz(m), t, len, pk, { cut, sweep: cut * .5, q: 4, det: [-6, 6] });
      if (bs === 'octave' && s % 2 === 0) B(root - 12 + (s % 4 === 2 ? 12 : 0), dur * 1.1, .3);
      if (bs === 'pulse' && s % 2 === 0) B(root - 12 + (s % 8 === 6 ? 12 : 0), dur * 1.4, s % 4 === 0 ? .32 : .2, 900);
      if (bs === 'funk') { const pat = { 0: 0, 3: 0, 6: 12, 7: 10, 10: 7, 12: 0, 14: 3 }; if (s in pat) B(root - 12 + pat[s], dur * (s === 0 ? 2.5 : 1.2), .34, 1100); }
      if (bs === 'afro') { const pat = { 0: 0, 3: 7, 6: 12, 8: 0, 11: 7, 14: 5 }; if (s in pat) voice('triangle', hz(root - 12 + pat[s]), t, dur * 1.6, .4, { cut: 900 }); }
      if (bs === 'walk' && s % 4 === 0) voice('triangle', hz(root - 12 + [0, 7, 12, 10][s / 4]), t, dur * 3.5, .32, { cut: 700 });
      // 'sub': the 808 kick is the bass
    }
    // chords / top line
    if (Ly.c) {
      const tp = S.top;
      if (tp === 'stab' && [2, 6, 10, 14].includes(s) && !(s === 14 && bar % 2)) tones.slice(0, 3).forEach((m) => voice('sawtooth', hz(m), t, dur * 1.1, .07, { cut: 2600, sweep: 900, det: [-8, 8], verb: .2 }));
      if (tp === 'clav' && [0, 3, 6, 9, 12, 14].includes(s) && rnd(bar * 16 + s) > .25) tones.slice(1, 4).forEach((m) => voice('square', hz(m), t, dur * .5, .045, { cut: 2400, sweep: 1100, q: 3 }));
      if (tp === 'bell' && [0, 3, 6, 10, 12].includes(s)) { const m = tones[(s + bar) % 4] + 12; voice('sine', hz(m), t, dur * 3, .08, { verb: .4, echo: .3 }); voice('sine', hz(m) * 3.01, t, dur * .6, .02); }
      if (tp === 'arp') { const m = tones[[0, 1, 2, 3, 2, 1][s % 6]] + (s >= 8 ? 12 : 0); voice('sawtooth', hz(m), t, dur * .8, .055, { cut: 1800 + 1200 * Math.sin(bar * .7 + s * .2), q: 5, echo: .25 }); }
      if (tp === 'keys' && (s === 0 || s === 7 || (s === 10 && bar % 2))) tones.forEach((m, k) => voice('triangle', hz(m), t + k * .012, dur * (s ? 3 : 6), .05, { cut: 1600, verb: .35 }));
      if (s === 0 && (pt.name === 'break' || pt.name === 'intro' || tp === 'keys')) tones.forEach((m) => voice('sawtooth', hz(m), t, dur * 15, .03, { a: .5, cut: 1200, det: [-10, 10], verb: .4 }));
    }
    // a melody, new in every part, repeated every 2 bars so it sticks
    if (Ly.l) {
      const seed = (pt.i + 1) * 131 + Object.keys(SONGS).indexOf(song) * 17, sub = (pt.at % 4) >> 1;
      if ([0, 3, 6, 8, 10, 12, 14].includes(s) && rnd(seed + s * 3 + sub * 7) > .32) {
        const sc = S.scale, deg = Math.floor(rnd(seed + s + sub * 50) * 7), m = S.key + 24 + sc[deg % sc.length] + 12 * Math.floor(deg / sc.length);
        const lt = S.lead, len = dur * (s === 14 || s === 6 ? 2.6 : 1.4);
        if (lt === 'saw') voice('sawtooth', hz(m), t, len, .07, { cut: 3200, det: [-7, 7], echo: .35, verb: .2 });
        if (lt === 'square') voice('square', hz(m), t, len, .05, { cut: 2600, echo: .3 });
        if (lt === 'pluck') voice('triangle', hz(m), t, len, .1, { cut: 4000, sweep: 800, echo: .35 });
        if (lt === 'bell') { voice('sine', hz(m), t, len * 1.5, .07, { verb: .4, echo: .25 }); voice('sine', hz(m) * 2.01, t, len * .5, .015); }
      }
    }
  }

  function tick() {
    if (!ac || mood === 'off' || !song) return;
    const bpm = SONGS[song].bpm * (mood === 'hurry' ? 1.1 : 1), dur = 60 / bpm / 4;
    while (next < ac.currentTime + .15) { play(step, next, dur); next += dur; step = (step + 1) % 16; if (!step) bar++; }
  }
  function setMood(m, force) {
    if (!on) m = 'off'; if (m === mood && !force) return;
    const was = mood; mood = m;
    if (m === 'off') { if (ac) out.gain.setTargetAtTime(0, ac.currentTime, .25); return; }
    init(); if (ac.state === 'suspended') ac.resume();
    out.gain.setTargetAtTime(VOL[m] * LEVELS[lvl], ac.currentTime, .4);
    // hurry keeps the song (it only speeds up); every other change starts the next song
    const sameQ = (was === 'tense' && m === 'hurry') || (was === 'hurry' && m === 'tense');
    if (force || !sameQ || !song) {
      song = pickSong(m); step = 0; next = ac.currentTime + .06;
      bar = m === 'party' ? 24 : m === 'tense' || m === 'hurry' ? 4 : 0;   // party starts on the drop, questions skip the intro
    }
  }
  // what's on screen decides the mood; a new question = a new song
  function pick() {
    const st = window.__st, v = document.getElementById('view'); if (!st || !v) return 'off';
    const c = v.className;
    if (/v-(lobby|title)/.test(c)) return 'groove';
    if (/v-(podium|end)/.test(c)) return 'party';
    if (/v-act/.test(c)) return 'groove';
    if (/v-q/.test(c)) {
      if (st.phase === 'ask') return st.deadline && st.deadline - Date.now() < 6000 ? 'hurry' : 'tense';
      if (st.phase === 'film') return 'calm';
      return 'off';      // reveal / ranking: the coach talks
    }
    return 'calm';       // teaching slides: soft, under the coach's voice
  }
  let lastQ = null;
  setInterval(() => {
    const m = pick(), st = window.__st, q = st && st.phase === 'ask' ? st.qNo : null;
    const newQ = q != null && lastQ != null && q !== lastQ && (mood === 'tense' || mood === 'hurry'); if (q != null) lastQ = q;
    setMood(m, newQ); tick();
  }, 50);
  const btn = () => document.getElementById('nav-music');
  function paint() { const b = btn(); if (b) { b.classList.toggle('off', !on); b.title = on ? `מוזיקה: עוצמה ${lvl + 1}/4 (− / +) · כיבוי (M) · שיר הבא (N)` : 'מוזיקה: כבויה (M)'; b.dataset.lvl = on ? lvl + 1 : 0; } }
  function setLvl(k) { lvl = Math.min(3, Math.max(0, k)); localStorage.setItem('tri-vol', lvl); if (ac && mood !== 'off') out.gain.setTargetAtTime(VOL[mood] * LEVELS[lvl], ac.currentTime, .15); paint(); }
  // the button: loud → soft → softer → off → loud
  function cycle() { if (!on) { on = true; localStorage.setItem('tri-music', 'on'); setLvl(2); return; } if (lvl > 0) return setLvl(lvl - 1); toggle(); }
  function toggle() { on = !on; localStorage.setItem('tri-music', on ? 'on' : 'off'); paint(); if (!on) setMood('off'); }
  function skip() { if (on && mood !== 'off') setMood(mood, true); }
  // browsers start audio only after a click / key
  const wake = () => { if (on) { init(); ac.resume(); } };
  addEventListener('pointerdown', wake);
  addEventListener('keydown', (e) => { if (e.key === 'm' || e.key === 'M' || e.key === 'צ') toggle(); else if (e.key === 'n' || e.key === 'N' || e.key === 'מ') skip(); else if (e.key === '-' || e.key === '_') setLvl(lvl - 1); else if (e.key === '+' || e.key === '=') setLvl(lvl + 1); else wake(); });
  addEventListener('DOMContentLoaded', () => { const b = btn(); if (b) { b.onclick = (e) => { e.stopPropagation(); cycle(); }; b.oncontextmenu = (e) => { e.preventDefault(); skip(); }; } paint(); });
  window.MUSIC = { toggle, skip, setLvl, get level() { return lvl; }, get mood() { return mood; }, get song() { return song; }, get part() { return song ? partOf(bar).name : ''; } };
})();
