/* Background music, made live in the browser (no audio files, nothing copied).
   The mood follows the lesson: a groove in the lobby / title / podium, a calm pad while the coach teaches,
   a driving beat while the kids answer (faster in the last seconds), silence on the reveal.
   M key or the ♪ button turns it on/off (remembered). */
(function () {
  let ac, out, on = localStorage.getItem('tri-music') !== 'off', mood = 'off', step = 0, next = 0, bar = 0, timer, noise;
  const BPM = { groove: 112, calm: 84, tense: 128, party: 120 };
  const VOL = { groove: .55, calm: .32, tense: .5, party: .6 };
  // A minor: Am – F – C – G   (roots, chord tones)
  const CH = [[45, [57, 60, 64]], [41, [57, 60, 65]], [48, [60, 64, 67]], [43, [55, 59, 62]]];
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

  function init() {
    if (ac) return;
    ac = new AudioContext();
    out = ac.createGain(); out.gain.value = 0;
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 4;
    out.connect(comp); comp.connect(ac.destination);
    noise = ac.createBuffer(1, ac.sampleRate * .5, ac.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  function env(g, t, a, peak, dec) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec); }
  function osc(type, f, t, dur, peak, a = .005, filt) {
    const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t);
    let node = o; if (filt) { const bq = ac.createBiquadFilter(); bq.type = 'lowpass'; bq.frequency.value = filt; o.connect(bq); node = bq; }
    node.connect(g); g.connect(out); env(g, t, a, peak, dur); o.start(t); o.stop(t + a + dur + .05);
  }
  function kick(t, v = 1) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(42, t + .14);
    o.connect(g); g.connect(out); env(g, t, .002, .9 * v, .22); o.start(t); o.stop(t + .3); }
  function hiss(t, dur, peak, hp) { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise;
    f.type = 'highpass'; f.frequency.value = hp; s.connect(f); f.connect(g); g.connect(out); env(g, t, .001, peak, dur); s.start(t); s.stop(t + dur + .05); }
  const hat = (t, v = 1) => hiss(t, .04, .16 * v, 7000), clap = (t) => { hiss(t, .12, .35, 1500); hiss(t + .012, .1, .25, 1500); };

  function play(s, t, dur) {
    const c = CH[Math.floor(bar / 1) % 4], root = c[0], tones = c[1];
    if (mood === 'groove' || mood === 'party') {
      if (s === 0 || s === 8 || (s === 10 && bar % 2)) kick(t);
      if (s === 4 || s === 12) clap(t);
      if (s % 2 === 1) hat(t, s % 4 === 3 ? 1 : .6);
      if ([0, 3, 6, 8, 11, 14].includes(s)) osc('sawtooth', hz(root - 12 + (s === 14 ? 12 : 0)), t, dur * 1.6, .32, .005, 600);
      if ([2, 6, 10, 14].includes(s)) tones.forEach((m) => osc('square', hz(m), t, dur * .9, .045, .004, 2600));
      if (mood === 'party' && s % 4 === 0) osc('triangle', hz(tones[(s / 4 + bar) % 3] + 12), t, dur * 2.5, .12);
    } else if (mood === 'calm') {
      if (s === 0) tones.forEach((m) => osc('sine', hz(m), t, dur * 15, .07, .6));
      if (s === 0) osc('sine', hz(root - 12), t, dur * 15, .12, .3);
      if (s % 4 === 2) osc('triangle', hz(tones[(s >> 2) % 3] + 12), t, dur * 3, .05, .01);
    } else if (mood === 'tense' || mood === 'hurry') {
      if (s % 4 === 0) kick(t, .85);
      if (mood === 'hurry' && s % 4 === 2) kick(t, .5);
      hat(t, s % 2 ? .45 : .8);
      if (s === 4 || s === 12) clap(t);
      osc('sawtooth', hz(root - 12 + (s % 2 ? 12 : 0)), t, dur * .8, .22, .003, 900);
      if (s % 2 === 0) osc('square', hz(tones[(s >> 1) % 3] + 12), t, dur * .7, .035, .003, 3000);
    }
  }
  function tick() {
    if (!ac || mood === 'off') return;
    const bpm = BPM[mood === 'hurry' ? 'tense' : mood] * (mood === 'hurry' ? 1.12 : 1), dur = 60 / bpm / 4;
    while (next < ac.currentTime + .15) { play(step, next, dur); next += dur; step = (step + 1) % 16; if (!step) bar++; }
  }
  function setMood(m) {
    if (!on) m = 'off'; if (m === mood) return;
    const was = mood; mood = m;
    if (m === 'off') { if (ac) out.gain.setTargetAtTime(0, ac.currentTime, .25); return; }
    init(); if (ac.state === 'suspended') ac.resume();
    out.gain.setTargetAtTime(VOL[m === 'hurry' ? 'tense' : m], ac.currentTime, .3);
    if (was === 'off' || (was !== 'hurry' && m !== 'hurry')) { step = 0; next = ac.currentTime + .05; }
  }
  // what's on screen decides the mood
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
  setInterval(() => { setMood(pick()); tick(); }, 50);
  const btn = () => document.getElementById('nav-music');
  function paint() { const b = btn(); if (b) { b.classList.toggle('off', !on); b.title = on ? 'מוזיקה: פועלת (M)' : 'מוזיקה: כבויה (M)'; } }
  function toggle() { on = !on; localStorage.setItem('tri-music', on ? 'on' : 'off'); paint(); if (!on) setMood('off'); }
  // browsers start audio only after a click / key
  const wake = () => { if (on) { init(); ac.resume(); } };
  addEventListener('pointerdown', wake); addEventListener('keydown', (e) => { if (e.key === 'm' || e.key === 'M' || e.key === 'צ') toggle(); else wake(); });
  addEventListener('DOMContentLoaded', () => { const b = btn(); if (b) b.onclick = (e) => { e.stopPropagation(); toggle(); }; paint(); });
  window.MUSIC = { toggle, get mood() { return mood; } };
})();
